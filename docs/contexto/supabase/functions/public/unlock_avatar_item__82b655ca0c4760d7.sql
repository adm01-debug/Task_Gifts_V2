CREATE OR REPLACE FUNCTION public.unlock_avatar_item(p_item_id uuid)
 RETURNS TABLE(item_id uuid, price_paid integer, coins_restantes integer, already_owned boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user     uuid := auth.uid();
  v_item     public.avatar_items%ROWTYPE;
  v_perfil   public.profiles%ROWTYPE;
  v_preco    integer;
  v_coins    integer;
  v_conquista boolean;
  v_gravou   boolean;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'sessao expirada';
  END IF;

  SELECT * INTO v_item FROM public.avatar_items ai WHERE ai.id = p_item_id;

  IF v_item.id IS NULL OR NOT COALESCE(v_item.is_active, TRUE) THEN
    RAISE EXCEPTION 'item indisponivel';
  END IF;

  SELECT * INTO v_perfil FROM public.profiles pr WHERE pr.id = v_user;

  IF v_perfil.id IS NULL THEN
    RAISE EXCEPTION 'perfil nao encontrado';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.user_avatar_items uai
     WHERE uai.user_id = v_user AND uai.item_id = p_item_id
  ) THEN
    RETURN QUERY SELECT p_item_id, 0, v_perfil.coins, TRUE;
    RETURN;
  END IF;

  v_preco := 0;

  IF v_item.unlock_type = 'default' THEN
    NULL;
  ELSIF v_item.unlock_type = 'level' THEN
    IF v_perfil.level < COALESCE(v_item.unlock_requirement, 0) THEN
      RAISE EXCEPTION 'nivel insuficiente para este item';
    END IF;
  ELSIF v_item.unlock_type = 'streak' THEN
    IF v_perfil.streak < COALESCE(v_item.unlock_requirement, 0) THEN
      RAISE EXCEPTION 'sequencia insuficiente para este item';
    END IF;
  ELSIF v_item.unlock_type = 'achievement' THEN
    SELECT EXISTS (
      SELECT 1
        FROM public.user_achievements ua
        JOIN public.achievements a ON a.id = ua.achievement_id
       WHERE ua.user_id = v_user
         AND a.key = v_item.unlock_achievement_key
    ) INTO v_conquista;

    IF NOT v_conquista THEN
      RAISE EXCEPTION 'conquista necessaria ainda nao desbloqueada';
    END IF;
  ELSIF v_item.unlock_type = 'purchase' THEN
    v_preco := COALESCE(v_item.price_coins, 0);

    IF v_preco <= 0 THEN
      RAISE EXCEPTION 'item sem preco definido';
    END IF;

    -- Trava de idempotencia: uma linha por item comprado.
    INSERT INTO public.economy_grants (user_id, kind, source_id, credit, amount)
    VALUES (v_user, 'avatar', p_item_id::text, 'coins', v_preco)
    ON CONFLICT (user_id, kind, source_id, credit) DO NOTHING;

    GET DIAGNOSTICS v_gravou = ROW_COUNT;

    IF NOT v_gravou THEN
      RETURN QUERY SELECT p_item_id, 0, v_perfil.coins, TRUE;
      RETURN;
    END IF;

    UPDATE public.profiles pr
       SET coins = pr.coins - v_preco
     WHERE pr.id = v_user
       AND pr.coins >= v_preco
     RETURNING pr.coins INTO v_coins;

    IF v_coins IS NULL THEN
      -- Falta saldo: a excecao desfaz o registro em economy_grants.
      RAISE EXCEPTION 'coins insuficientes';
    END IF;
  ELSE
    RAISE EXCEPTION 'item de evento indisponivel';
  END IF;

  INSERT INTO public.user_avatar_items (user_id, item_id)
  VALUES (v_user, p_item_id)
  ON CONFLICT DO NOTHING;

  SELECT pr.coins INTO v_coins FROM public.profiles pr WHERE pr.id = v_user;

  RETURN QUERY SELECT p_item_id, v_preco, COALESCE(v_coins, v_perfil.coins), FALSE;
END;
$function$
