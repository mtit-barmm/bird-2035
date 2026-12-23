-- Timers: the weekly digest (Mondays 8 AM in Manila) and the email queue (every 5 minutes).
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.schedule('bird-weekly-digest', '0 0 * * 1', $$select public.create_weekly_digests()$$);

-- The key below is the project's PUBLIC anon key, the same kind the website ships.
-- The function takes no input and only sends what is already queued.
select cron.schedule('bird-notification-emails', '*/5 * * * *', $job$
  select net.http_post(
    url := 'https://vlhhkrzvygabrcyuhoxd.supabase.co/functions/v1/send-notification-emails',
    headers := '{"Content-Type":"application/json","Authorization":"Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZsaGhrcnp2eWdhYnJjeXVob3hkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc5MzEzNTUsImV4cCI6MjExMzUwNzM1NX0.HMv1oRkH99JqVCa0kg37oYPumggoXE8LuQufx-sPlHk"}'::jsonb,
    body := '{}'::jsonb)
  where exists (select 1 from public.user_notifications where email_status = 'queued' and created_at > now() - interval '2 days')
     or exists (select 1 from public.team_invitations where email_status = 'queued' and status = 'pending' and created_at > now() - interval '2 days')
$job$);
