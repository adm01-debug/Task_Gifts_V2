-- Agendamento do envio automatico das notificacoes pendentes pelo Zapp Web V2.
--
-- Regra do dono (14/12/2026): toda mensagem ao colaborador da PROMO BRINDES sai
-- pelo Zapp Web V2. A edge `zapp-mensagens` (acao `notificar_pendentes`) varre
-- `notifications` e manda ao Zapp o que ainda nao virou mensagem; sem agendamento
-- ela nunca roda e o colaborador so recebe o que a administracao envia a mao.
--
-- Padrao de credencial: o mesmo dos jobs internos deste projeto - o segredo fica em
-- `_internal.dispatch_config` (chave `cron_secret`) e e' lido em tempo de execucao
-- dentro do comando do job, entao o valor nunca aparece em `cron.job` nem neste
-- arquivo (20261224110000_cron_internal_jobs_drift.sql).
--
-- Idempotente: `cron.schedule` faz upsert por nome (pg_cron 1.6.4), reaplicar
-- atualiza o job no lugar. Sem `cron_secret` o job NAO e' criado (tomaria 401 para
-- sempre) e a migration apenas avisa.

CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

CREATE SCHEMA IF NOT EXISTS _internal;

CREATE TABLE IF NOT EXISTS _internal.dispatch_config (
  key   TEXT PRIMARY KEY,
  value TEXT
);

ALTER TABLE _internal.dispatch_config ENABLE ROW LEVEL SECURITY;

INSERT INTO _internal.dispatch_config (key, value)
VALUES ('project_url', 'https://eidsaqymojyuhprobfpn.supabase.co')
ON CONFLICT (key) DO NOTHING;

DO $outer$
DECLARE
  v_url    text;
  v_secret text;
BEGIN
  SELECT value INTO v_url    FROM _internal.dispatch_config WHERE key = 'project_url';
  SELECT value INTO v_secret FROM _internal.dispatch_config WHERE key = 'cron_secret';

  IF v_url IS NULL OR v_secret IS NULL OR length(v_secret) < 32 THEN
    RAISE WARNING 'sem project_url/cron_secret em _internal.dispatch_config: o job zapp-mensagens-pendentes-5min NAO foi criado';
    RETURN;
  END IF;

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
    body := '{"acao":"notificar_pendentes"}'::jsonb
  );
$cmd$
  );
END $outer$;