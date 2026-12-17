-- audit_logs: o grant INSERT para authenticated nunca foi adicionado.
-- A policy "Authenticated insert audit logs" (ou "System can insert audit logs")
-- existia desde a criacao da tabela, mas sem o privilegio de tabela o RLS nunca
-- chega a ser verificado: o insert falha com 403 e e engolido pelo catch{} de
-- auditService.ts, mantendo audit_logs sempre vazia em producao.

GRANT INSERT ON TABLE public.audit_logs TO authenticated;