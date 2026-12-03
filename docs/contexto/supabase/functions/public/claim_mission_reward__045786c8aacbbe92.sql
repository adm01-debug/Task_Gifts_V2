CREATE OR REPLACE FUNCTION public.claim_mission_reward(p_progress_id uuid)
 RETURNS TABLE(progress_id uuid, mission_id uuid, xp_reward integer, coin_reward integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_mission uuid;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'nao autenticado' USING ERRCODE = '28000';
  END IF;

  UPDATE public.user_mission_progress AS ump
     SET claimed = true
   WHERE ump.id = p_progress_id
     AND ump.user_id = v_user_id
     AND ump.completed_at IS NOT NULL
     AND COALESCE(ump.claimed, false) = false
  RETURNING ump.mission_id INTO v_mission;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'missao nao concluida ou recompensa ja resgatada' USING ERRCODE = '22023';
  END IF;

  RETURN QUERY
    SELECT p_progress_id, v_mission, COALESCE(m.xp_reward, 0), COALESCE(m.coin_reward, 0)
      FROM public.department_missions m
     WHERE m.id = v_mission;
END;
$function$
