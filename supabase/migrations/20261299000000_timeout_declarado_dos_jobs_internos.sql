-- O dispatcher do outbox morria a cada 5 min com o timeout padrao do pg_net.
--
-- Medido em producao em 2026-12-16: `net._http_response` traz uma linha sem
-- status por bloco de 5 minutos (16 no historico curto da tabela), sempre a
-- mesma chamada repetida - e `{"processed":0}` provando que a edge responde.
-- Nenhum dos cinco jobs internos declara `timeout_milliseconds`, entao herdam
-- o padrao de 5 s do pg_net; `push-outbox-dispatcher` roda a cada minuto e
-- paga consultas ao outbox + chamada HTTP, o que passa de 5 s com folga.
-- `cron.job_run_details` registra `succeeded` o tempo todo porque so mede o
-- despacho: o timeout some sem alerta.
--
-- O comando dos cinco jobs e' reescrito exatamente como em 20261224110000
-- (mesmo formato, mesmo segredo lido da config), acrescentando apenas o teto.
-- O slug da funcao continua vindo do nome do job, entao o corpo do bloco DO
-- nao muda se outro job entrar na lista.

DO $outer$
DECLARE
  v_url    text;
  v_secret text;
  v_names  text[] := ARRAY['push-outbox-dispatcher',
                           'burn-rate-monitor-5min',
                           'error-budget-monitor-daily',
                           'security-weekly-digest',
                           'webhook-health-monitor-every-15min'];
  v_scheds text[] := ARRAY['* * * * *',
                           '*/5 * * * *',
                           '0 12 * * *',
                           '0 13 * * 1',
                           '*/15 * * * *'];
  v_slugs  text[] := ARRAY['push-outbox-dispatcher',
                           'burn-rate-monitor',
                           'error-budget-monitor',
                           'security-weekly-digest',
                           'webhook-health-monitor'];
  i        int;
BEGIN
  SELECT value INTO v_url FROM _internal.dispatch_config WHERE key = 'project_url';
  SELECT value INTO v_secret FROM _internal.dispatch_config WHERE key = 'cron_secret';

  IF v_url IS NULL OR v_secret IS NULL OR length(v_secret) < 32 THEN
    RAISE WARNING 'sem project_url/cron_secret em _internal.dispatch_config: os jobs internos mantem o timeout padrao de 5 s';
    RETURN;
  END IF;

  FOR i IN 1..array_length(v_names, 1) LOOP
    PERFORM cron.schedule(
      v_names[i],
      v_scheds[i],
      format($cmd$
  SELECT net.http_post(
    url := (SELECT value FROM _internal.dispatch_config WHERE key = 'project_url')
           || '/functions/v1/%s',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-internal-secret', (SELECT value FROM _internal.dispatch_config WHERE key = 'cron_secret')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  );
$cmd$, v_slugs[i])
    );
  END LOOP;
END $outer$;
