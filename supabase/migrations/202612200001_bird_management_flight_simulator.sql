-- BIRD Management Flight Simulator: scenario and run persistence
-- Adds isolated, user-owned scenario records. This migration does not alter
-- strategic_plans, existing KPI tables, or production reporting values.
-- Model outputs are stored as scenario snapshots and must not be treated as actuals.

create table if not exists public.bird_mfs_scenarios (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  name text not null,
  horizon_start date not null default date '2026-01-01',
  horizon_end date not null default date '2027-12-31',
  model_version text not null,
  input_payload jsonb not null,
  evidence_notice text not null default
    'Illustrative scenario output; not an approved target, commitment, or verified actual.',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint bird_mfs_scenarios_horizon_check
    check (horizon_end >= horizon_start),
  constraint bird_mfs_scenarios_input_object_check
    check (jsonb_typeof(input_payload) = 'object')
);

create table if not exists public.bird_mfs_simulation_runs (
  id uuid primary key default gen_random_uuid(),
  scenario_id uuid not null
    references public.bird_mfs_scenarios (id) on delete cascade,
  created_by uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  model_version text not null,
  input_payload jsonb not null,
  result_payload jsonb not null,
  evidence_notice text not null default
    'Illustrative scenario output; not an approved target, commitment, or verified actual.',
  created_at timestamptz not null default now(),
  constraint bird_mfs_runs_input_object_check
    check (jsonb_typeof(input_payload) = 'object'),
  constraint bird_mfs_runs_result_object_check
    check (jsonb_typeof(result_payload) = 'object')
);

create index if not exists bird_mfs_scenarios_created_by_created_at_idx
  on public.bird_mfs_scenarios (created_by, created_at desc);

create index if not exists bird_mfs_runs_scenario_created_at_idx
  on public.bird_mfs_simulation_runs (scenario_id, created_at desc);

create index if not exists bird_mfs_runs_created_by_created_at_idx
  on public.bird_mfs_simulation_runs (created_by, created_at desc);

alter table public.bird_mfs_scenarios enable row level security;
alter table public.bird_mfs_simulation_runs enable row level security;

drop policy if exists "Users manage their own BIRD MFS scenarios"
  on public.bird_mfs_scenarios;
create policy "Users manage their own BIRD MFS scenarios"
  on public.bird_mfs_scenarios
  for all
  to authenticated
  using (created_by = auth.uid())
  with check (created_by = auth.uid());

drop policy if exists "Users manage their own BIRD MFS runs"
  on public.bird_mfs_simulation_runs;
create policy "Users manage their own BIRD MFS runs"
  on public.bird_mfs_simulation_runs
  for all
  to authenticated
  using (created_by = auth.uid())
  with check (created_by = auth.uid());

grant select, insert, update, delete
  on public.bird_mfs_scenarios to authenticated;
grant select, insert, update, delete
  on public.bird_mfs_simulation_runs to authenticated;

-- A single invoker-rights RPC records the scenario and its first run atomically.
-- RLS remains effective because the function is not SECURITY DEFINER.
create or replace function public.save_bird_mfs_scenario(
  p_name text,
  p_horizon_start date,
  p_horizon_end date,
  p_model_version text,
  p_input_payload jsonb,
  p_result_payload jsonb,
  p_evidence_notice text
)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_scenario_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication is required to save a BIRD scenario.';
  end if;

  if p_horizon_end < p_horizon_start then
    raise exception 'The scenario horizon end must not precede its start.';
  end if;

  if jsonb_typeof(p_input_payload) <> 'object'
     or jsonb_typeof(p_result_payload) <> 'object' then
    raise exception 'Scenario inputs and results must be JSON objects.';
  end if;

  insert into public.bird_mfs_scenarios (
    name,
    horizon_start,
    horizon_end,
    model_version,
    input_payload,
    evidence_notice
  )
  values (
    coalesce(nullif(trim(p_name), ''), 'Untitled BIRD scenario'),
    p_horizon_start,
    p_horizon_end,
    p_model_version,
    p_input_payload,
    p_evidence_notice
  )
  returning id into v_scenario_id;

  insert into public.bird_mfs_simulation_runs (
    scenario_id,
    model_version,
    input_payload,
    result_payload,
    evidence_notice
  )
  values (
    v_scenario_id,
    p_model_version,
    p_input_payload,
    p_result_payload,
    p_evidence_notice
  );

  return v_scenario_id;
end;
$$;

revoke all on function public.save_bird_mfs_scenario(
  text, date, date, text, jsonb, jsonb, text
) from public, anon;
grant execute on function public.save_bird_mfs_scenario(
  text, date, date, text, jsonb, jsonb, text
) to authenticated;

comment on table public.bird_mfs_scenarios is
  'User-owned BIRD 2026-2027 management flight simulator scenarios. Values are planning assumptions, not BIRD actuals.';
comment on table public.bird_mfs_simulation_runs is
  'User-owned BIRD MFS simulation snapshots with model version, inputs and outputs.';
