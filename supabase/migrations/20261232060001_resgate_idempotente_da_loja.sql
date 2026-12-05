-- =============================================================================
-- Resgate idempotente: chave de operacao na compra da loja
-- -----------------------------------------------------------------------------
-- purchase_shop_reward (20261232000000) ja fecha a compra numa transacao com
-- preco, estoque e debito decididos no servidor. Faltava impedir que a mesma
-- operacao fosse cobrada duas vezes: duas abas com o dialogo aberto, ou o
-- usuario refazendo depois de uma resposta perdida, geram duas chamadas
-- validas e dois debitos.
--
-- Aqui a compra ganha request_id, gerado pelo cliente por operacao, e a funcao
-- devolve a compra original com already_processed = true quando a chave se
-- repete. O indice e parcial para as compras antigas (request_id nulo) nao
-- colidirem entre si.
--
-- Idempotente: ADD COLUMN IF NOT EXISTS, CREATE UNIQUE INDEX IF NOT EXISTS,
-- CREATE OR REPLACE. Nao altera dados existentes.
-- =============================================================================

ALTER TABLE public.shop_purchases
  ADD COLUMN IF NOT EXISTS request_id uuid;

CREATE UNIQUE INDEX IF NOT EXISTS shop_purchases_user_request_id_key
  ON public.shop_purchases (user_id, request_id)
  WHERE request_id IS NOT NULL;

COMMENT ON COLUMN public.shop_purchases.request_id IS
  'Chave de idempotencia enviada por purchase_shop_reward: repetir a mesma chave devolve a compra original em vez de cobrar de novo.';

-- Troca a assinatura antiga (2 parametros) pela nova: sem DEFAULT para nao
-- deixar duas funcoes ambiguas quando o cliente chamar com 3 argumentos.
DROP FUNCTION IF EXISTS public.purchase_shop_reward(uuid, integer);

CREATE OR REPLACE FUNCTION public.purchase_shop_reward(
  p_reward_id uuid,
  p_quantity integer,
  p_request_id uuid DEFAULT NULL
)
RETURNS TABLE (
  purchase_id uuid,
  total_coins integer,
  unit_price integer,
  coins_restantes integer,
  promotion_id uuid,
  already_processed boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id    uuid := auth.uid();
  v_reward     public.shop_rewards%ROWTYPE;
  v_promo      public.shop_promotions%ROWTYPE;
  v_unit       integer;
  v_total      integer;
  v_coins      integer;
  v_purchase   uuid;
  v_ja         public.shop_purchases%ROWTYPE;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'nao autenticado' USING ERRCODE = '28000';
  END IF;

  IF p_quantity IS NULL OR p_quantity <= 0 OR p_quantity > 50 THEN
    RAISE EXCEPTION 'quantidade invalida' USING ERRCODE = '22023';
  END IF;

  -- Repeticao da mesma operacao: devolve o que ja aconteceu, sem cobrar de novo
  -- e sem passar pelo preco/estoque (que podem ter mudado desde a 1a chamada).
  IF p_request_id IS NOT NULL THEN
    SELECT * INTO v_ja
      FROM public.shop_purchases
     WHERE user_id = v_user_id
       AND request_id = p_request_id;

    IF FOUND THEN
      SELECT pr.coins INTO v_coins FROM public.profiles pr WHERE pr.id = v_user_id;
      RETURN QUERY
        SELECT v_ja.id,
               v_ja.total_coins,
               CASE WHEN v_ja.quantity > 0 THEN v_ja.total_coins / v_ja.quantity ELSE v_ja.total_coins END,
               COALESCE(v_coins, 0),
               NULL::uuid,
               true;
      RETURN;
    END IF;
  END IF;

  -- Trava a recompensa: duas compras simultaneas do ultimo item serializam aqui.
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

  INSERT INTO public.shop_purchases (user_id, reward_id, quantity, total_coins, request_id)
  VALUES (v_user_id, p_reward_id, p_quantity, v_total, p_request_id)
  RETURNING id INTO v_purchase;

  IF v_promo.id IS NOT NULL THEN
    UPDATE public.shop_promotions
       SET current_claims = current_claims + p_quantity,
           updated_at = now()
     WHERE id = v_promo.id;
  END IF;

  RETURN QUERY SELECT v_purchase, v_total, v_unit, v_coins, v_promo.id, false;
END;
$$;

COMMENT ON FUNCTION public.purchase_shop_reward(uuid, integer, uuid) IS
  'Compra da loja numa transacao so: preco/promocao/estoque/debito no servidor, registrada com request_id para repetir a mesma operacao sem cobrar duas vezes.';

REVOKE ALL ON FUNCTION public.purchase_shop_reward(uuid, integer, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.purchase_shop_reward(uuid, integer, uuid) TO authenticated;
