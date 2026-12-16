-- O cron do aviso morria sem avisar ninguem.
--
-- Medido em producao em 2026-12-16: `notificar_pendentes` levou 46,7 s para
-- 7 avisos (~6,6 s cada, porque toda entrega paga consultas de perfil e a
-- chamada a porta do Zapp). O job chamava `net.http_post` sem
-- `timeout_milliseconds`, que fica no padrao de 5 s: a chamada era abortada
-- no meio e 73 de 460 respostas em 6 h sairam com `timed_out = true`. Como o
-- job so mede o despacho, `cron.job_run_details` registrava `succeeded` o
-- tempo todo - o aviso simplesmente nao chegava.
--
-- Duas correcoes, as duas necessarias:
--   1. o job passa a declarar um teto compativel com o trabalho real;
--   2. a edge envia 3 avisos por rodada (antes 25), entao a rodada fecha em
--      ~20 s e com folga as rodadas de 5 min escoam a fila.
--
-- Idempotente: reexecutar reagenda o mesmo job pelo nome.

DO $outer$
DECLARE
  v_url    text;
  v_secret text;
BEGIN
  SELECT value INTO v_url    FROM _internal.dispatch_config WHERE key = 'project_url';
  SELECT value INTO v_secret FROM _internal.dispatch_config WHERE key = 'cron_secret';

  IF v_url IS NULL OR v_secret IS NULL OR length(v_secret) < 32 THEN
    RAISE WARNING 'sem project_url/cron_secret em _internal.dispatch_config: o job zapp-mensagens-pendentes-5min NAO foi reagendado';
    RETURN;
  END IF;

  PERFORM cron.unschedule('zapp-mensagens-pendentes-5min')
  WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'zapp-mensagens-pendentes-5min');

  PERFORM cron.schedule(
    'zapp-mensagens-pendentes-5min',
    '*/5 * * * *',
    $cmd$
  SELECT net.http_post(
    url := (SELECT value FROM _internal.dispatch_config WHERE key = 'project_url')
           || '/functions/v1/zapp-mensagens',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-internal-secret', (SELECT value FROM _internal.dispatch_config WHERE key = 'cron_secret')
    ),
    body := '{"acao":"notificar_pendentes"}'::jsonb,
    timeout_milliseconds := 120000
  );
$cmd$
  );
END $outer$
