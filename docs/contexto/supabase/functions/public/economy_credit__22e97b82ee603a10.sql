CREATE OR REPLACE FUNCTION public.economy_credit(p_user_id uuid, p_kind text, p_source_id text, p_credit text, p_bonus integer DEFAULT 0)
 RETURNS TABLE(id uuid, xp integer, level integer, coins integer, amount integer, already boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_xp INTEGER;
  v_level INTEGER;
  v_coins INTEGER;
  v_amount INTEGER;
  v_base INTEGER;
  v_owner UUID;
  v_multiplicador NUMERIC := 1.0;
  v_multiplicador_power NUMERIC := 1.0;
  v_bonus_combo INTEGER := 0;
  v_bonus_cliente INTEGER := GREATEST(COALESCE(p_bonus, 0), 0);
BEGIN
  IF p_credit NOT IN ('xp', 'coins') THEN
    RAISE EXCEPTION 'credito invalido: %', p_credit;
  END IF;

  -- Trava de idempotencia: a linha so existe uma vez por evento/credito.
  INSERT INTO public.economy_grants (user_id, kind, source_id, credit, amount)
  VALUES (p_user_id, p_kind, p_source_id, p_credit, 0)
  ON CONFLICT (user_id, kind, source_id, credit) DO NOTHING;

  IF NOT FOUND THEN
    RETURN QUERY
      SELECT pr.id, pr.xp, pr.level, pr.coins, 0, TRUE
        FROM public.profiles pr WHERE pr.id = p_user_id;
    RETURN;
  END IF;

  SELECT s.owner_id,
         CASE WHEN p_credit = 'xp' THEN s.xp_amount ELSE s.coin_amount END
    INTO v_owner, v_base
    FROM public.economy_reward_source(p_kind, p_source_id) s;

  IF v_owner IS NULL OR v_owner <> p_user_id THEN
    -- Sem fato previo para este usuario: nao credita e desfaz a trava.
    DELETE FROM public.economy_grants
     WHERE user_id = p_user_id AND kind = p_kind
       AND source_id = p_source_id AND credit = p_credit;
    RETURN QUERY
      SELECT pr.id, pr.xp, pr.level, pr.coins, 0, TRUE
        FROM public.profiles pr WHERE pr.id = p_user_id;
    RETURN;
  END IF;

  IF COALESCE(v_base, 0) <= 0 THEN
    UPDATE public.economy_grants g SET amount = 0
     WHERE g.user_id = p_user_id AND g.kind = p_kind
       AND g.source_id = p_source_id AND g.credit = p_credit;
    RETURN QUERY
      SELECT pr.id, pr.xp, pr.level, pr.coins, 0, TRUE
        FROM public.profiles pr WHERE pr.id = p_user_id;
    RETURN;
  END IF;

  v_amount := v_base;

  IF p_credit = 'xp' THEN
    -- Combo vigente do destinatario, decidido aqui (o cliente nao escolhe).
    UPDATE public.user_combos uc
       SET actions_count = uc.actions_count + 1,
           last_action_at = now()
     WHERE uc.user_id = p_user_id
       AND uc.combo_date = CURRENT_DATE
    RETURNING LEAST(GREATEST(uc.max_multiplier_reached, 1.0), 2.0) INTO v_multiplicador;

    -- Power-up vigente do destinatario, tambem decidido aqui.
    SELECT LEAST(GREATEST(up.multiplier, 1.0), 2.0) INTO v_multiplicador_power
      FROM public.user_power_ups up
     WHERE up.user_id = p_user_id
       AND up.expires_at > now()
     ORDER BY up.expires_at DESC
     LIMIT 1;

    -- Nao empilha: combo e power-up dividem o mesmo teto de 2x.
    v_multiplicador := GREATEST(COALESCE(v_multiplicador, 1.0),
                                COALESCE(v_multiplicador_power, 1.0));
    v_bonus_combo := ROUND(v_base * (v_multiplicador - 1));

    -- Bonus de combo limitado a 2x o valor autorizado; o bonus vindo do
    -- cliente (p_bonus) mantem o mesmo teto.
    v_amount := v_base
              + LEAST(v_bonus_combo, v_base)
              + LEAST(v_bonus_cliente, v_base);

    IF LEAST(v_bonus_combo, v_base) + LEAST(v_bonus_cliente, v_base) > 0 THEN
      UPDATE public.user_combos uc
         SET total_bonus_xp = uc.total_bonus_xp
                              + LEAST(v_bonus_combo, v_base)
                              + LEAST(v_bonus_cliente, v_base)
       WHERE uc.user_id = p_user_id
         AND uc.combo_date = CURRENT_DATE;
    END IF;

    UPDATE public.profiles AS pr
       SET xp = pr.xp + v_amount,
           level = GREATEST(pr.level, floor((pr.xp + v_amount) / 1000) + 1)
     WHERE pr.id = p_user_id
     RETURNING pr.id, pr.xp, pr.level, pr.coins INTO id, v_xp, v_level, v_coins;
  ELSE
    UPDATE public.profiles AS pr
       SET coins = pr.coins + v_amount
     WHERE pr.id = p_user_id
     RETURNING pr.id, pr.xp, pr.level, pr.coins INTO id, v_xp, v_level, v_coins;
  END IF;

  IF id IS NULL THEN
    RAISE EXCEPTION 'perfil nao encontrado';
  END IF;

  UPDATE public.economy_grants g SET amount = v_amount
   WHERE g.user_id = p_user_id AND g.kind = p_kind
     AND g.source_id = p_source_id AND g.credit = p_credit;

  RETURN QUERY SELECT id, v_xp, v_level, v_coins, v_amount, FALSE;
END;
$function$
