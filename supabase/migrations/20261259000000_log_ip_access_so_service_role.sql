-- Fecha o ultimo caminho de forja no log de auditoria de IP.
--
-- `log_ip_access(inet, uuid, text, boolean, text, text)` e SECURITY DEFINER e
-- grava TODAS as colunas com o que o chamador mandar — inclusive `p_user_id`,
-- `p_was_allowed`, `p_reason` e `p_endpoint`. Nao ha policy de INSERT/UPDATE em
-- `public.ip_access_logs`, entao essa funcao e o unico caminho de escrita.
--
-- A migration 20261249000000 tirou `anon` mas manteve `authenticated` supondo
-- que `ipWhitelistService.logAccess` fosse chamado pela UI. Ele esta orfao:
-- nenhum call site em `src/` (fora o proprio servico e o teste). Logo qualquer
-- usuario logado podia inserir linhas de auditoria falsas, inclusive atribuidas
-- a outro usuario, e o admin veria isso como acesso real.
--
-- O log legitimo e escrito pela edge `verify-ip` com service role, que nao
-- depende deste grant. Idempotente: rodar 2x nao falha.

REVOKE EXECUTE ON FUNCTION public.log_ip_access(inet, uuid, text, boolean, text, text)
  FROM anon, authenticated, PUBLIC;
GRANT EXECUTE ON FUNCTION public.log_ip_access(inet, uuid, text, boolean, text, text)
  TO service_role;

-- is_ip_whitelisted/is_ip_blocked seguem como em 20261249000000 (service_role e
-- a edge); reafirmo para que um GRANT futuro nao reintroduza o oraculo de IP.
REVOKE EXECUTE ON FUNCTION public.is_ip_whitelisted(inet) FROM anon, authenticated, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.is_ip_blocked(inet) FROM anon, authenticated, PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_ip_whitelisted(inet) TO service_role;
GRANT EXECUTE ON FUNCTION public.is_ip_blocked(inet) TO service_role;

NOTIFY pgrst, 'reload schema';

-- APLICADA EM PRODUCAO em 2026-12-12 (Management API, HTTP 201).
-- Verificacao pos-aplicacao em `pg_proc.proacl`:
--   log_ip_access(...)      | postgres=X, service_role=X
--   is_ip_whitelisted(inet) | postgres=X, service_role=X
--   is_ip_blocked(inet)     | postgres=X, service_role=X
-- Prova de negacao: `SET LOCAL ROLE authenticated; SELECT log_ip_access(...)` -> 42501 permission denied.

