-- =============================================================================
-- O resgate não cobra acima do valor que a tela mostrou
-- -----------------------------------------------------------------------------
-- purchase_shop_reward só aplica promoção vigente (now() < ends_at). Se ela
-- vence, ou é desligada, com o diálogo aberto mostrando o desconto, a compra
-- segue pelo preço cheio sem avisar.
--
-- Esta função chama a mesma compra e a desfaz quando o total cobrado passa do
-- total exibido. O cliente não decide preço: o valor dele só serve para recusar.
-- A exceção reverte débito, estoque e contador da promoção juntos.
--
-- purchase_shop_reward continua igual (o front publicado segue chamando).
-- Idempotente. Não altera dado existente.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.purchase_shop_reward_com_teto(
  p_reward_id uuid,
  p_quantity integer,
  p_request_id uuid,
  p_total_maximo integer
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
SECURITY INVOKER
SET search_path TO 'public'
AS $$
DECLARE
  v_compra record;
BEGIN
  SELECT * INTO v_compra
    FROM public.purchase_shop_reward(p_reward_id, p_quantity, p_request_id);

  -- Repetição de uma compra já feita não cobra nada: não há o que recusar.
  IF NOT v_compra.already_processed AND v_compra.total_coins > p_total_maximo THEN
    RAISE EXCEPTION 'preco mudou' USING ERRCODE = '22023';
  END IF;

  RETURN QUERY SELECT v_compra.purchase_id, v_compra.total_coins, v_compra.unit_price,
                      v_compra.coins_restantes, v_compra.promotion_id, v_compra.already_processed;
END;
$$;

REVOKE ALL ON FUNCTION public.purchase_shop_reward_com_teto(uuid, integer, uuid, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.purchase_shop_reward_com_teto(uuid, integer, uuid, integer) TO authenticated;
