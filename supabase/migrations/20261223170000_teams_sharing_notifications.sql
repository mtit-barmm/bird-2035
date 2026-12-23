-- Teams, plan sharing, comments and notifications. Safe to run again.
--   * People join a team, or open someone's plan, only by accepting an invitation.
--   * Notifications are written by the database, so nobody can forge one.
--   * An account with two-factor authentication needs the second step to reach its data.
-- KPI alerts start once plans are saved online (strategic_planner_state has rows).

-- ── 1. Access checks ────────────────────────────────────────────────────────
-- True unless the account has two-factor authentication and this session has not passed it.
create or replace function public.bird_session_ok()
returns boolean language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and (
    coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
    or not exists (select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status = 'verified')
  );
$$;

create or replace function public.bird_is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select public.bird_session_ok() and (
    exists (select 1 from public.users u
             where u.id = auth.uid() and u.role in ('admin', 'super_admin') and u.is_active)
    or exists (select 1 from auth.users au join public.admins a on lower(a.email) = lower(au.email)
                where au.id = auth.uid() and au.email_confirmed_at is not null)
  );
$$;

create or replace function public.bird_is_org_admin(p_org_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.bird_session_ok() and (
    public.bird_is_admin()
    or exists (select 1 from public.organization_members om
                where om.organization_id = p_org_id and om.user_id = auth.uid() and om.role = 'admin')
  );
$$;

create or replace function public.bird_is_org_member(p_org_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.bird_session_ok() and exists (
    select 1 from public.organization_members om where om.organization_id = p_org_id and om.user_id = auth.uid());
$$;

create or replace function public.bird_owns_plan(p_plan_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.bird_session_ok() and exists (
    select 1 from public.strategic_plans sp where sp.id = p_plan_id and sp.user_id = auth.uid());
$$;

-- Same rules as before, except that a public plan gives only the access it was
-- published with, and a share stops working on its expiry date.
create or replace function public.bird_can_access_plan(p_plan_id uuid, p_minimum text default 'viewer')
returns boolean language sql stable security definer set search_path = '' as $$
  select public.bird_session_ok() and (
    public.bird_is_admin()
    or exists (
      select 1 from public.strategic_plans sp
       where sp.id = p_plan_id and (
         sp.user_id = auth.uid()
         or (sp.is_public and (
              (sp.public_access = 'view' and p_minimum = 'viewer')
              or (sp.public_access = 'comment' and p_minimum in ('viewer', 'comment'))))
         or exists (
           select 1 from public.plan_shares ps
            where ps.plan_id = sp.id and ps.accepted
              and (ps.expires_at is null or ps.expires_at > now())
              and (ps.shared_with_user_id = auth.uid()
                   or exists (select 1 from public.organization_members om
                               where om.organization_id = ps.shared_with_org_id and om.user_id = auth.uid()))
              and case p_minimum
                    when 'admin'   then ps.permission_level = 'admin'
                    when 'editor'  then ps.permission_level in ('editor', 'admin')
                    when 'comment' then ps.permission_level in ('comment', 'editor', 'admin')
                    else true
                  end)))
  );
$$;

-- The signed-in person's address, only once they have confirmed it.
create or replace function public.bird_my_email()
returns text language sql stable security definer set search_path = '' as $$
  select lower(u.email) from auth.users u
   where u.id = auth.uid() and u.email_confirmed_at is not null and public.bird_session_ok();
$$;

create or replace function public.bird_display_name(p_user uuid)
returns text language sql stable security definer set search_path = '' as $$
  select left(coalesce((select nullif(btrim(p.full_name), '') from public.user_profiles p where p.id = p_user), 'A colleague'), 80);
$$;

-- ── 2. Invitations ──────────────────────────────────────────────────────────
create table if not exists public.team_invitations (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete cascade,
  plan_id         uuid references public.strategic_plans(id) on delete cascade,
  email           text not null check (email = lower(email) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and length(email) <= 254),
  role            text not null,
  status          text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  email_status    text not null default 'queued' check (email_status in ('none', 'queued', 'sending', 'sent', 'failed')),
  invited_by      uuid not null references auth.users(id) on delete cascade,
  created_at      timestamptz not null default now(),
  responded_at    timestamptz,
  constraint team_invitations_target check (
    (organization_id is not null and plan_id is null and role in ('member', 'admin'))
    or (plan_id is not null and organization_id is null and role in ('viewer', 'comment')))
);
create unique index if not exists team_invitations_org_pending
  on public.team_invitations (organization_id, email) where status = 'pending' and organization_id is not null;
create unique index if not exists team_invitations_plan_pending
  on public.team_invitations (plan_id, email) where status = 'pending' and plan_id is not null;
create index if not exists team_invitations_email on public.team_invitations (email) where status = 'pending';
create index if not exists team_invitations_inviter on public.team_invitations (invited_by, created_at);

alter table public.team_invitations enable row level security;
revoke all on public.team_invitations from anon, authenticated;
grant select (id, organization_id, plan_id, email, role, status, invited_by, created_at) on public.team_invitations to authenticated;
grant delete on public.team_invitations to authenticated;
drop policy if exists "ti_select" on public.team_invitations;
create policy "ti_select" on public.team_invitations for select to authenticated
  using (public.bird_is_org_admin(organization_id) or public.bird_owns_plan(plan_id));
drop policy if exists "ti_delete" on public.team_invitations;
create policy "ti_delete" on public.team_invitations for delete to authenticated
  using (public.bird_is_org_admin(organization_id) or public.bird_owns_plan(plan_id));

-- ── 3. Tables the app already had ───────────────────────────────────────────
alter table public.plan_comments
  add column if not exists urgency text not null default 'medium',
  add column if not exists importance text not null default 'medium',
  add column if not exists pap_item_id text,
  add column if not exists pap_item_name text;
alter table public.plan_comments drop constraint if exists plan_comments_levels_ck;
alter table public.plan_comments add constraint plan_comments_levels_ck check (
  urgency in ('low', 'medium', 'high', 'critical') and importance in ('low', 'medium', 'high', 'critical')
  and length(content) <= 5000 and length(pap_item_name) <= 300) not valid;

alter table public.user_notifications add column if not exists email_status text not null default 'none';
alter table public.user_notifications drop constraint if exists user_notifications_email_status_ck;
alter table public.user_notifications add constraint user_notifications_email_status_ck
  check (email_status in ('none', 'queued', 'sending', 'sent', 'failed'));
create index if not exists user_notifications_user_created on public.user_notifications (user_id, created_at desc);
create index if not exists user_notifications_queue on public.user_notifications (created_at) where email_status = 'queued';
-- People may mark a notification read or delete it, not rewrite it.
revoke insert, update on public.user_notifications from anon, authenticated;
grant update (is_read) on public.user_notifications to authenticated;

-- Members see their whole team. Joining happens only through an invitation.
drop policy if exists "om_select" on public.organization_members;
create policy "om_select" on public.organization_members for select to authenticated
  using (user_id = (select auth.uid()) or public.bird_is_org_member(organization_id) or public.bird_is_org_admin(organization_id));
drop policy if exists "org_members_insert_admin" on public.organization_members;
revoke insert, update on public.organization_members from anon, authenticated;
grant update (role) on public.organization_members to authenticated;
drop policy if exists "org_delete_creator" on public.organizations;
create policy "org_delete_creator" on public.organizations for delete to authenticated
  using (created_by = (select auth.uid()));

-- The person who created a team stays its admin until the team is deleted.
create or replace function public.guard_team_owner()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and exists (
    select 1 from public.organizations o where o.id = old.organization_id and o.created_by = old.user_id
  ) and (tg_op = 'DELETE' or new.role <> 'admin') then
    raise exception 'The team owner cannot be removed. Delete the team instead.' using errcode = '42501';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;
drop trigger if exists trg_guard_team_owner on public.organization_members;
create trigger trg_guard_team_owner before update or delete on public.organization_members
  for each row execute function public.guard_team_owner();

-- An owner may share directly with a team they belong to; one person is invited instead.
drop policy if exists "shares_insert_plan_owner" on public.plan_shares;
create policy "shares_insert_plan_owner" on public.plan_shares for insert to authenticated
  with check (public.bird_owns_plan(plan_id) and shared_by = (select auth.uid())
              and shared_with_user_id is null and public.bird_is_org_member(shared_with_org_id)
              and permission_level in ('viewer', 'comment'));
drop policy if exists "shares_update_plan_owner" on public.plan_shares;
drop policy if exists "shares_delete_plan_owner" on public.plan_shares;
create policy "shares_delete_plan_owner" on public.plan_shares for delete to authenticated
  using (public.bird_owns_plan(plan_id) or shared_with_user_id = (select auth.uid()));
drop policy if exists "shares_select_plan_owner" on public.plan_shares;
create policy "shares_select_plan_owner" on public.plan_shares for select to authenticated
  using (public.bird_owns_plan(plan_id) or shared_with_user_id = (select auth.uid()));
delete from public.plan_shares a using public.plan_shares b
 where a.plan_id = b.plan_id and a.shared_with_org_id = b.shared_with_org_id and a.id > b.id;
create unique index if not exists plan_shares_org_once on public.plan_shares (plan_id, shared_with_org_id)
  where shared_with_org_id is not null;

-- ── 4. Second step required, on every table that holds a person's work ──────
do $$
declare t text;
begin
  foreach t in array array['strategic_plans', 'strategic_planner_state', 'user_profiles', 'user_settings', 'users',
    'organizations', 'organization_members', 'plan_shares', 'plan_comments', 'share_links', 'user_notifications',
    'activity_logs', 'team_invitations', 'visit_logs', 'admins'] loop
    if to_regclass('public.' || t) is not null then
      execute format('drop policy if exists "second_step_required" on public.%I', t);
      execute format('create policy "second_step_required" on public.%I as restrictive for all to authenticated
        using ((select public.bird_session_ok())) with check ((select public.bird_session_ok()))', t);
    end if;
  end loop;
end $$;

-- ── 5. Writing notifications (internal) ─────────────────────────────────────
create or replace function public.bird_wants(p_user uuid, p_key text)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select (p.notification_preferences ->> p_key) is distinct from 'false'
                     from public.user_profiles p where p.id = p_user), true);
$$;

create or replace function public.bird_notify(
  p_user uuid, p_type text, p_pref text, p_title text, p_message text, p_link text, p_data jsonb default '{}')
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_pref is not null and not public.bird_wants(p_user, p_pref) then return; end if;
  insert into public.user_notifications (user_id, type, title, message, link, data, email_status)
  values (p_user, p_type, left(p_title, 200), left(p_message, 500), p_link, p_data,
          case when p_type <> 'team_invite' and public.bird_wants(p_user, 'email_notifications') then 'queued' else 'none' end);
end $$;

-- Everyone who can open a plan: its owner and the people and teams it is shared with.
create or replace function public.bird_plan_audience(p_plan uuid)
returns setof uuid language sql stable security definer set search_path = '' as $$
  select sp.user_id from public.strategic_plans sp where sp.id = p_plan
  union
  select ps.shared_with_user_id from public.plan_shares ps
   where ps.plan_id = p_plan and ps.accepted and ps.shared_with_user_id is not null
     and (ps.expires_at is null or ps.expires_at > now())
  union
  select om.user_id from public.plan_shares ps
    join public.organization_members om on om.organization_id = ps.shared_with_org_id
   where ps.plan_id = p_plan and ps.accepted and (ps.expires_at is null or ps.expires_at > now());
$$;

-- ── 6. Teams and invitations ────────────────────────────────────────────────
create or replace function public.create_team(p_name text, p_description text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid := gen_random_uuid();
begin
  if not public.bird_session_ok() then raise exception 'Please sign in first.' using errcode = '42501'; end if;
  if coalesce(btrim(p_name), '') = '' then raise exception 'Please enter a team name.'; end if;
  insert into public.organizations (id, name, slug, description, created_by)
  values (v_id, left(btrim(p_name), 120),
          trim(both '-' from left(regexp_replace(lower(p_name), '[^a-z0-9]+', '-', 'g'), 40)) || '-' || left(v_id::text, 8),
          nullif(left(btrim(p_description), 500), ''), auth.uid());
  insert into public.organization_members (organization_id, user_id, role) values (v_id, auth.uid(), 'admin');
  return v_id;
end $$;

create or replace function public.invite_by_email(p_email text, p_role text, p_org uuid default null, p_plan uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_email text := lower(btrim(p_email));
  v_id uuid; v_user uuid; v_what text; v_new boolean;
begin
  if public.bird_my_email() is null then
    raise exception 'Please confirm your own email address before you invite people.' using errcode = '42501';
  end if;
  if (p_org is null) = (p_plan is null) then raise exception 'Choose a team or a plan.'; end if;
  if (p_org is not null and not public.bird_is_org_admin(p_org)) or (p_plan is not null and not public.bird_owns_plan(p_plan)) then
    raise exception 'You do not have permission to invite people here.' using errcode = '42501';
  end if;
  if v_email is null or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Please enter a valid email address.'; end if;
  if v_email = public.bird_my_email() then raise exception 'That is your own email address.'; end if;
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 7));

  select u.id into v_user from auth.users u where lower(u.email) = v_email and u.email_confirmed_at is not null limit 1;
  if v_user is not null and (
    exists (select 1 from public.organization_members m where m.organization_id = p_org and m.user_id = v_user)
    or exists (select 1 from public.plan_shares s where s.plan_id = p_plan and s.shared_with_user_id = v_user)) then
    raise exception 'This person already has access.';
  end if;

  update public.team_invitations i set role = p_role
   where i.email = v_email and i.status = 'pending'
     and i.organization_id is not distinct from p_org and i.plan_id is not distinct from p_plan
  returning i.id into v_id;
  v_new := v_id is null;
  if v_new then
    if (select count(*) from public.team_invitations i
         where i.invited_by = auth.uid() and i.created_at > now() - interval '1 day') >= 30 then
      raise exception 'You have sent 30 invitations today. Please try again tomorrow.';
    end if;
    insert into public.team_invitations (organization_id, plan_id, email, role, invited_by, email_status)
    values (p_org, p_plan, v_email, p_role, auth.uid(),
            case when v_user is null or public.bird_wants(v_user, 'email_notifications') then 'queued' else 'none' end)
    returning id into v_id;
    if v_user is not null then
      v_what := coalesce((select o.name from public.organizations o where o.id = p_org),
                         (select coalesce(s.name, s.title) from public.strategic_plans s where s.id = p_plan));
      perform public.bird_notify(v_user, 'team_invite', null, 'You have an invitation',
        public.bird_display_name(auth.uid()) || ' invited you to ' ||
        case when p_org is null then 'the plan ' else 'the team ' end || '"' || left(v_what, 120) || '".',
        '/team-collaboration', jsonb_build_object('invitation_id', v_id));
    end if;
  end if;
  return v_id;
end $$;

create or replace function public.my_invitations()
returns table (id uuid, kind text, name text, role text, invited_by_name text, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select i.id, case when i.organization_id is null then 'plan' else 'team' end,
         coalesce(o.name, s.name, s.title), i.role, public.bird_display_name(i.invited_by), i.created_at
    from public.team_invitations i
    left join public.organizations o on o.id = i.organization_id
    left join public.strategic_plans s on s.id = i.plan_id
   where i.status = 'pending' and i.email = public.bird_my_email()
   order by i.created_at desc;
$$;

create or replace function public.respond_to_invitation(p_id uuid, p_accept boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare v public.team_invitations; v_name text;
begin
  update public.team_invitations i
     set status = case when p_accept then 'accepted' else 'declined' end, responded_at = now(),
         email_status = case when i.email_status = 'queued' then 'none' else i.email_status end
   where i.id = p_id and i.status = 'pending' and i.email = public.bird_my_email()
  returning * into v;
  if v.id is null then raise exception 'This invitation is no longer open.'; end if;
  delete from public.user_notifications n
   where n.user_id = auth.uid() and n.type = 'team_invite' and n.data ->> 'invitation_id' = p_id::text;
  if not p_accept then return; end if;
  if v.organization_id is not null then
    insert into public.organization_members (organization_id, user_id, role)
    values (v.organization_id, auth.uid(), v.role) on conflict (organization_id, user_id) do nothing;
    select o.name into v_name from public.organizations o where o.id = v.organization_id;
  else
    delete from public.plan_shares s where s.plan_id = v.plan_id and s.shared_with_user_id = auth.uid();
    insert into public.plan_shares (plan_id, shared_with_user_id, permission_level, shared_by, accepted)
    values (v.plan_id, auth.uid(), v.role, v.invited_by, true);
    select coalesce(s.name, s.title) into v_name from public.strategic_plans s where s.id = v.plan_id;
  end if;
  perform public.bird_notify(v.invited_by, 'team_update', 'team_mentions', 'Invitation accepted',
    public.bird_display_name(auth.uid()) || ' accepted your invitation to "' || left(v_name, 120) || '".',
    '/team-collaboration', '{}');
end $$;

create or replace function public.list_team_members(p_org uuid)
returns table (id uuid, user_id uuid, name text, email text, role text, is_owner boolean, joined_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select m.id, m.user_id, public.bird_display_name(m.user_id), u.email::text, m.role, o.created_by = m.user_id, m.joined_at
    from public.organization_members m
    join public.organizations o on o.id = m.organization_id
    join auth.users u on u.id = m.user_id
   where m.organization_id = p_org and (public.bird_is_org_member(p_org) or public.bird_is_org_admin(p_org))
   order by (o.created_by = m.user_id) desc, m.joined_at;
$$;

-- ── 7. Plans shared with people, teams and by link ──────────────────────────
create or replace function public.list_plan_shares(p_plan uuid)
returns table (id uuid, kind text, name text, email text, permission text)
language sql stable security definer set search_path = '' as $$
  select s.id, case when s.shared_with_org_id is null then 'person' else 'team' end,
         coalesce(o.name, public.bird_display_name(s.shared_with_user_id)), u.email::text, s.permission_level
    from public.plan_shares s
    left join public.organizations o on o.id = s.shared_with_org_id
    left join auth.users u on u.id = s.shared_with_user_id
   where s.plan_id = p_plan and public.bird_owns_plan(p_plan)
   order by s.shared_at;
$$;

create or replace function public.plans_shared_with_me()
returns table (id uuid, name text, owner_name text, permission text)
language sql stable security definer set search_path = '' as $$
  select sp.id, coalesce(sp.name, sp.title), public.bird_display_name(sp.user_id),
         case when bool_or(ps.permission_level <> 'viewer') then 'comment' else 'viewer' end
    from public.plan_shares ps
    join public.strategic_plans sp on sp.id = ps.plan_id
   where public.bird_session_ok() and ps.accepted and (ps.expires_at is null or ps.expires_at > now())
     and sp.user_id <> auth.uid() and not sp.is_archived
     and (ps.shared_with_user_id = auth.uid() or public.bird_is_org_member(ps.shared_with_org_id))
   group by sp.id
   order by 2;
$$;

-- Read-only copy of a plan, without email addresses or the names of staff.
create or replace function public.bird_public_plan(p_plan uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'name', coalesce(sp.name, sp.title), 'ownerName', public.bird_display_name(sp.user_id), 'updatedAt', sp.updated_at,
    'organization', sp.data -> 'organization', 'vision', sp.data -> 'vision', 'mission', sp.data -> 'mission',
    'strategicIntent', sp.data -> 'strategicIntent',
    'swotItems', (select coalesce(jsonb_agg(jsonb_build_object('id', x -> 'id', 'category', x -> 'category', 'description', x -> 'description')), '[]')
                    from jsonb_path_query(sp.data, '$.swotItems[*]') x),
    'cldNodes', (select coalesce(jsonb_agg(jsonb_build_object('label', coalesce(x -> 'label', x -> 'name'))), '[]')
                    from jsonb_path_query(sp.data, '$.cldNodes[*]') x),
    'cldLinkCount', (select count(*) from jsonb_path_query(sp.data, '$.cldLinks[*]') x),
    'objectives', (select coalesce(jsonb_agg(jsonb_build_object('id', x -> 'id', 'objective', x -> 'objective', 'description', x -> 'description',
                       'kpis', (select coalesce(jsonb_agg(jsonb_build_object('id', k -> 'id', 'name', k -> 'name', 'unit', k -> 'unit',
                                  'currentValue', k -> 'currentValue', 'targetValue', k -> 'targetValue', 'status', k -> 'status')), '[]')
                                  from jsonb_path_query(x, '$.kpis[*]') k))), '[]')
                    from jsonb_path_query(sp.data, '$.objectives[*]') x))
    from public.strategic_plans sp where sp.id = p_plan and not sp.is_archived;
$$;

-- For anyone who holds the link, signed in or not.
create or replace function public.get_plan_by_link(p_token text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select public.bird_public_plan(l.plan_id) from public.share_links l
   where l.token = p_token and length(p_token) >= 32 and not l.revoked and (l.expires_at is null or l.expires_at > now());
$$;

-- For a signed-in person the plan was shared with.
create or replace function public.get_shared_plan(p_plan uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select public.bird_public_plan(p_plan) || jsonb_build_object('canComment', public.bird_can_access_plan(p_plan, 'comment'))
   where public.bird_can_access_plan(p_plan, 'viewer');
$$;

-- ── 8. Comments and activity ────────────────────────────────────────────────
create or replace function public.list_plan_comments(p_plan uuid)
returns table (id uuid, user_id uuid, user_name text, content text, urgency text, importance text,
               pap_item_id text, pap_item_name text, is_resolved boolean, can_resolve boolean, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select c.id, c.user_id, public.bird_display_name(c.user_id), c.content, c.urgency, c.importance,
         c.pap_item_id, c.pap_item_name, coalesce(c.resolved, false),
         c.user_id = auth.uid() or public.bird_owns_plan(p_plan), c.created_at
    from public.plan_comments c
   where c.plan_id = p_plan and public.bird_can_access_plan(p_plan, 'viewer')
   order by c.created_at desc limit 200;
$$;

create or replace function public.resolve_plan_comment(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.plan_comments c set resolved = true
   where c.id = p_id and (public.bird_owns_plan(c.plan_id)
                          or (c.user_id = auth.uid() and public.bird_can_access_plan(c.plan_id, 'comment')));
  if not found then raise exception 'Only the writer or the plan owner can resolve this comment.' using errcode = '42501'; end if;
end $$;

create or replace function public.list_plan_activity(p_plan uuid)
returns table (id uuid, user_name text, action_type text, entity_type text, details jsonb, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select a.id, public.bird_display_name(a.user_id), a.action_type, a.entity_type, a.details, a.created_at
    from public.activity_logs a
   where a.plan_id = p_plan and public.bird_can_access_plan(p_plan, 'viewer')
   order by a.created_at desc limit 50;
$$;

-- Tell the owner, earlier commenters and anyone named with @, if they can open the plan.
create or replace function public.on_plan_comment()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_plan public.strategic_plans; r record; v_text text := lower(new.content);
begin
  select * into v_plan from public.strategic_plans where id = new.plan_id;
  insert into public.activity_logs (plan_id, user_id, action_type, entity_type, entity_id, details)
  values (new.plan_id, new.user_id, 'comment_added', 'comment', new.id, jsonb_build_object('pap', new.pap_item_name));
  for r in
    select a.uid, (coalesce(btrim(p.full_name), '') <> '' and position('@' || lower(btrim(p.full_name)) in v_text) > 0)
                  or position('@' || lower(split_part(u.email, '@', 1)) in v_text) > 0 as mentioned
      from public.bird_plan_audience(new.plan_id) as a(uid)
      join auth.users u on u.id = a.uid
      left join public.user_profiles p on p.id = a.uid
     where a.uid <> new.user_id
  loop
    if r.mentioned or r.uid = v_plan.user_id
       or exists (select 1 from public.plan_comments c where c.plan_id = new.plan_id and c.user_id = r.uid) then
      perform public.bird_notify(r.uid, 'comment_reply', 'team_mentions',
        public.bird_display_name(new.user_id) || case when r.mentioned then ' mentioned you' else ' commented' end,
        'On "' || left(coalesce(v_plan.name, v_plan.title), 80) || '": ' || left(new.content, 240),
        case when r.uid = v_plan.user_id then '/team-collaboration?tab=comments' else '/shared-plan/' || new.plan_id end,
        jsonb_build_object('plan_id', new.plan_id, 'comment_id', new.id));
    end if;
  end loop;
  return null;
end $$;
drop trigger if exists trg_on_plan_comment on public.plan_comments;
create trigger trg_on_plan_comment after insert on public.plan_comments for each row execute function public.on_plan_comment();

-- Tell a team when a plan is shared with it.
create or replace function public.on_plan_share()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_name text; r record;
begin
  select coalesce(name, title) into v_name from public.strategic_plans where id = new.plan_id;
  insert into public.activity_logs (plan_id, user_id, action_type, entity_type, entity_id, details)
  values (new.plan_id, new.shared_by, 'plan_shared', 'plan', new.plan_id, '{}');
  if new.shared_with_org_id is not null then
    for r in select om.user_id from public.organization_members om
              where om.organization_id = new.shared_with_org_id and om.user_id <> new.shared_by loop
      perform public.bird_notify(r.user_id, 'team_update', 'team_mentions', 'A plan was shared with your team',
        public.bird_display_name(new.shared_by) || ' shared "' || left(v_name, 120) || '".',
        '/shared-plan/' || new.plan_id, jsonb_build_object('plan_id', new.plan_id));
    end loop;
  end if;
  return null;
end $$;
drop trigger if exists trg_on_plan_share on public.plan_shares;
create trigger trg_on_plan_share after insert on public.plan_shares for each row execute function public.on_plan_share();

-- ── 9. KPI alerts ───────────────────────────────────────────────────────────
-- Runs when a person's plans are saved: refreshes the copy that others see, then
-- alerts on each KPI that has just turned "at risk" or "delayed".
create or replace function public.on_planner_state_saved()
returns trigger language plpgsql security definer set search_path = '' as $$
declare r record; v_to uuid; v_shared boolean;
begin
  update public.strategic_plans sp
     set data = p, name = left(p ->> 'name', 300), title = left(coalesce(nullif(p ->> 'name', ''), sp.title), 300)
    from jsonb_path_query(new.state, '$.plans[*]') p
   where sp.id::text = p ->> 'id' and sp.user_id = new.user_id and sp.data is distinct from p;

  for r in
    select p ->> 'id' as plan_id, p ->> 'name' as plan_name, k ->> 'id' as kpi_id, k ->> 'name' as kpi_name, k ->> 'status' as status,
           k ->> 'currentValue' as cur, k ->> 'targetValue' as target, k ->> 'unit' as unit
      from jsonb_path_query(new.state, '$.plans[*]') p, jsonb_path_query(p, '$.objectives[*].kpis[*]') k
      join (select op ->> 'id' as pid, ok ->> 'id' as kid, ok ->> 'status' as st
              from jsonb_path_query(old.state, '$.plans[*]') op, jsonb_path_query(op, '$.objectives[*].kpis[*]') ok) o
        on o.kid = k ->> 'id'
     where o.pid = p ->> 'id' and k ->> 'status' in ('at-risk', 'delayed') and o.st is distinct from k ->> 'status'
     limit 10
  loop
    v_shared := exists (select 1 from public.strategic_plans sp where sp.id::text = r.plan_id and sp.user_id = new.user_id);
    for v_to in
      select new.user_id
      union
      select a from public.strategic_plans sp, public.bird_plan_audience(sp.id) a where v_shared and sp.id::text = r.plan_id
    loop
      perform public.bird_notify(v_to, 'kpi_alert', 'kpi_alerts',
        'KPI ' || case r.status when 'delayed' then 'delayed: ' else 'at risk: ' end || r.kpi_name,
        'In "' || left(r.plan_name, 80) || '". Now ' || coalesce(r.cur, '-') || ' of ' || coalesce(r.target, '-') || coalesce(' ' || r.unit, '') || '.',
        case when v_to = new.user_id then '/balanced-scorecard' else '/shared-plan/' || r.plan_id end,
        jsonb_build_object('plan_id', r.plan_id, 'kpi_id', r.kpi_id));
    end loop;
  end loop;
  return null;
exception when others then
  -- An alert must never stop a plan from being saved.
  raise warning 'on_planner_state_saved: %', sqlerrm;
  return null;
end $$;
drop trigger if exists trg_on_planner_state_saved on public.strategic_planner_state;
create trigger trg_on_planner_state_saved after update of state on public.strategic_planner_state
  for each row when (old.state is distinct from new.state) execute function public.on_planner_state_saved();

-- ── 10. Weekly digest ───────────────────────────────────────────────────────
create or replace function public.create_weekly_digests()
returns integer language plpgsql security definer set search_path = '' as $$
declare r record; v_n integer := 0;
begin
  for r in
    select s.user_id,
      (select count(*) from jsonb_path_query(s.state, '$.plans[*].objectives[*].kpis[*]') k where k ->> 'status' in ('at-risk', 'delayed')) as kpis,
      (select count(*) from jsonb_path_query(s.state, '$.plans[*].paps[*]') w
        where coalesce(w ->> 'status', '') not in ('completed', 'cancelled')
          and left(w ->> 'endDate', 10) between to_char(now(), 'YYYY-MM-DD') and to_char(now() + interval '14 days', 'YYYY-MM-DD')) as due,
      (select count(*) from public.plan_comments c join public.strategic_plans sp on sp.id = c.plan_id
        where sp.user_id = s.user_id and c.user_id <> s.user_id and c.created_at > now() - interval '7 days') as comments
      from public.strategic_planner_state s
     where s.updated_at > now() - interval '30 days'
       and not exists (select 1 from public.user_notifications n
                        where n.user_id = s.user_id and n.type = 'weekly_digest' and n.created_at > now() - interval '6 days')
  loop
    if r.kpis + r.due + r.comments > 0 then
      perform public.bird_notify(r.user_id, 'weekly_digest', 'weekly_digest', 'Your week in BIRD',
        'KPIs at risk or delayed: ' || r.kpis || '. PAPs due in the next 14 days: ' || r.due || '. New comments: ' || r.comments || '.',
        '/mel-dashboard', '{}');
      v_n := v_n + 1;
    end if;
  end loop;
  return v_n;
end $$;

-- ── 11. Email queue, read only by the send-notification-emails function ─────
create or replace function public.claim_notification_emails(p_limit integer default 20)
returns table (source text, id uuid, email text, title text, message text, link text)
language plpgsql security definer set search_path = '' as $$
begin
  return query
  with n as (
    update public.user_notifications x set email_status = 'sending'
     where x.id in (select q.id from public.user_notifications q
                     where q.email_status = 'queued' and q.created_at > now() - interval '2 days'
                     order by q.created_at limit p_limit for update skip locked)
    returning x.*)
  select 'notification'::text, n.id, u.email::text, n.title, n.message, n.link
    from n join auth.users u on u.id = n.user_id and u.email_confirmed_at is not null;
  return query
  with i as (
    update public.team_invitations x set email_status = 'sending'
     where x.id in (select q.id from public.team_invitations q
                     where q.email_status = 'queued' and q.status = 'pending' and q.created_at > now() - interval '2 days'
                     order by q.created_at limit p_limit for update skip locked)
    returning x.*)
  select 'invitation'::text, i.id, i.email, public.bird_display_name(i.invited_by) || ' invited you to BIRD 2026-2035',
         'You are invited to ' || case when i.organization_id is null then 'open the plan "' else 'join the team "' end
           || left(coalesce(o.name, s.name, s.title), 120) || '". Sign in or sign up with this email address to accept.',
         '/team-collaboration'
    from i left join public.organizations o on o.id = i.organization_id left join public.strategic_plans s on s.id = i.plan_id;
end $$;

create or replace function public.finish_notification_email(p_source text, p_id uuid, p_sent boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_source = 'invitation' then
    update public.team_invitations set email_status = case when p_sent then 'sent' else 'failed' end where id = p_id;
  else
    update public.user_notifications set email_status = case when p_sent then 'sent' else 'failed' end, is_email_sent = p_sent where id = p_id;
  end if;
end $$;

-- ── 12. Who may call what ───────────────────────────────────────────────────
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig, p.proname from pg_proc p
            where p.pronamespace = 'public'::regnamespace and p.proname in (
              'bird_session_ok', 'bird_is_admin', 'bird_is_org_admin', 'bird_is_org_member', 'bird_owns_plan', 'bird_can_access_plan',
              'create_team', 'invite_by_email', 'my_invitations', 'respond_to_invitation', 'list_team_members', 'list_plan_shares',
              'plans_shared_with_me', 'get_plan_by_link', 'get_shared_plan', 'list_plan_comments', 'resolve_plan_comment', 'list_plan_activity',
              'bird_my_email', 'bird_display_name', 'guard_team_owner', 'bird_wants', 'bird_notify', 'bird_plan_audience', 'bird_public_plan',
              'on_plan_comment', 'on_plan_share', 'on_planner_state_saved', 'create_weekly_digests', 'claim_notification_emails', 'finish_notification_email')
  loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
    if f.proname not in ('bird_my_email', 'bird_display_name', 'guard_team_owner', 'bird_wants', 'bird_notify', 'bird_plan_audience', 'bird_public_plan',
        'on_plan_comment', 'on_plan_share', 'on_planner_state_saved', 'create_weekly_digests', 'claim_notification_emails', 'finish_notification_email') then
      execute format('grant execute on function %s to authenticated', f.sig);
    end if;
  end loop;
  grant execute on function public.get_plan_by_link(text) to anon;
end $$;
