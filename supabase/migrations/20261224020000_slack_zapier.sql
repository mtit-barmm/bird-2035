-- Slack and Zapier: send a person's own BIRD notifications to a webhook they paste in Settings.
-- The address is itself a secret, so it is write-only: no client role can read the table,
-- and the functions below only say whether a service is connected and how the last send went.

create table if not exists public.user_webhooks (
  user_id    uuid not null references auth.users(id) on delete cascade,
  service    text not null check (service in ('slack', 'zapier')),
  url        text not null,
  request_id bigint,                 -- last request, see net._http_response
  sent_at    timestamptz,
  created_at timestamptz not null default now(),
  primary key (user_id, service),
  -- Only the two official addresses, so the server cannot be pointed anywhere else.
  constraint user_webhooks_url check (
    (service = 'slack'  and url ~ '^https://hooks\.slack\.com/services/[A-Za-z0-9]+/[A-Za-z0-9]+/[A-Za-z0-9]+$') or
    (service = 'zapier' and url ~ '^https://hooks\.zapier\.com/hooks/catch/[0-9]+/[A-Za-z0-9]+/?$'))
);
alter table public.user_webhooks enable row level security;
revoke all on public.user_webhooks from public, anon, authenticated;

-- Internal: hand one message to pg_net, which sends it after the transaction commits.
create or replace function public.bird_post_webhook(p_user uuid, p_service text, p_type text, p_title text, p_message text, p_link text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_url text;
  v_link text := 'https://bird2026-2035.mtit-barmm.com' || case when p_link like '/%' then p_link else '/platform' end;
  v_body jsonb;
  v_request bigint;
begin
  select w.url into v_url from public.user_webhooks w where w.user_id = p_user and w.service = p_service;
  if v_url is null then return; end if;
  if p_service = 'slack' then
    -- Slack reads &, < and > as markup, for example <!channel>.
    v_body := jsonb_build_object('text',
      replace(replace(replace('BIRD: ' || p_title || E'\n' || p_message, '&', '&amp;'), '<', '&lt;'), '>', '&gt;') || E'\n' || v_link);
  else
    v_body := jsonb_build_object('type', p_type, 'title', p_title, 'message', p_message, 'link', v_link, 'sent_at', now());
  end if;
  v_request := net.http_post(url := v_url, body := v_body);
  update public.user_webhooks w set request_id = v_request, sent_at = now() where w.user_id = p_user and w.service = p_service;
end $$;

create or replace function public.on_notification_webhooks()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform public.bird_post_webhook(new.user_id, w.service, new.type, new.title, new.message, new.link)
     from public.user_webhooks w where w.user_id = new.user_id;
  return null;
exception when others then
  -- A broken connection must never stop the notification itself.
  raise warning 'webhook not sent: %', sqlerrm;
  return null;
end $$;
drop trigger if exists trg_notification_webhooks on public.user_notifications;
create trigger trg_notification_webhooks after insert on public.user_notifications
  for each row execute function public.on_notification_webhooks();

-- What Settings shows. pg_net keeps answers for about six hours, after which the result is 'unknown'.
create or replace function public.my_webhooks()
returns table (service text, sent_at timestamptz, result text)
language sql stable security definer set search_path = '' as $$
  select w.service, w.sent_at,
         case when w.request_id is null then 'none'
              when r.id is null then case when w.sent_at > now() - interval '1 minute' then 'sending' else 'unknown' end
              when r.status_code between 200 and 299 then 'ok'
              else 'failed' end
    from public.user_webhooks w left join net._http_response r on r.id = w.request_id
   where w.user_id = auth.uid() and public.bird_session_ok();
$$;

create or replace function public.save_webhook(p_service text, p_url text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.bird_session_ok() then raise exception 'Please sign in first.' using errcode = '42501'; end if;
  insert into public.user_webhooks as w (user_id, service, url) values (auth.uid(), p_service, btrim(p_url))
  on conflict (user_id, service) do update set url = excluded.url, request_id = null, sent_at = null, created_at = now();
exception when check_violation then
  raise exception 'That is not a % webhook address. Please copy the whole address and try again.', initcap(p_service);
end $$;

create or replace function public.delete_webhook(p_service text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.bird_session_ok() then raise exception 'Please sign in first.' using errcode = '42501'; end if;
  delete from public.user_webhooks w where w.user_id = auth.uid() and w.service = p_service;
end $$;

create or replace function public.test_webhook(p_service text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_last timestamptz;
begin
  if not public.bird_session_ok() then raise exception 'Please sign in first.' using errcode = '42501'; end if;
  select w.sent_at into v_last from public.user_webhooks w where w.user_id = auth.uid() and w.service = p_service for update;
  if not found then raise exception 'Please connect it first.'; end if;
  if v_last > now() - interval '10 seconds' then raise exception 'Please wait ten seconds and try again.'; end if;
  perform public.bird_post_webhook(auth.uid(), p_service, 'test', 'Test message', 'Your BIRD notifications will arrive here.', '/settings');
end $$;

do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig, p.proname from pg_proc p
            where p.pronamespace = 'public'::regnamespace
              and p.proname in ('bird_post_webhook', 'on_notification_webhooks', 'my_webhooks', 'save_webhook', 'delete_webhook', 'test_webhook')
  loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    if f.proname not in ('bird_post_webhook', 'on_notification_webhooks') then
      execute format('grant execute on function %s to authenticated', f.sig);
    end if;
  end loop;
end $$;
