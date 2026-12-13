CREATE OR REPLACE FUNCTION public.claim_celebration_reward(p_celebration_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_linha public.celebrations;
  v_xp integer;
  v_coins integer;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'sessao ausente' USING ERRCODE = '28000';
  END IF;

  -- A marca e a trava: so quem consegue preencher reward_granted_at credita.
  UPDATE public.celebrations c
     SET reward_granted_at = now()
   WHERE c.id = p_celebration_id
     AND c.user_id = v_user
     AND c.celebration_date = CURRENT_DATE
     AND c.reward_granted_at IS NULL
  RETURNING * INTO v_linha;

  IF v_linha.id IS NULL THEN
    SELECT * INTO v_linha FROM public.celebrations WHERE id = p_celebration_id;

    IF v_linha.id IS NULL THEN
      RETURN jsonb_build_object('status', 'nao_encontrada');
    END IF;
    IF v_linha.user_id <> v_user THEN
      RETURN jsonb_build_object('status', 'nao_e_sua');
    END IF;
    IF v_linha.celebration_date <> CURRENT_DATE THEN
      RETURN jsonb_build_object('status', 'fora_do_dia');
    END IF;

    RETURN jsonb_build_object('status', 'ja_creditado',
                              'xp', v_linha.xp_reward,
                              'coins', v_linha.coin_reward);
  END IF;

  SELECT src.xp_amount, src.coin_amount
    INTO v_xp, v_coins
    FROM public.economy_reward_source('celebration', p_celebration_id::text) src;

  IF COALESCE(v_xp, 0) <= 0 AND COALESCE(v_coins, 0) <= 0 THEN
    -- Celebracao manual (custom/milestone) nao paga premio: desfaz a trava
    -- para nao bloquear um ajuste posterior do admin.
    UPDATE public.celebrations SET reward_granted_at = NULL WHERE id = p_celebration_id;
    RETURN jsonb_build_object('status', 'sem_premio');
  END IF;

  -- Deixa na linha o valor canonico, para a tela nao mostrar o numero digitado.
  UPDATE public.celebrations c
     SET xp_reward = v_xp, coin_reward = v_coins
   WHERE c.id = p_celebration_id;

  PERFORM public.economy_credit(v_user, 'celebration', p_celebration_id::text, 'xp');
  PERFORM public.economy_credit(v_user, 'celebration', p_celebration_id::text, 'coins');

  RETURN jsonb_build_object('status', 'creditado', 'xp', v_xp, 'coins', v_coins);
END;
$function$
