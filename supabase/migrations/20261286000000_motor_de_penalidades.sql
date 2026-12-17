-- Motor de negocio de penalty_rules.
--
-- Ate aqui o admin criava regras em PenaltyRulesManager e nada as aplicava: a
-- conclusao de tarefa (complete_task_score) sempre usava xp_penalty_late /
-- xp_penalty_rework do position_task_templates, e as regras ficavam decorativas.
-- Esta migration liga as regras ao fluxo real de conclusao de tarefa.
--
-- Mapeamento penalty_type -> status da tarefa:
--   late       -> late
--   rework     -> rework
--   incomplete -> rejected (prioritario)
--   quality    -> rejected (fallback de incomplete)
--
-- Regra ativa do tipo correspondente SUBSTITUI o valor do template. Sem regra
-- ativa, o comportamento antigo continua identico.

CREATE OR REPLACE FUNCTION public.penalidade_da_regra(
  p_penalty_type text,
  p_xp_base integer,
  p_coins_base integer,
  p_user_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_rule penalty_rules%ROWTYPE;
  v_tipos text[];
  v_ocorrencias INTEGER := 0;
  v_mult NUMERIC := 1;
  v_xp INTEGER;
  v_coins INTEGER;
BEGIN
  IF p_penalty_type IS NULL THEN
    RETURN jsonb_build_object('found', false);
  END IF;

  v_tipos := CASE p_penalty_type
    WHEN 'incomplete' THEN ARRAY['incomplete', 'quality']
    ELSE ARRAY[p_penalty_type]
  END;

  SELECT * INTO v_rule
  FROM penalty_rules
  WHERE is_active = true
    AND penalty_type = ANY (v_tipos)
  ORDER BY array_position(v_tipos, penalty_type)
  LIMIT 1;

  IF v_rule IS NULL THEN
    RETURN jsonb_build_object('found', false);
  END IF;

  IF v_rule.is_escalating THEN
    SELECT count(*) INTO v_ocorrencias
    FROM task_penalties
    WHERE user_id = p_user_id
      AND penalty_type = v_rule.penalty_type
      AND created_at > now() - interval '90 days';
    v_mult := power(COALESCE(v_rule.escalation_multiplier, 1.5), LEAST(v_ocorrencias, 5));
  END IF;

  v_xp := CEIL(COALESCE(p_xp_base, 0) * COALESCE(v_rule.xp_penalty_percent, 0) / 100.0)
        + COALESCE(v_rule.xp_penalty_fixed, 0);
  v_coins := CEIL(COALESCE(p_coins_base, 0) * COALESCE(v_rule.coin_penalty_percent, 0) / 100.0)
           + COALESCE(v_rule.coin_penalty_fixed, 0);

  RETURN jsonb_build_object(
    'found', true,
    'rule_id', v_rule.id,
    'rule_name', v_rule.name,
    'xp', GREATEST(0, ROUND(v_xp * v_mult)::INTEGER),
    'coins', GREATEST(0, ROUND(v_coins * v_mult)::INTEGER),
    'escalation_multiplier', v_mult
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.penalidade_da_regra(text, integer, integer, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.penalidade_da_regra(text, integer, integer, uuid) FROM anon;
REVOKE ALL ON FUNCTION public.penalidade_da_regra(text, integer, integer, uuid) FROM authenticated;

CREATE OR REPLACE FUNCTION public.complete_task_score(p_task_score_id uuid, p_status task_completion_status DEFAULT 'on_time'::task_completion_status)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_task task_scores%ROWTYPE;
  v_template position_task_templates%ROWTYPE;
  v_xp_earned INTEGER := 0;
  v_coins_earned INTEGER := 0;
  v_xp_penalty INTEGER := 0;
  v_coins_penalty INTEGER := 0;
  v_regra JSONB;
  v_regra_nome TEXT;
  v_is_late BOOLEAN := false;
  v_late_hours INTEGER := 0;
  v_uid UUID := auth.uid();
  v_privileged BOOLEAN;
BEGIN
  SELECT * INTO v_task FROM task_scores WHERE id = p_task_score_id;

  IF v_task IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Task not found');
  END IF;

  -- Autorizacao: chamadas internas (cron/service_role, auth.uid() nulo) seguem livres.
  IF v_uid IS NOT NULL THEN
    v_privileged := public.has_role(v_uid, 'admin') OR public.has_role(v_uid, 'manager');
    IF NOT v_privileged THEN
      IF v_task.user_id IS DISTINCT FROM v_uid THEN
        RAISE EXCEPTION 'Acesso negado: apenas gestores podem concluir tarefas de outros usuarios'
          USING ERRCODE = '42501';
      END IF;
      IF p_status NOT IN ('on_time'::task_completion_status, 'late'::task_completion_status) THEN
        RAISE EXCEPTION 'Acesso negado: apenas gestores podem rejeitar ou devolver tarefas'
          USING ERRCODE = '42501';
      END IF;
      IF v_task.status <> 'pending'::task_completion_status THEN
        RAISE EXCEPTION 'Tarefa ja finalizada' USING ERRCODE = '42501';
      END IF;
    END IF;
  END IF;

  IF v_task.task_template_id IS NOT NULL THEN
    SELECT * INTO v_template FROM position_task_templates WHERE id = v_task.task_template_id;
  END IF;

  IF v_task.deadline_at IS NOT NULL AND now() > v_task.deadline_at THEN
    v_is_late := true;
    v_late_hours := EXTRACT(EPOCH FROM (now() - v_task.deadline_at)) / 3600;
  END IF;

  -- Antifraude: colaborador nao pode declarar "no prazo" apos o prazo estourar.
  IF v_uid IS NOT NULL AND NOT COALESCE(v_privileged, true)
     AND v_is_late AND p_status = 'on_time'::task_completion_status THEN
    p_status := 'late'::task_completion_status;
  END IF;

  IF v_template IS NOT NULL THEN
    CASE p_status
      WHEN 'on_time' THEN
        v_xp_earned := v_template.xp_reward;
        v_coins_earned := v_template.coin_reward;
      WHEN 'late' THEN
        v_xp_earned := GREATEST(0, v_template.xp_reward - v_template.xp_penalty_late);
        v_coins_earned := v_template.coin_reward / 2;
        v_xp_penalty := v_template.xp_penalty_late;
      WHEN 'rework' THEN
        v_xp_penalty := v_template.xp_penalty_rework;
        v_xp_earned := 0;
        v_coins_earned := 0;
      WHEN 'rejected' THEN
        v_xp_penalty := v_template.xp_reward;
        v_xp_earned := 0;
        v_coins_earned := 0;
      ELSE
        v_xp_earned := v_template.xp_reward;
        v_coins_earned := v_template.coin_reward;
    END CASE;
  ELSE
    IF p_status = 'on_time' THEN
      v_xp_earned := 50;
      v_coins_earned := 25;
    ELSIF p_status = 'late' THEN
      v_xp_earned := 25;
      v_coins_earned := 10;
      v_xp_penalty := 25;
    ELSIF p_status IN ('rework', 'rejected') THEN
      v_xp_penalty := 50;
    END IF;
  END IF;

  -- Regra ativa de penalty_rules manda no valor da penalidade.
  IF p_status <> 'on_time'::task_completion_status THEN
    v_regra := public.penalidade_da_regra(
      CASE p_status
        WHEN 'late' THEN 'late'
        WHEN 'rework' THEN 'rework'
        WHEN 'rejected' THEN 'incomplete'
      END,
      COALESCE(NULLIF(v_template.xp_reward, 0), 50),
      COALESCE(NULLIF(v_template.coin_reward, 0), 25),
      v_task.user_id
    );
    IF COALESCE((v_regra ->> 'found')::BOOLEAN, false) THEN
      v_xp_penalty := GREATEST(0, (v_regra ->> 'xp')::INTEGER);
      v_coins_penalty := GREATEST(0, (v_regra ->> 'coins')::INTEGER);
      v_regra_nome := v_regra ->> 'rule_name';
    END IF;
  END IF;

  UPDATE task_scores
  SET
    status = p_status,
    completed_at = now(),
    xp_earned = v_xp_earned,
    coins_earned = v_coins_earned,
    xp_penalty = v_xp_penalty,
    is_late = v_is_late,
    late_hours = v_late_hours,
    rework_count = CASE WHEN p_status = 'rework' THEN rework_count + 1 ELSE rework_count END
  WHERE id = p_task_score_id;

  UPDATE profiles
  SET
    xp = GREATEST(0, xp + v_xp_earned - v_xp_penalty),
    coins = GREATEST(0, coins + v_coins_earned - v_coins_penalty),
    quests_completed = quests_completed + CASE WHEN p_status IN ('on_time', 'late') THEN 1 ELSE 0 END,
    updated_at = now()
  WHERE id = v_task.user_id;

  IF v_xp_penalty > 0 OR v_coins_penalty > 0 THEN
    INSERT INTO task_penalties (user_id, task_score_id, penalty_type, xp_deducted, coins_deducted, reason)
    VALUES (
      v_task.user_id,
      p_task_score_id,
      p_status::TEXT,
      v_xp_penalty,
      v_coins_penalty,
      CASE
        WHEN p_status = 'late' THEN 'Tarefa entregue com atraso de ' || v_late_hours || ' horas'
        WHEN p_status = 'rework' THEN 'Tarefa devolvida para retrabalho'
        WHEN p_status = 'rejected' THEN 'Tarefa rejeitada por qualidade insuficiente'
        ELSE 'Penalidade aplicada'
      END
      || COALESCE(' (regra: ' || v_regra_nome || ')', '')
    );
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'status', p_status,
    'xp_earned', v_xp_earned,
    'coins_earned', v_coins_earned,
    'xp_penalty', v_xp_penalty,
    'coins_penalty', v_coins_penalty,
    'penalty_rule', v_regra_nome,
    'is_late', v_is_late,
    'late_hours', v_late_hours
  );
END;
$function$;
