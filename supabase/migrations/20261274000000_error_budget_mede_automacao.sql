-- Error Budget passa a medir a automacao do banco com dado real.
--
-- As duas superficies que a tela mede hoje (`webhook_delivery_logs` e
-- `api_request_logs`) nao tem produtor e estao em 0 linhas, entao a RPC cai no
-- ELSE 100 e a tela mostra "sem dados" para sempre. O agendador do banco, porem,
-- grava cada execucao em `cron.job_run_details`: em 2026-12-13 havia 22.225
-- execucoes em 30 dias, todas com status conhecido.
--
-- Este patch ADICIONA o bloco `automation` (e `automation_slo_pct`) ao JSON:
-- nenhuma chave existente muda de nome, tipo ou valor, e a assinatura da funcao
-- continua a mesma (parametro novo criaria sobrecarga e o GRANT antigo deixaria
-- de valer). Idempotente por construcao (`CREATE OR REPLACE`).
--
-- Leitura de `cron.job_run_details` por EXECUTE dinamico de proposito: banco sem
-- pg_cron (Postgres descartavel nos testes) so nao mede, em vez de nao compilar.

CREATE OR REPLACE FUNCTION public.get_error_budget_30d(p_webhook_slo numeric DEFAULT 99.0, p_api_slo numeric DEFAULT 99.0)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_is_admin BOOLEAN;
  v_result JSONB;
  v_wh_total BIGINT;
  v_wh_success BIGINT;
  v_wh_fail BIGINT;
  v_wh_rate NUMERIC;
  v_wh_budget_total NUMERIC;
  v_wh_budget_consumed NUMERIC;
  v_wh_burn_pct NUMERIC;
  v_api_total BIGINT;
  v_api_success BIGINT;
  v_api_fail BIGINT;
  v_api_rate NUMERIC;
  v_api_budget_total NUMERIC;
  v_api_budget_consumed NUMERIC;
  v_api_burn_pct NUMERIC;
  v_timeline JSONB;
  -- Automacao do banco (cron): unica fonte operacional que ja tem historico real.
  v_cron_total BIGINT;
  v_cron_success BIGINT;
  v_cron_fail BIGINT;
  v_cron_rate NUMERIC;
  v_cron_budget_total NUMERIC;
  v_cron_budget_consumed NUMERIC;
  v_cron_burn_pct NUMERIC;
BEGIN
  -- Guard canônico: auth.uid() NULL (service_role/cron) passa;
  -- usuário logado precisa ser admin.
  SELECT public.has_role(auth.uid(), 'admin'::app_role) INTO v_is_admin;
  IF auth.uid() IS NOT NULL AND NOT COALESCE(v_is_admin, false) THEN
    RAISE EXCEPTION 'insufficient_privilege' USING ERRCODE = '42501';
  END IF;

  -- Webhooks aggregate
  SELECT
    COUNT(*)::BIGINT,
    COUNT(*) FILTER (WHERE success = true)::BIGINT,
    COUNT(*) FILTER (WHERE success = false)::BIGINT
  INTO v_wh_total, v_wh_success, v_wh_fail
  FROM public.webhook_delivery_logs
  WHERE created_at >= now() - interval '30 days';

  v_wh_rate := CASE WHEN v_wh_total > 0 THEN ROUND((v_wh_success::NUMERIC / v_wh_total) * 100, 4) ELSE 100 END;
  v_wh_budget_total := ROUND(v_wh_total * ((100 - p_webhook_slo) / 100.0), 2);
  v_wh_budget_consumed := v_wh_fail;
  v_wh_burn_pct := CASE WHEN v_wh_budget_total > 0 THEN ROUND((v_wh_budget_consumed / v_wh_budget_total) * 100, 2) ELSE 0 END;

  -- API aggregate (coluna real: response_status)
  SELECT
    COUNT(*)::BIGINT,
    COUNT(*) FILTER (WHERE response_status BETWEEN 200 AND 399)::BIGINT,
    COUNT(*) FILTER (WHERE response_status >= 400 OR response_status IS NULL)::BIGINT
  INTO v_api_total, v_api_success, v_api_fail
  FROM public.api_request_logs
  WHERE created_at >= now() - interval '30 days';

  v_api_rate := CASE WHEN v_api_total > 0 THEN ROUND((v_api_success::NUMERIC / v_api_total) * 100, 4) ELSE 100 END;
  v_api_budget_total := ROUND(v_api_total * ((100 - p_api_slo) / 100.0), 2);
  v_api_budget_consumed := v_api_fail;
  v_api_burn_pct := CASE WHEN v_api_budget_total > 0 THEN ROUND((v_api_budget_consumed / v_api_budget_total) * 100, 2) ELSE 0 END;

  -- Automacao (cron do banco). `api_request_logs` e `webhook_delivery_logs` ainda
  -- nao tem produtor e ficam em 0 linhas; o agendador, porem, grava cada execucao
  -- em `cron.job_run_details`. O SLO de automacao fica fixo em 99% para nao mudar
  -- a assinatura da funcao (parametro novo criaria sobrecarga e perderia o GRANT).
  -- Referencia dinamica: banco sem pg_cron (teste descartavel) apenas nao mede.
  IF to_regclass('cron.job_run_details') IS NOT NULL THEN
    EXECUTE $cron$
      SELECT COUNT(*)::BIGINT,
             COUNT(*) FILTER (WHERE status = 'succeeded')::BIGINT,
             COUNT(*) FILTER (WHERE status = 'failed')::BIGINT
        FROM cron.job_run_details
       WHERE start_time >= now() - interval '30 days'
    $cron$ INTO v_cron_total, v_cron_success, v_cron_fail;
  END IF;

  v_cron_rate := CASE WHEN COALESCE(v_cron_total, 0) > 0
    THEN ROUND((v_cron_success::NUMERIC / v_cron_total) * 100, 4) ELSE 100 END;
  v_cron_budget_total := ROUND(COALESCE(v_cron_total, 0) * ((100 - 99.0) / 100.0), 2);
  v_cron_budget_consumed := COALESCE(v_cron_fail, 0);
  v_cron_burn_pct := CASE WHEN v_cron_budget_total > 0
    THEN ROUND((v_cron_budget_consumed / v_cron_budget_total) * 100, 2) ELSE 0 END;

  -- Daily timeline
  WITH days AS (
    SELECT generate_series(
      date_trunc('day', now() - interval '29 days'),
      date_trunc('day', now()),
      interval '1 day'
    ) AS day
  ),
  wh AS (
    SELECT date_trunc('day', created_at) AS day,
           COUNT(*) AS total,
           COUNT(*) FILTER (WHERE success = false) AS fail
    FROM public.webhook_delivery_logs
    WHERE created_at >= now() - interval '30 days'
    GROUP BY 1
  ),
  api AS (
    SELECT date_trunc('day', created_at) AS day,
           COUNT(*) AS total,
           COUNT(*) FILTER (WHERE response_status >= 400 OR response_status IS NULL) AS fail
    FROM public.api_request_logs
    WHERE created_at >= now() - interval '30 days'
    GROUP BY 1
  )
  SELECT jsonb_agg(row_to_json(t) ORDER BY t.day)
  INTO v_timeline
  FROM (
    SELECT
      d.day,
      COALESCE(wh.total, 0) AS webhook_total,
      COALESCE(wh.fail, 0) AS webhook_fail,
      COALESCE(api.total, 0) AS api_total,
      COALESCE(api.fail, 0) AS api_fail
    FROM days d
    LEFT JOIN wh ON wh.day = d.day
    LEFT JOIN api ON api.day = d.day
  ) t;

  v_result := jsonb_build_object(
    'window_days', 30,
    'generated_at', now(),
    'webhook_slo_pct', p_webhook_slo,
    'api_slo_pct', p_api_slo,
    'webhooks', jsonb_build_object(
      'total', v_wh_total,
      'success', v_wh_success,
      'failed', v_wh_fail,
      'success_rate_pct', v_wh_rate,
      'budget_total', v_wh_budget_total,
      'budget_consumed', v_wh_budget_consumed,
      'burn_pct', v_wh_burn_pct,
      'status', CASE
        WHEN v_wh_burn_pct >= 90 THEN 'critical'
        WHEN v_wh_burn_pct >= 75 THEN 'high'
        WHEN v_wh_burn_pct >= 50 THEN 'warning'
        ELSE 'healthy'
      END
    ),
    'external_api', jsonb_build_object(
      'total', v_api_total,
      'success', v_api_success,
      'failed', v_api_fail,
      'success_rate_pct', v_api_rate,
      'budget_total', v_api_budget_total,
      'budget_consumed', v_api_budget_consumed,
      'burn_pct', v_api_burn_pct,
      'status', CASE
        WHEN v_api_burn_pct >= 90 THEN 'critical'
        WHEN v_api_burn_pct >= 75 THEN 'high'
        WHEN v_api_burn_pct >= 50 THEN 'warning'
        ELSE 'healthy'
      END
    ),
    'automation_slo_pct', 99.0,
    'automation', jsonb_build_object(
      'total', COALESCE(v_cron_total, 0),
      'success', COALESCE(v_cron_success, 0),
      'failed', COALESCE(v_cron_fail, 0),
      'success_rate_pct', COALESCE(v_cron_rate, 100),
      'budget_total', COALESCE(v_cron_budget_total, 0),
      'budget_consumed', COALESCE(v_cron_budget_consumed, 0),
      'burn_pct', COALESCE(v_cron_burn_pct, 0),
      'status', CASE
        WHEN COALESCE(v_cron_burn_pct, 0) >= 90 THEN 'critical'
        WHEN COALESCE(v_cron_burn_pct, 0) >= 75 THEN 'high'
        WHEN COALESCE(v_cron_burn_pct, 0) >= 50 THEN 'warning'
        ELSE 'healthy'
      END
    ),
    'timeline', COALESCE(v_timeline, '[]'::jsonb)
  );

  RETURN v_result;
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.get_error_budget_30d(NUMERIC, NUMERIC) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_error_budget_30d(NUMERIC, NUMERIC) TO authenticated, service_role;
