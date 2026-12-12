CREATE OR REPLACE FUNCTION public.mark_mentorship_mission_part(p_pair_id uuid, p_mission_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_uid UUID := auth.uid();
  v_pair public.mentorship_pairs;
  v_mission public.mentorship_missions;
  v_progress public.mentorship_mission_progress;
  v_role TEXT;
  v_source TEXT;
  v_already BOOLEAN := FALSE;
  v_was_claimed BOOLEAN := FALSE;
  v_required BOOLEAN := FALSE;
  v_settled BOOLEAN := FALSE;
  v_xp INTEGER := 0;
  v_coins INTEGER := 0;
  v_credited INTEGER;
  v_settled_row public.mentorship_mission_progress;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'nao autenticado';
  END IF;

  SELECT * INTO v_pair FROM public.mentorship_pairs WHERE id = p_pair_id;
  IF v_pair.id IS NULL THEN
    RAISE EXCEPTION 'dupla de mentoria nao encontrada';
  END IF;
  IF v_uid = v_pair.mentor_id THEN
    v_role := 'mentor';
  ELSIF v_uid = v_pair.apprentice_id THEN
    v_role := 'apprentice';
  ELSE
    RAISE EXCEPTION 'voce nao faz parte desta dupla';
  END IF;
  IF COALESCE(v_pair.status, 'active') <> 'active' THEN
    RAISE EXCEPTION 'dupla de mentoria nao esta ativa';
  END IF;

  SELECT * INTO v_mission FROM public.mentorship_missions WHERE id = p_mission_id;
  IF v_mission.id IS NULL THEN
    RAISE EXCEPTION 'missao nao encontrada';
  END IF;
  IF (v_mission.mission_type = 'mentor_only' AND v_role <> 'mentor')
     OR (v_mission.mission_type = 'apprentice_only' AND v_role <> 'apprentice') THEN
    RAISE EXCEPTION 'esta missao e do outro lado da dupla';
  END IF;

  SELECT * INTO v_progress
    FROM public.mentorship_mission_progress
   WHERE pair_id = p_pair_id AND mission_id = p_mission_id;

  IF v_progress.id IS NOT NULL THEN
    v_already := CASE WHEN v_role = 'mentor' THEN v_progress.completed_by_mentor
                      ELSE v_progress.completed_by_apprentice END;
    v_was_claimed := v_progress.rewards_claimed;
  END IF;

  INSERT INTO public.mentorship_mission_progress
    (pair_id, mission_id, completed_by_mentor, mentor_completed_at, completed_by_apprentice, apprentice_completed_at)
  VALUES (
    p_pair_id,
    p_mission_id,
    v_role = 'mentor',
    CASE WHEN v_role = 'mentor' THEN now() END,
    v_role = 'apprentice',
    CASE WHEN v_role = 'apprentice' THEN now() END
  )
  ON CONFLICT (pair_id, mission_id) DO UPDATE
    SET completed_by_mentor = public.mentorship_mission_progress.completed_by_mentor OR (v_role = 'mentor'),
        mentor_completed_at = COALESCE(public.mentorship_mission_progress.mentor_completed_at,
                                       CASE WHEN v_role = 'mentor' THEN now() END),
        completed_by_apprentice = public.mentorship_mission_progress.completed_by_apprentice OR (v_role = 'apprentice'),
        apprentice_completed_at = COALESCE(public.mentorship_mission_progress.apprentice_completed_at,
                                           CASE WHEN v_role = 'apprentice' THEN now() END)
  RETURNING * INTO v_progress;

  -- Idempotente por `economy_grants`, mas o retorno so traz valor quando
  -- creditou agora (amount = 0 quando ja existia).
  IF NOT v_already THEN
    v_source := v_progress.id::text || ':' || v_role;
    IF COALESCE(v_mission.xp_reward, 0) > 0 THEN
      SELECT c.amount INTO v_credited
        FROM public.economy_credit(v_uid, 'mentoring_part', v_source, 'xp') c;
      v_xp := COALESCE(v_credited, 0);
    END IF;
    IF COALESCE(v_mission.coin_reward, 0) > 0 THEN
      SELECT c.amount INTO v_credited
        FROM public.economy_credit(v_uid, 'mentoring_part', v_source, 'coins') c;
      v_coins := COALESCE(v_credited, 0);
    END IF;
  END IF;

  v_required := CASE
    WHEN v_mission.mission_type = 'mentor_only' THEN v_progress.completed_by_mentor
    WHEN v_mission.mission_type = 'apprentice_only' THEN v_progress.completed_by_apprentice
    ELSE v_progress.completed_by_mentor AND v_progress.completed_by_apprentice
  END;

  IF v_required AND NOT v_was_claimed THEN
    UPDATE public.mentorship_mission_progress
       SET rewards_claimed = TRUE
     WHERE id = v_progress.id AND rewards_claimed = FALSE
    RETURNING * INTO v_settled_row;
    IF v_settled_row.id IS NOT NULL THEN
      v_settled := TRUE;
      v_progress := v_settled_row;
      UPDATE public.mentorship_pairs
         SET total_xp_earned = COALESCE(total_xp_earned, 0)
               + COALESCE(v_mission.xp_reward, 0) * (CASE WHEN v_mission.mission_type = 'collaborative' THEN 2 ELSE 1 END),
             total_missions_completed = COALESCE(total_missions_completed, 0) + 1
       WHERE id = p_pair_id;
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'success', TRUE,
    'role', v_role,
    'progress', to_jsonb(v_progress),
    'already', v_already,
    'xp_awarded', v_xp,
    'coins_awarded', v_coins,
    'mission_settled', v_settled
  );
END;
$function$
