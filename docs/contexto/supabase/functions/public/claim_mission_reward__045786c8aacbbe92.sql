CREATE OR REPLACE FUNCTION public.claim_mission_reward(p_progress_id uuid)
 RETURNS TABLE(progress_id uuid, mission_id uuid, xp_reward integer, coin_reward integer, xp_credited integer, coins_credited integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_mission uuid;
  v_xp_previsto integer := 0;
  v_coins_previsto integer := 0;
  v_xp integer := 0;
  v_coins integer := 0;
  v_coins_antes integer := 0;
  v_coins_depois integer := 0;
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

  SELECT COALESCE(m.xp_reward, 0), COALESCE(m.coin_reward, 0)
    INTO v_xp_previsto, v_coins_previsto
    FROM public.department_missions m
   WHERE m.id = v_mission;

  IF v_xp_previsto > 0 THEN
    SELECT c.amount INTO v_xp
      FROM public.add_xp(v_user_id, 'mission', p_progress_id::text, 0) c;
  END IF;

  IF v_coins_previsto > 0 THEN
    -- `add_coins` devolve o total de moedas do perfil, não o valor creditado
    -- agora; o que interessa aqui é o delta desta transação.
    SELECT pr.coins INTO v_coins_antes FROM public.profiles pr WHERE pr.id = v_user_id;
    PERFORM public.add_coins(v_user_id, 'mission', p_progress_id::text);
    SELECT pr.coins INTO v_coins_depois FROM public.profiles pr WHERE pr.id = v_user_id;
    v_coins := COALESCE(v_coins_depois, 0) - COALESCE(v_coins_antes, 0);
  END IF;

  RETURN QUERY SELECT p_progress_id, v_mission, v_xp_previsto, v_coins_previsto,
                      COALESCE(v_xp, 0), COALESCE(v_coins, 0);
END;
$function$
