-- =============================================================================
-- PROPOSTA (nao e migration): combo do dia pago pelo banco
-- -----------------------------------------------------------------------------
-- So com o aceite do dono: muda quanto XP as pessoas recebem (3 acoes no dia
-- = 1.5x, 5 ou mais = 2x). Ver 17-combo-pago-pelo-banco.md. Requer
-- 20261301100100 ja aplicada (senao o multiplicador segue gravavel pelo cliente).
-- Idempotente; nao altera dado existente.
-- =============================================================================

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
  v_acoes INTEGER;
  -- Mesmo dia que o front le (diaLocal) e que o ponto usa.
  v_hoje DATE := (now() AT TIME ZONE 'America/Sao_Paulo')::date;
BEGIN
  IF p_credit NOT IN ('xp', 'coins') THEN
    RAISE EXCEPTION 'credito invalido: %', p_credit;
  END IF;

  -- Trava de idempotencia: a linha so existe uma vez por evento/credito.
  -- Reserva de idempotencia. Quem reabre/finaliza um evento marca a reserva
  -- como revogada em vez de apagar a linha: o historico do que ja foi pago
  -- continua auditavel. Reserva viva continua bloqueando o credito repetido;
  -- reserva revogada volta a valer (o evento novo pagou de novo).
  -- `amount` NAO e zerado nem na criacao nem na reativacao: o valor pago
  -- ontem e a prova do que ja saiu do caixa, e o estorno (revogacao) leva
  -- esse valor. Quem escreve o amount e o UPDATE com `v_amount` no fim.
  INSERT INTO public.economy_grants (user_id, kind, source_id, credit, amount, revoked_at)
  VALUES (p_user_id, p_kind, p_source_id, p_credit, 0, NULL)
  ON CONFLICT (user_id, kind, source_id, credit)
  DO UPDATE SET revoked_at = NULL, revoke_reason = NULL
    WHERE public.economy_grants.revoked_at IS NOT NULL;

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
    -- Sem fato previo para este usuario: nao credita. A reserva NAO e
    -- apagada: fica revogada, com a trilha da tentativa, e volta a valer
    -- quando o fato existir.
    UPDATE public.economy_grants g
       SET revoked_at = now(), revoke_reason = 'sem_fato_previo'
     WHERE g.user_id = p_user_id AND g.kind = p_kind
       AND g.source_id = p_source_id AND g.credit = p_credit;
    RETURN QUERY
      SELECT pr.id, pr.xp, pr.level, pr.coins, 0, TRUE
        FROM public.profiles pr WHERE pr.id = p_user_id;
    RETURN;
  END IF;

  IF COALESCE(v_base, 0) <= 0 THEN
    UPDATE public.economy_grants g SET revoked_at = now(), revoke_reason = 'sem_fato_previo'
     WHERE g.user_id = p_user_id AND g.kind = p_kind
       AND g.source_id = p_source_id AND g.credit = p_credit;
    RETURN QUERY
      SELECT pr.id, pr.xp, pr.level, pr.coins, 0, TRUE
        FROM public.profiles pr WHERE pr.id = p_user_id;
    RETURN;
  END IF;

  v_amount := v_base;

  IF p_credit = 'xp' THEN
    -- Combo do destinatario: o banco conta a acao (criando a linha do dia) e
    -- calcula o multiplicador pelo contador. Faixas do front (COMBO_TIERS):
    -- 3 acoes = 1.5x, 5 ou mais = 2x (teto).
    INSERT INTO public.user_combos AS uc (user_id, combo_date, actions_count, last_action_at)
    VALUES (p_user_id, v_hoje, 1, now())
    ON CONFLICT (user_id, combo_date) DO UPDATE
       SET actions_count = uc.actions_count + 1,
           last_action_at = now()
    RETURNING uc.actions_count INTO v_acoes;

    v_multiplicador := CASE WHEN v_acoes >= 5 THEN 2.0
                            WHEN v_acoes >= 3 THEN 1.5
                            ELSE 1.0 END;

    UPDATE public.user_combos uc
       SET current_multiplier = v_multiplicador,
           max_multiplier_reached = v_multiplicador
     WHERE uc.user_id = p_user_id
       AND uc.combo_date = v_hoje;

    -- Power-up vigente do destinatario, tambem decidido aqui. Combo e
    -- power-up NAO empilham: dividem o mesmo teto de 2x (regra da main).
    SELECT LEAST(GREATEST(up.multiplier, 1.0), 2.0) INTO v_multiplicador_power
      FROM public.user_power_ups up
     WHERE up.user_id = p_user_id
       AND up.expires_at > now()
     ORDER BY up.expires_at DESC
     LIMIT 1;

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
         AND uc.combo_date = v_hoje;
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
$function$;
