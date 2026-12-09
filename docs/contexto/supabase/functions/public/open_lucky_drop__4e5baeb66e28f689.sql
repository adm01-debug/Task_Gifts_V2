CREATE OR REPLACE FUNCTION public.open_lucky_drop(p_request_id uuid DEFAULT NULL::uuid)
 RETURNS TABLE(claim_id uuid, reward_type text, amount integer, rarity text, coins integer, xp integer, level integer, daily_limit_hit boolean, already_processed boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user      uuid := auth.uid();
  v_hoje      integer;
  v_limite    integer;
  v_peso_total integer;
  v_sorte     integer;
  v_acumulado integer := 0;
  v_premio    record;
  v_claim     public.lucky_drop_claims%ROWTYPE;
  v_coins     integer;
  v_xp        integer;
  v_level     integer;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'sessao expirada';
  END IF;

  -- Repeticao da mesma operacao (resposta perdida, duas abas): devolve a
  -- abertura original sem creditar de novo.
  IF p_request_id IS NOT NULL THEN
    SELECT * INTO v_claim
      FROM public.lucky_drop_claims c
     WHERE c.user_id = v_user AND c.request_id = p_request_id;

    IF FOUND THEN
      RETURN QUERY
        SELECT v_claim.id, v_claim.reward_type, v_claim.amount, v_claim.rarity,
               pr.coins, pr.xp, pr.level, FALSE, TRUE
          FROM public.profiles pr WHERE pr.id = v_user;
      RETURN;
    END IF;
  END IF;

  v_limite := public.lucky_drop_limite_diario();

  SELECT count(*)::integer INTO v_hoje
    FROM public.lucky_drop_claims c
   WHERE c.user_id = v_user
     AND c.created_at >= date_trunc('day', now());

  IF v_hoje >= v_limite THEN
    RETURN QUERY
      SELECT NULL::uuid, NULL::text, 0, NULL::text, pr.coins, pr.xp, pr.level, TRUE, FALSE
        FROM public.profiles pr WHERE pr.id = v_user;
    RETURN;
  END IF;

  -- Sorteio ponderado no servidor.
  SELECT sum(r.weight)::integer INTO v_peso_total FROM public.lucky_drop_rewards() r;
  v_sorte := floor(random() * v_peso_total)::integer + 1;

  FOR v_premio IN
    SELECT r.reward_type, r.amount, r.rarity, r.weight
      FROM public.lucky_drop_rewards() r
     ORDER BY r.rarity, r.reward_type
  LOOP
    v_acumulado := v_acumulado + v_premio.weight;
    EXIT WHEN v_sorte <= v_acumulado;
  END LOOP;

  INSERT INTO public.lucky_drop_claims (user_id, request_id, reward_type, amount, rarity)
  VALUES (v_user, p_request_id, v_premio.reward_type, v_premio.amount, v_premio.rarity)
  RETURNING * INTO v_claim;

  -- Extrato: mesma tabela que add_xp/add_coins alimentam.
  INSERT INTO public.economy_grants (user_id, kind, source_id, credit, amount)
  VALUES (v_user, 'lucky', v_claim.id::text, v_claim.reward_type, v_claim.amount)
  ON CONFLICT (user_id, kind, source_id, credit) DO NOTHING;

  IF v_claim.reward_type = 'xp' THEN
    UPDATE public.profiles pr
       SET xp = pr.xp + v_claim.amount,
           level = GREATEST(pr.level, floor((pr.xp + v_claim.amount) / 1000) + 1)
     WHERE pr.id = v_user
     RETURNING pr.coins, pr.xp, pr.level INTO v_coins, v_xp, v_level;
  ELSE
    UPDATE public.profiles pr
       SET coins = pr.coins + v_claim.amount
     WHERE pr.id = v_user
     RETURNING pr.coins, pr.xp, pr.level INTO v_coins, v_xp, v_level;
  END IF;

  RETURN QUERY
    SELECT v_claim.id, v_claim.reward_type, v_claim.amount, v_claim.rarity,
           v_coins, v_xp, v_level, FALSE, FALSE;
END;
$function$
