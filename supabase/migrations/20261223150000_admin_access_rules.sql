-- Access rules for the platform Admin Dashboard. Safe to run again.
-- This file adds nobody to public.admins.

-- 1. Page visits: visitors may only add a row; a signed-in user may read their
--    own rows, and a platform administrator may read all of them.
drop policy if exists "anon_select_visit_logs" on public.visit_logs;
drop policy if exists "anon_insert_visit_logs" on public.visit_logs;
drop policy if exists "anon_update_visit_logs" on public.visit_logs;
drop policy if exists "anon_delete_visit_logs" on public.visit_logs;
drop policy if exists "vl_insert" on public.visit_logs;
drop policy if exists "vl_insert_anon" on public.visit_logs;
create policy "vl_insert_anon" on public.visit_logs
  for insert to anon with check (user_id is null);
drop policy if exists "vl_select" on public.visit_logs;
create policy "vl_select" on public.visit_logs
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.bird_is_admin()));
revoke update, delete, truncate on public.visit_logs from anon, authenticated;

-- 2. New user rows start with the ordinary role. Updates are already covered by
--    bird_guard_privileged_user_fields().
drop policy if exists "users_insert_self" on public.users;
create policy "users_insert_self" on public.users
  for insert to authenticated
  with check (
    id = (select auth.uid())
    and role = 'user'
    and is_active
    and coalesce(cardinality(assigned_regions), 0) = 0
  );
drop policy if exists "up_insert" on public.user_profiles;
create policy "up_insert" on public.user_profiles
  for insert to authenticated
  with check (id = (select auth.uid()) and role = 'viewer' and is_active);

-- 3. An address in public.admins counts only once its owner has confirmed it.
create or replace function public.bird_is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
      from public.users u
     where u.id = auth.uid()
       and u.role in ('admin', 'super_admin')
       and u.is_active = true
  )
  or exists (
    select 1
      from auth.users au
      join public.admins a on lower(a.email) = lower(au.email)
     where au.id = auth.uid()
       and au.email_confirmed_at is not null
  );
$$;
revoke all on function public.bird_is_admin() from public, anon;
grant execute on function public.bird_is_admin() to authenticated, service_role;

-- The admin list is changed only in the Supabase dashboard.
revoke insert, update, delete, truncate on public.admins from anon, authenticated;

-- 4. Administrators may read every profile (read only).
drop policy if exists "up_select" on public.user_profiles;
create policy "up_select" on public.user_profiles
  for select to authenticated
  using (id = (select auth.uid()) or (select public.bird_is_admin()));
