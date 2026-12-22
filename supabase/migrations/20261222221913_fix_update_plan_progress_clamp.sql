-- Applied to vlhhkrzvygabrcyuhoxd on 2026-12-22 (UTC). The 0 and 100 limits were
-- swapped, so plan progress was always saved as 0.

CREATE OR REPLACE FUNCTION public.update_plan_progress()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  total_kpis int;
  on_track_kpis int;
  avg_progress numeric;
  target_plan_id uuid;
BEGIN
  IF TG_OP = 'DELETE' THEN
    target_plan_id := OLD.plan_id;
  ELSE
    target_plan_id := NEW.plan_id;
  END IF;

  IF target_plan_id IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT COUNT(*), COUNT(*) FILTER (WHERE status IN ('on_track', 'achieved'))
  INTO total_kpis, on_track_kpis
  FROM public.scorecard_kpis
  WHERE plan_id = target_plan_id;

  SELECT COALESCE(AVG(progress_pct), 0)
  INTO avg_progress
  FROM public.paps
  WHERE plan_id = target_plan_id;

  UPDATE public.strategic_plans
  SET progress_pct = GREATEST(
        LEAST(
          ROUND((
            COALESCE(on_track_kpis::numeric / NULLIF(total_kpis, 0), 0) * 50
            + COALESCE(avg_progress, 0) * 0.5
          )::int, 0),
        100),
      0),
      updated_at = now()
  WHERE id = target_plan_id;

  RETURN NULL;
END;
$$;
