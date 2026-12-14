CREATE OR REPLACE FUNCTION public.penalidade_da_regra(p_penalty_type text, p_xp_base integer, p_coins_base integer, p_user_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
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
$function$
