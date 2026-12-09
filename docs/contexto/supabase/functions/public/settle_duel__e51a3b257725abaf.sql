CREATE OR REPLACE FUNCTION public.settle_duel(p_duel_id uuid)
 RETURNS TABLE(id uuid, status text, winner_id uuid, challenger_xp_gained integer, opponent_xp_gained integer, xp_pago integer, coins_pago integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_uid UUID := auth.uid();
  v_duel public.direct_duels%ROWTYPE;
  v_xp_desafiante INTEGER;
  v_xp_oponente INTEGER;
  v_ganho_desafiante INTEGER;
  v_ganho_oponente INTEGER;
  v_vencedor UUID;
  v_pago_xp INTEGER := 0;
  v_pago_coins INTEGER := 0;
  v_linha public.direct_duels%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'sem sessao' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_duel FROM public.direct_duels d WHERE d.id = p_duel_id FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'duelo nao encontrado';
  END IF;

  IF v_uid NOT IN (v_duel.challenger_id, v_duel.opponent_id) THEN
    RAISE EXCEPTION 'so participante encerra o duelo' USING ERRCODE = '42501';
  END IF;

  -- Ja' encerrado: devolve o estado gravado e nao paga de novo.
  IF v_duel.status = 'completed' THEN
    RETURN QUERY
      SELECT d.id, d.status::text, d.winner_id, d.challenger_xp_gained,
             d.opponent_xp_gained, 0, 0
        FROM public.direct_duels d WHERE d.id = p_duel_id;
    RETURN;
  END IF;

  IF v_duel.status <> 'active' THEN
    RAISE EXCEPTION 'duelo nao esta em andamento: %', v_duel.status;
  END IF;

  IF v_duel.ends_at IS NOT NULL AND v_duel.ends_at > now() THEN
    RAISE EXCEPTION 'o duelo ainda esta em andamento';
  END IF;

  SELECT p.xp INTO v_xp_desafiante FROM public.profiles p WHERE p.id = v_duel.challenger_id;
  SELECT p.xp INTO v_xp_oponente FROM public.profiles p WHERE p.id = v_duel.opponent_id;

  v_ganho_desafiante := GREATEST(0, COALESCE(v_xp_desafiante, 0) - v_duel.challenger_xp_start);
  v_ganho_oponente := GREATEST(0, COALESCE(v_xp_oponente, 0) - v_duel.opponent_xp_start);

  IF v_ganho_desafiante > v_ganho_oponente THEN
    v_vencedor := v_duel.challenger_id;
  ELSIF v_ganho_oponente > v_ganho_desafiante THEN
    v_vencedor := v_duel.opponent_id;
  ELSE
    v_vencedor := NULL;
  END IF;

  UPDATE public.direct_duels d
     SET status = 'completed',
         winner_id = v_vencedor,
         challenger_xp_gained = v_ganho_desafiante,
         opponent_xp_gained = v_ganho_oponente,
         updated_at = now()
   WHERE d.id = p_duel_id
     AND d.status = 'active';

  IF NOT FOUND THEN
    -- Outro cliente encerrou entre o SELECT e o UPDATE.
    RETURN QUERY
      SELECT d.id, d.status::text, d.winner_id, d.challenger_xp_gained,
             d.opponent_xp_gained, 0, 0
        FROM public.direct_duels d WHERE d.id = p_duel_id;
    RETURN;
  END IF;

  IF v_vencedor IS NOT NULL THEN
    SELECT c.amount INTO v_pago_xp
      FROM public.economy_credit(v_vencedor, 'duel', p_duel_id::text, 'xp') c;
    SELECT c.amount INTO v_pago_coins
      FROM public.economy_credit(v_vencedor, 'duel', p_duel_id::text, 'coins') c;
  END IF;

  SELECT * INTO v_linha FROM public.direct_duels d WHERE d.id = p_duel_id;

  RETURN QUERY
    SELECT v_linha.id, v_linha.status::text, v_linha.winner_id,
           v_linha.challenger_xp_gained, v_linha.opponent_xp_gained,
           COALESCE(v_pago_xp, 0), COALESCE(v_pago_coins, 0);
END;
$function$
