-- Telemetria de queries: a tela /admin/telemetria (card "Telemetria - Queries
-- lentas e metricas de performance", AdminPanel.tsx:186) le
-- public.query_telemetry desde a criacao da tabela, mas nenhuma camada grava
-- nela: medido em producao em 2026-12-15 a tabela tem 0 linhas e nenhuma
-- migration, funcao ou edge function faz INSERT. O cron de limpeza
-- (cleanup-query-telemetry, 20261228120000_cron_jobs_e_leaderboard_cache.sql)
-- existia so para apagar o que ninguem escrevia, entao os cards de contagem, o
-- Top Offenders e o PDF exportado mostravam zero para sempre.
--
-- Agora: a extensao pg_stat_statements (ja instalada em extensions) alimenta a
-- tabela de 6 em 6 horas com o tempo medio real por tabela e por funcao de
-- public. Severidade usa os mesmos cortes que a tela pinta: slow a partir de
-- 500 ms e very_slow a partir de 2000 ms. count_mode = 'pg_stat_statements'
-- marca a origem, para nao confundir com instrumentacao de cliente (que nao
-- existe e nao e necessaria).

-- 1) Coleta ----------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.coleta_telemetria_de_queries(p_limite integer DEFAULT 200)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_gravadas integer := 0;
BEGIN
  -- Instancia sem a extensao: nao e erro, so nao ha o que coletar.
  IF to_regclass('extensions.pg_stat_statements') IS NULL THEN
    RETURN 0;
  END IF;

  WITH bruto AS (
    SELECT
      s.mean_exec_time,
      s.calls,
      s.rows,
      lower(replace(s.query, '"', '')) AS consulta,
      substring(lower(replace(s.query, '"', '')) from '(?:from|into|update)\s+(?:public\.)?([a-z0-9_]+)') AS tabela,
      substring(lower(replace(s.query, '"', '')) from 'public\.([a-z0-9_]+)\s*\(') AS funcao
    FROM extensions.pg_stat_statements s
    WHERE s.calls >= 5
      AND s.mean_exec_time >= 50
      AND s.query NOT ILIKE '%pg_stat%'
  ),
  alvo AS (
    SELECT
      CASE
        WHEN b.consulta LIKE 'insert into %' THEN 'insert'
        WHEN b.consulta LIKE 'update %' THEN 'update'
        WHEN b.consulta LIKE 'delete from %' THEN 'delete'
        ELSE 'select'
      END AS operation,
      coalesce(c.relname, b.funcao) AS alvo_nome,
      (c.relname IS NOT NULL) AS eh_tabela,
      round(b.mean_exec_time)::integer AS duration_ms,
      round(b.rows / nullif(b.calls, 0))::integer AS record_count
    FROM bruto b
    LEFT JOIN pg_class c
      ON c.relname = b.tabela
     AND c.relnamespace = 'public'::regnamespace
     AND c.relkind IN ('r', 'p', 'v', 'm')
    -- So alvo resolvido: tabela/view de public ou funcao de public.
    WHERE c.relname IS NOT NULL
       OR b.funcao IS NOT NULL
  )
  INSERT INTO public.query_telemetry
    (operation, table_name, rpc_name, duration_ms, record_count, count_mode, severity)
  SELECT
    a.operation,
    CASE WHEN a.eh_tabela THEN a.alvo_nome END,
    CASE WHEN a.eh_tabela THEN NULL ELSE a.alvo_nome END,
    a.duration_ms,
    a.record_count,
    'pg_stat_statements',
    CASE
      WHEN a.duration_ms >= 2000 THEN 'very_slow'
      WHEN a.duration_ms >= 500 THEN 'slow'
      ELSE 'normal'
    END
  FROM alvo a
  ORDER BY a.duration_ms DESC
  LIMIT greatest(coalesce(p_limite, 200), 1);

  GET DIAGNOSTICS v_gravadas = ROW_COUNT;
  RETURN v_gravadas;
END
$$;

-- So o cron escreve: a tela e admin-only e o front nao tem INSERT legitimo.
REVOKE ALL ON FUNCTION public.coleta_telemetria_de_queries(integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.coleta_telemetria_de_queries(integer) FROM anon;
REVOKE ALL ON FUNCTION public.coleta_telemetria_de_queries(integer) FROM authenticated;

-- 2) Cron de 6 em 6 horas --------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'coleta-telemetria-queries') THEN
    PERFORM cron.schedule('coleta-telemetria-queries', '0 */6 * * *',
      'SELECT public.coleta_telemetria_de_queries()');
  END IF;
END
$$;