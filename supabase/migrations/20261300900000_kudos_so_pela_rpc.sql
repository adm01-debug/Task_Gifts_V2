-- =============================================================================
-- Kudos só entra pela RPC give_kudos
-- -----------------------------------------------------------------------------
-- Os limites (5 por dia por remetente, 2 por semana para a mesma pessoa) vivem
-- em public.give_kudos, mas a policy "Authenticated users can give kudos" e o
-- GRANT INSERT ainda deixavam gravar direto pela API REST, pulando os limites.
-- O app só grava pela RPC (src/services/kudosService.ts); give_kudos é
-- SECURITY DEFINER e continua inserindo como dono da tabela.
--
-- Idempotente. Não altera dado existente.
-- Reverter: recriar a policy e GRANT INSERT ON public.kudos TO authenticated.
-- =============================================================================

DO $guarda$
BEGIN
  -- Sem a RPC definer, fechar o INSERT deixaria ninguém enviar kudos.
  IF NOT EXISTS (
    SELECT 1 FROM pg_proc
     WHERE oid = to_regprocedure('public.give_kudos(uuid,text,uuid,boolean)')
       AND prosecdef
  ) THEN
    RAISE EXCEPTION 'give_kudos SECURITY DEFINER ausente; INSERT em kudos nao foi fechado';
  END IF;
END
$guarda$;

DROP POLICY IF EXISTS "Authenticated users can give kudos" ON public.kudos;

REVOKE INSERT ON public.kudos FROM PUBLIC, anon, authenticated;
