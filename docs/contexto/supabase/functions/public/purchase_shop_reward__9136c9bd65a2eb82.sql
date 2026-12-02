CREATE OR REPLACE FUNCTION public.purchase_shop_reward(p_reward_id uuid, p_quantity integer DEFAULT 1)
 RETURNS TABLE(purchase_id uuid, total_coins integer, unit_price integer, coins_restantes integer, promotion_id uuid)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id    uuid := auth.uid();
  v_reward     public.shop_rewards%ROWTYPE;
  v_promo      public.shop_promotions%ROWTYPE;
  v_unit       integer;
  v_total      integer;
  v_coins      integer;
  v_purchase   uuid;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'nao autenticado' USING ERRCODE = '28000';
  END IF;

  IF p_quantity IS NULL OR p_quantity <= 0 OR p_quantity > 50 THEN
    RAISE EXCEPTION 'quantidade invalida' USING ERRCODE = '22023';
  END IF;

  -- Trava a recompensa: duas compras simultâneas do último item serializam aqui.
  SELECT * INTO v_reward
    FROM public.shop_rewards
   WHERE id = p_reward_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'recompensa nao encontrada' USING ERRCODE = 'P0002';
  END IF;

  IF NOT v_reward.is_active THEN
    RAISE EXCEPTION 'recompensa indisponivel' USING ERRCODE = '22023';
  END IF;

  IF v_reward.stock IS NOT NULL AND v_reward.stock < p_quantity THEN
    RAISE EXCEPTION 'estoque insuficiente' USING ERRCODE = '22023';
  END IF;

  -- Preço decidido no banco. A promoção relâmpago é lida aqui, não aceita do
  -- cliente, e também é travada para o contador de resgates não furar o limite.
  v_unit := v_reward.price_coins;

  SELECT * INTO v_promo
    FROM public.shop_promotions
   WHERE reward_id = p_reward_id
     AND is_active
     AND now() >= starts_at
     AND now() < ends_at
     AND (max_claims IS NULL OR current_claims + p_quantity <= max_claims)
   ORDER BY ends_at ASC
   LIMIT 1
   FOR UPDATE;

  IF FOUND THEN
    IF v_promo.discount_coins IS NOT NULL THEN
      v_unit := GREATEST(0, v_reward.price_coins - v_promo.discount_coins);
    ELSIF v_promo.discount_percent IS NOT NULL THEN
      v_unit := GREATEST(0, floor(v_reward.price_coins * (100 - v_promo.discount_percent) / 100.0)::integer);
    END IF;
  END IF;

  v_total := v_unit * p_quantity;

  -- Debita com a mesma guarda do spend_coins: saldo suficiente e dono da conta.
  UPDATE public.profiles AS pr
     SET coins = pr.coins - v_total
   WHERE pr.id = v_user_id
     AND pr.coins >= v_total
  RETURNING pr.coins INTO v_coins;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'coins insuficientes' USING ERRCODE = '22023';
  END IF;

  IF v_reward.stock IS NOT NULL THEN
    UPDATE public.shop_rewards
       SET stock = stock - p_quantity,
           updated_at = now()
     WHERE id = p_reward_id;
  END IF;

  INSERT INTO public.shop_purchases (user_id, reward_id, quantity, total_coins)
  VALUES (v_user_id, p_reward_id, p_quantity, v_total)
  RETURNING id INTO v_purchase;

  IF v_promo.id IS NOT NULL THEN
    UPDATE public.shop_promotions
       SET current_claims = current_claims + p_quantity,
           updated_at = now()
     WHERE id = v_promo.id;
  END IF;

  RETURN QUERY SELECT v_purchase, v_total, v_unit, v_coins, v_promo.id;
END;
$function$
