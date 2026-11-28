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
  v_owner UUID;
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
    INTO v_owner, v_amount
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

  IF COALESCE(v_amount, 0) <= 0 THEN
    UPDATE public.economy_grants g SET amount = 0
     WHERE g.user_id = p_user_id AND g.kind = p_kind
       AND g.source_id = p_source_id AND g.credit = p_credit;
    RETURN QUERY
      SELECT pr.id, pr.xp, pr.level, pr.coins, 0, TRUE
        FROM public.profiles pr WHERE pr.id = p_user_id;
    RETURN;
  END IF;

  -- Bonus de combo: so para XP e limitado a 2x o valor autorizado.
  IF p_credit = 'xp' AND p_bonus > 0 THEN
    v_amount := v_amount + LEAST(p_bonus, v_amount);
  END IF;

  IF p_credit = 'xp' THEN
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
