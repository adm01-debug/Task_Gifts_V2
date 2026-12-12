-- Versao 20261261000000 -> 20261263000000 (2026-12-12): a versao anterior colidia com
-- `20261261000000_blocklist_aplicada_e_varredura_brute_force`, que ja estava no ledger de
-- producao. O migrador pula versao ja registrada, entao este REVOKE nunca rodou; conferido
-- em 2026-12-12: `has_function_privilege('anon', ...)` continuava `true` nas tres funcoes.
-- Duas funcoes SEM chamador no app ficavam abertas para `anon` (qualquer visitante
-- com a publishable key do bundle):
--   * validate_api_key(text, text) -> oraculo de chave de API: devolve as
--     `permissions` da chave quando o par key/secret confere e ainda grava
--     `last_used_at` (escrita sem autenticacao);
--   * log_geo_access(...) -> INSERT direto em geo_access_logs: permite forjar
--     linha de auditoria geografica em nome de qualquer usuario/endpoint;
--   * is_country_allowed(varchar) -> expoe a politica de bloqueio por pais.
-- Nenhuma policy usa as tres (verificado em pg_policies). `is_department_manager`
-- NAO entra: a policy "Managers can view their team members" (role public) a usa.
-- `service_role` e `postgres` continuam com EXECUTE (ACL explicita, sem PUBLIC).

REVOKE EXECUTE ON FUNCTION public.validate_api_key(text, text) FROM anon;
REVOKE EXECUTE ON FUNCTION public.log_geo_access(inet, varchar, varchar, uuid, boolean, text, text, text) FROM anon;
REVOKE EXECUTE ON FUNCTION public.is_country_allowed(varchar) FROM anon;
