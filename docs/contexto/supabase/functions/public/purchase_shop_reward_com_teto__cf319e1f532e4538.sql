CREATE OR REPLACE FUNCTION public.purchase_shop_reward_com_teto(p_reward_id uuid, p_quantity integer, p_request_id uuid, p_total_maximo integer)
 RETURNS TABLE(purchase_id uuid, total_coins integer, unit_price integer, coins_restantes integer, promotion_id uuid, already_processed boolean)
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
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
$function$
