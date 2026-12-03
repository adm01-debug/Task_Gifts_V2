-- =============================================================================
-- Compra da loja só pelo servidor
-- -----------------------------------------------------------------------------
-- Depois de o front passar a chamar purchase_shop_reward (PR anterior), a
-- policy 'Users can create purchases' (WITH CHECK auth.uid() = user_id) ainda
-- deixava qualquer usuário logado inserir uma linha em shop_purchases e chamar
-- spend_coins(p_amount) com o valor que quisesse — compra por 1 moeda.
--
-- Aqui a escrita direta sai da API: authenticated perde INSERT/UPDATE/DELETE
-- em shop_purchases, shop_rewards e shop_promotions. A compra continua
-- funcionando porque purchase_shop_reward é SECURITY DEFINER (roda como dono).
-- Leitura (SELECT) e as policies de leitura ficam como estão.
--
-- Antes de aplicar em produção, conferir se nenhum código chama INSERT/UPDATE/
-- DELETE nessas tabelas fora de admin (ver docs/agentes/banco.md).
--
-- Idempotente: REVOKE e DROP POLICY IF EXISTS.
-- =============================================================================

REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER
  ON public.shop_purchases, public.shop_rewards, public.shop_promotions
  FROM authenticated;

-- O anon não deve nem ler o catálogo (exige login).
REVOKE ALL ON public.shop_purchases, public.shop_rewards, public.shop_promotions FROM anon;

DROP POLICY IF EXISTS "Users can create purchases" ON public.shop_purchases;

COMMENT ON TABLE public.shop_purchases IS
  'Compras da loja. Escrita só pela função purchase_shop_reward (SECURITY DEFINER); o cliente não insere/edita/apaga.';