-- Reduz a superficie executavel por `anon` (auditoria ao vivo de 2026-12-12).
--
-- Medicao no catalogo de producao (`eidsaqymojyuhprobfpn`, `pg_proc.proacl`):
-- 35 funcoes SECURITY DEFINER do schema `public` respondiam `anon=X`, ou seja,
-- chamaveis por qualquer visitante com a chave publicada no bundle. O caso grave
-- (`exec_sql`, SQL arbitrario como `postgres`) ja foi fechado em
-- 20261226120000_revoga_execute_anon_security_definer.sql: o que sobrou divide-se
-- em tres grupos:
--
--   1. fluxo pre-login e helpers avaliados por policy (`check_login_lockout`,
--      `has_role`, `request_password_reset`...) — PRECISA continuar em `anon`;
--   2. funcoes de trigger/event trigger (`trail_enrollment_progresso_real`,
--      `rls_auto_enable`) — nao sao chamaveis por RPC, o grant e inerte;
--   3. funcoes que exigem sessao e nunca sao chamadas antes do login.
--
-- Esta migration fecha o grupo 3 e os helpers de IP do grupo 1 que nao tem uso
-- sem sessao. Nenhuma delas e necessaria em `anon`: o que fica e so o grupo 1
-- de verdade e os grants inertes do grupo 2.
--
-- Grupo 3: todas as funcoes comecam com `v_chamador := auth.uid(); if v_chamador
-- is null then return ... 'not_authenticated'`, entao o grant a `anon` nao abria
-- escrita nem leitura — era superficie sem uso (defesa em profundidade).
-- Ja `is_ip_whitelisted`/`is_ip_blocked` respondem a QUALQUER chamador e funcionam
-- como oraculo: com a anon key publicada, qualquer pessoa na internet podia testar
-- se um IP esta na allowlist — exatamente o dado que a policy de `ip_whitelist`
-- esconde atras de `has_role(auth.uid(),'admin')`.

-- 1. Helpers de IP: o controle real roda na edge `verify-ip` com service role,
--    lendo `ip_whitelist` direto. Nenhum codigo de `src/` chama essas RPCs
--    (`ipWhitelistService.checkIpWhitelisted` esta orfao desde que a edge
--    assumiu o enforcement), entao saem de `anon` e de `authenticated`.
REVOKE EXECUTE ON FUNCTION public.is_ip_whitelisted(inet) FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.is_ip_blocked(inet) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_ip_whitelisted(inet) TO service_role;
GRANT EXECUTE ON FUNCTION public.is_ip_blocked(inet) TO service_role;

-- 2. Log de acesso: escrito pela edge (service role) e, no cliente, so por
--    `ipWhitelistService.logAccess`, que roda com sessao. Em `anon` qualquer
--    visitante forjava linhas no log de auditoria de IP. `authenticated` fica.
REVOKE EXECUTE ON FUNCTION public.log_ip_access(inet, uuid, text, boolean, text, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.log_ip_access(inet, uuid, text, boolean, text, text) TO service_role;

-- 3. Gamificacao, onboarding e trilhas: chamadas pelo front depois do login.
REVOKE EXECUTE ON FUNCTION public.advance_challenge(text, integer) FROM anon;
REVOKE EXECUTE ON FUNCTION public.advance_mission(uuid, text, integer) FROM anon;
REVOKE EXECUTE ON FUNCTION public.advance_seasonal_challenge(uuid, integer) FROM anon;
REVOKE EXECUTE ON FUNCTION public.claim_onboarding_step_reward(text) FROM anon;
REVOKE EXECUTE ON FUNCTION public.complete_onboarding_step(text) FROM anon;
REVOKE EXECUTE ON FUNCTION public.complete_trail_module(uuid, integer) FROM anon;
REVOKE EXECUTE ON FUNCTION public.enroll_in_trail(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.ensure_mission_progress(uuid, uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.ensure_onboarding_progress(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.guard_engagement_answer_assignment() FROM anon;
REVOKE EXECUTE ON FUNCTION public.init_onboarding_progress() FROM anon;
REVOKE EXECUTE ON FUNCTION public.open_mission_progress(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.refresh_weekly_challenges() FROM anon;
REVOKE EXECUTE ON FUNCTION public.reset_weekly_challenges() FROM anon;
REVOKE EXECUTE ON FUNCTION public.skip_onboarding() FROM anon;
REVOKE EXECUTE ON FUNCTION public.start_trail_module(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.sync_trail_progress(uuid) FROM anon;

GRANT EXECUTE ON FUNCTION public.advance_challenge(text, integer) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.advance_mission(uuid, text, integer) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.advance_seasonal_challenge(uuid, integer) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.claim_onboarding_step_reward(text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.complete_onboarding_step(text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.complete_trail_module(uuid, integer) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.enroll_in_trail(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.ensure_mission_progress(uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.ensure_onboarding_progress(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.guard_engagement_answer_assignment() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.init_onboarding_progress() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.open_mission_progress(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.refresh_weekly_challenges() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.reset_weekly_challenges() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.skip_onboarding() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.start_trail_module(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.sync_trail_progress(uuid) TO authenticated, service_role;

-- APLICADA EM PRODUCAO em 2026-12-12 (Management API, HTTP 201).
-- Verificacao pos-aplicacao em `pg_proc.proacl`:
--   is_ip_whitelisted(inet) | postgres=X, service_role=X
--   is_ip_blocked(inet)     | postgres=X, service_role=X
--   log_ip_access(...)      | postgres=X, authenticated=X, service_role=X
-- 0 das 17 funcoes de sessao ainda tem `anon=X`; as 17 mantem `authenticated=X`.
NOTIFY pgrst, 'reload schema';
