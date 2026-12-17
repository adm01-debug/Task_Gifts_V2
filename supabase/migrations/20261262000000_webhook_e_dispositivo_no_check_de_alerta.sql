-- 20261262000000 — Alerta de webhook/novo dispositivo nunca chegava ao painel
--
-- Motivo: o CHECK security_alerts_alert_type_check (reaplicado em
-- 20261114110500_fix_cron_campaigns_alert_check.sql) aceita apenas os tipos
-- "core" (rate_limit_exceeded, brute_force, suspicious_login, ip_blocked,
-- multiple_failed_2fa, unusual_location), as familias burn_rate/error_budget/
-- sla/digest/lucky_wheel/prediction e push_queue_degraded.
--
-- Quatro produtores gravam tipos fora dessa lista e por isso o INSERT levanta
-- check_violation:
--   check_webhook_sla_and_alert()          -> 'webhook_sla_below_threshold'  (cron diario 04:05)
--   auto_promote_expired_webhook_secrets() -> 'webhook_secret_auto_promoted' (cron diario 03:00)
--   bulk_rotate_webhook_secrets()          -> 'webhook_secret_bulk_rotated'  (acao do admin)
--   edge detect-new-device                 -> 'new_device'                   (login em dispositivo novo)
--
-- Efeito: o cron falha no exato momento em que o alerta e necessario, a
-- rotacao em lote de secrets aborta inteira e o cliente nunca recebe o aviso
-- de novo dispositivo. Os cards dos tres tipos de webhook ja existem em
-- src/pages/SecurityRunbook.tsx e ficavam permanentemente vazios.

ALTER TABLE public.security_alerts DROP CONSTRAINT IF EXISTS security_alerts_alert_type_check;
ALTER TABLE public.security_alerts ADD CONSTRAINT security_alerts_alert_type_check CHECK (
  alert_type = ANY (ARRAY[
    'rate_limit_exceeded','brute_force','suspicious_login','ip_blocked',
    'multiple_failed_2fa','unusual_location',
    'webhook_sla_below_threshold','webhook_secret_auto_promoted','webhook_secret_bulk_rotated',
    'new_device'
  ])
  OR alert_type LIKE 'burn_rate_%'
  OR alert_type LIKE 'error_budget_%'
  OR alert_type LIKE 'sla_%'
  OR alert_type LIKE 'digest_%'
  OR alert_type LIKE 'lucky_wheel_%'
  OR alert_type LIKE 'prediction_%'
  OR alert_type = 'push_queue_degraded'
);
