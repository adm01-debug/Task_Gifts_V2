CREATE OR REPLACE FUNCTION public.trail_enrollment_progresso_real()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_total   integer;
  v_feitos  integer;
  v_pct     integer;
BEGIN
  SELECT count(*) INTO v_total
    FROM public.trail_modules tm
   WHERE tm.trail_id = NEW.trail_id;

  SELECT count(*) INTO v_feitos
    FROM public.module_progress mp
    JOIN public.trail_modules tm ON tm.id = mp.module_id
   WHERE tm.trail_id = NEW.trail_id
     AND mp.user_id = NEW.user_id
     AND mp.completed_at IS NOT NULL;

  v_pct := CASE WHEN v_total = 0 THEN 0
                ELSE floor(v_feitos * 100.0 / v_total)::integer END;

  NEW.progress_percent := v_pct;

  IF v_pct >= 100 THEN
    -- Conclusão já registrada não muda de data a cada write.
    NEW.completed_at := COALESCE(
      CASE WHEN TG_OP = 'UPDATE' THEN OLD.completed_at ELSE NULL END,
      NEW.completed_at,
      now()
    );
  ELSE
    NEW.completed_at := NULL;
  END IF;

  RETURN NEW;
END;
$function$
