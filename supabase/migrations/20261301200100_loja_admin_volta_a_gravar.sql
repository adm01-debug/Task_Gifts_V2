-- =============================================================================
-- Painel da loja volta a gravar recompensas e promoções
-- -----------------------------------------------------------------------------
-- 20261232040000 deixou shop_rewards e shop_promotions graváveis de propósito
-- (o painel escreve por supabase.from(...)). No banco vivo, porém,
-- authenticated tem só SELECT nas duas: foi aplicada a primeira versão daquela
-- migration, que revogava também estas. Com isso o admin recebe
-- "permission denied" e não consegue criar promoção nem recompensa.
--
-- Quem pode gravar continua decidido pela RLS ("Admins can manage rewards" e
-- "Admins can manage promotions"), que exige has_role(..., 'admin').
--
-- shop_rewards NÃO recebe DELETE: as FKs são ON DELETE CASCADE, e apagar uma
-- recompensa levaria junto o histórico de compras dela. "Excluir recompensa"
-- continua recusado, como hoje; para tirar da loja, desative (is_active).
-- shop_promotions recebe DELETE: nada referencia a promoção.
--
-- Idempotente. Não altera dado existente.
-- Reverter: REVOKE INSERT, UPDATE nas duas tabelas e DELETE em shop_promotions
-- FROM authenticated.
-- =============================================================================

BEGIN;

-- A trava vem antes de qualquer GRANT: dentro de DO, o RAISE EXCEPTION aborta so o bloco,
-- e sem transacao aberta o psql seguiria para os GRANT seguintes e liberaria a escrita
-- assim mesmo. Com BEGIN, a recusa derruba a transacao inteira.
DO $guarda$
BEGIN
  -- Sem RLS, o GRANT abriria as tabelas para qualquer usuário logado.
  IF EXISTS (
    SELECT 1 FROM pg_class
     WHERE oid IN (to_regclass('public.shop_rewards'), to_regclass('public.shop_promotions'))
       AND NOT relrowsecurity
  ) THEN
    RAISE EXCEPTION 'RLS desligada em shop_rewards/shop_promotions; escrita nao foi liberada';
  END IF;
END
$guarda$;

GRANT INSERT, UPDATE ON TABLE public.shop_rewards TO authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.shop_promotions TO authenticated;

COMMIT;
