-- apply_task_penalty so era executavel por service_role, entao o hook
-- useApplyPenalty (front) sempre falhava com 42501 e a penalidade manual de
-- gestor nunca funcionou. Abre para authenticated com a checagem de papel no
-- servidor, e impede aplicar penalidade em tarefa de outro colaborador.

CREATE OR REPLACE FUNCTION public.apply_task_penalty(
  p_user_id uuid,
  p_task_score_id uuid,
  p_penalty_type text,
  p_xp_deducted integer,
  p_coins_deducted integer DEFAULT 0,
  p_reason text DEFAULT NULL::text,
  p_applied_by uuid DEFAULT NULL::uuid
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_penalty_id UUID;
  v_uid UUID := auth.uid();
  v_task_user UUID;
BEGIN
  IF v_uid IS NOT NULL AND NOT (public.has_role(v_uid, 'admin') OR public.has_role(v_uid, 'manager')) THEN
    RAISE EXCEPTION 'Acesso negado: apenas gestores podem aplicar penalidades'
      USING ERRCODE = '42501';
  END IF;

  IF p_task_score_id IS NOT NULL THEN
    SELECT user_id INTO v_task_user FROM task_scores WHERE id = p_task_score_id;
    IF v_task_user IS NOT NULL AND v_task_user IS DISTINCT FROM p_user_id THEN
      RAISE EXCEPTION 'A tarefa informada pertence a outro colaborador'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  INSERT INTO task_penalties (user_id, task_score_id, penalty_type, xp_deducted, coins_deducted, reason, applied_by)
  VALUES (p_user_id, p_task_score_id, p_penalty_type, GREATEST(0, p_xp_deducted), GREATEST(0, p_coins_deducted),
          p_reason, COALESCE(v_uid, p_applied_by))
  RETURNING id INTO v_penalty_id;

  UPDATE profiles
  SET
    xp = GREATEST(0, xp - GREATEST(0, p_xp_deducted)),
    coins = GREATEST(0, coins - GREATEST(0, p_coins_deducted)),
    updated_at = now()
  WHERE id = p_user_id;

  IF p_task_score_id IS NOT NULL THEN
    UPDATE task_scores
    SET xp_penalty = xp_penalty + GREATEST(0, p_xp_deducted)
    WHERE id = p_task_score_id;
  END IF;

  RETURN v_penalty_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.apply_task_penalty(uuid, uuid, text, integer, integer, text, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.apply_task_penalty(uuid, uuid, text, integer, integer, text, uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.apply_task_penalty(uuid, uuid, text, integer, integer, text, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.apply_task_penalty(uuid, uuid, text, integer, integer, text, uuid) TO service_role;
