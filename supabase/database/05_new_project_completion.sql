-- BIRD 2026-2035 · Completes Supabase project vlhhkrzvygabrcyuhoxd
--
-- The schema was already loaded there. These are the pieces of the old project
-- (lydsisparsmvextskevw) it still lacked. Applied live on 2026-12-23, together with
-- supabase/migrations/RLS-Bypassing-Trigger-Functions.sql. Kept here as the record;
-- it is safe to run again.

-- 1. Rate-limit logs written by ai-strategy-assistant and survey-analytics.
--    RLS on with no policies: only the service role can use them.
create table if not exists public.ai_assistant_rate_limit_log (
  id uuid primary key default gen_random_uuid(),
  ip_hash text not null,
  action text,
  created_at timestamptz not null default now()
);
create table if not exists public.analytics_rate_limit_log (
  id uuid primary key default gen_random_uuid(),
  ip_hash text not null,
  created_at timestamptz not null default now()
);
create index if not exists idx_ai_assistant_rate_limit_log_ip_hash_created
  on public.ai_assistant_rate_limit_log (ip_hash, created_at);
create index if not exists idx_analytics_rate_limit_log_ip_hash_created
  on public.analytics_rate_limit_log (ip_hash, created_at);
alter table public.ai_assistant_rate_limit_log enable row level security;
alter table public.analytics_rate_limit_log enable row level security;
revoke all on public.ai_assistant_rate_limit_log, public.analytics_rate_limit_log from anon, authenticated;
grant all on public.ai_assistant_rate_limit_log, public.analytics_rate_limit_log to service_role;

create or replace function public.prune_ai_assistant_rate_limit_log()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.ai_assistant_rate_limit_log where created_at < now() - interval '1 day';
  return null;
end;
$$;
create or replace function public.prune_analytics_rate_limit_log()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.analytics_rate_limit_log where created_at < now() - interval '1 day';
  return null;
end;
$$;
revoke execute on function public.prune_ai_assistant_rate_limit_log(), public.prune_analytics_rate_limit_log()
  from public, anon, authenticated;

create or replace trigger trg_prune_ai_assistant_rate_limit_log
  after insert on public.ai_assistant_rate_limit_log
  for each statement execute function public.prune_ai_assistant_rate_limit_log();
create or replace trigger trg_prune_analytics_rate_limit_log
  after insert on public.analytics_rate_limit_log
  for each statement execute function public.prune_analytics_rate_limit_log();

-- 2. Realtime: the tables the old project publishes. Row Level Security still
--    decides which rows each user receives.
do $$
declare t text;
begin
  foreach t in array array[
    'activity_logs','admins','ai_interaction_logs','balanced_scorecards','comments',
    'crm_availability','crm_calendar_members','crm_campaigns','crm_flow_logs','crm_flows',
    'crm_goal_actions','crm_goal_runs','crm_goals','crm_sends','organization_members','paps',
    'plan_comments','plan_shares','plan_snapshots','plan_templates','scorecard_kpis',
    'scorecard_objectives','share_links','strategic_planner_state','strategic_plans',
    'strategy_matrix','swot_items','user_notifications','user_profiles','user_settings','visit_logs'
  ] loop
    if to_regclass('public.' || t) is not null and not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- 3. Storage buckets. The images themselves stay on the old project.
insert into storage.buckets (id, name, public, allowed_mime_types) values
  ('BEIE-images', 'BEIE-images', true, array['image/png','image/jpeg','image/webp']),
  ('validation-survey-images', 'validation-survey-images', true, null)
on conflict (id) do nothing;
