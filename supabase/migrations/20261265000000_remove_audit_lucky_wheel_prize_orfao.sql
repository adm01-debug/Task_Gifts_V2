-- ============================================
-- Remove trigger function orfa da auditoria da Roleta da Sorte
-- ============================================
--
-- audit_lucky_wheel_prize() e a versao antiga da trigger function de auditoria de
-- public.lucky_wheel_prizes. Ela ficou sem nenhum trigger quando
-- 20261228200000_alinha_triggers_department_war_e_auditoria.sql reapontou
-- lucky_wheel_prizes_audit para log_lucky_wheel_prize_change(), que e superior: ignora
-- UPDATE que so mexeu em updated_at e portanto nao polui a trilha.
--
-- Prova de que nao ha dependente (medido em 2026-12-12): pg_trigger nao tem nenhum
-- tgfoid apontando para ela; nada em policy, cron.job, corpo de outra funcao ou frontend
-- (supabase.rpc) a referencia — so a propria migration antiga e o REVOKE de anon.
--
-- Sem CASCADE de proposito: se algum objeto passar a depender dela, a migration falha
-- em vez de derrubar o dependente.
--
-- Idempotente.

DROP FUNCTION IF EXISTS public.audit_lucky_wheel_prize();
