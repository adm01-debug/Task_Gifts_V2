-- Hardening dos grants da conquista decidida no servidor (2026-12-10).
--
-- `achievement_condition_met(p_user_id, p_key)` recebe o usuario por parametro e
-- estava com `GRANT EXECUTE ... TO authenticated`. Qualquer colaborador logado
-- podia passar o uuid de OUTRA pessoa e descobrir se ela cumpre cada uma das 48
-- condicoes (fez check-in na semana, bateu meta no mes, recebeu kudos do par).
-- E um oraculo sobre o estado de terceiros, mesmo sem escrever nada.
--
-- O uso legitimo e sempre o proprio usuario: `unlock_achievement_secure()` e
-- SECURITY DEFINER e roda como owner, entao continua chamando a funcao mesmo
-- sem grant para `authenticated`.
--
-- `unlock_achievement_secure()` ja recusa sessao sem `auth.uid()`, mas o grant
-- para `anon` tambem sai: nao existe caso de uso sem usuario logado.

REVOKE EXECUTE ON FUNCTION public.achievement_condition_met(uuid, text) FROM authenticated, anon;
GRANT EXECUTE ON FUNCTION public.achievement_condition_met(uuid, text) TO service_role;

REVOKE EXECUTE ON FUNCTION public.unlock_achievement_secure(text) FROM anon;
GRANT EXECUTE ON FUNCTION public.unlock_achievement_secure(text) TO authenticated, service_role;

NOTIFY pgrst, 'reload schema';
