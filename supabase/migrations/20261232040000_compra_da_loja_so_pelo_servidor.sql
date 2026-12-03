-- =============================================================================
-- Compra da loja só pelo servidor
-- -----------------------------------------------------------------------------
-- Depois de o front passar a chamar purchase_shop_reward, o caminho antigo
-- (spend_coins com p_amount do cliente + INSERT em shop_purchases + UPDATE de
-- estoque) ainda deixava qualquer usuário logado comprar pelo preço que quisesse:
-- a policy 'Users can create purchases' aceitava auth.uid() = user_id e
-- shop_purchases/shop_rewards também estavam graváveis direto.
--
-- Aqui a compra sai da API: authenticated perde INSERT/UPDATE/DELETE/TRUNCATE em
-- shop_purchases e a policy de INSERT é removida. A compra continua funcionando
-- porque purchase_shop_reward é SECURITY DEFINER.
--
-- shop_rewards e shop_promotions continuam graváveis porque o painel de admin
-- escreve por supabase.from(...) sob a policy 'Admins can manage rewards' /
-- 'Admins can manage promotions' (só admin). Restringir isso a RPC é follow-up.
--
-- Idempotente: REVOKE e DROP POLICY IF EXISTS.
-- =============================================================================

REVOKE INSERT, UPDATE, DELETE, TRUNCATE
  ON public.shop_purchases
  FROM authenticated;

DROP POLICY IF EXISTS "Users can create purchases" ON public.shop_purchases;

COMMENT ON TABLE public.shop_purchases IS
  'Compras da loja. Só a função purchase_shop_reward (SECURITY DEFINER) escreve; o cliente não insere/edita/apaga.';