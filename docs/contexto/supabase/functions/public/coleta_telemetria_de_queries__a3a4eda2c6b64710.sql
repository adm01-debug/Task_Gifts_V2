CREATE OR REPLACE FUNCTION public.coleta_telemetria_de_queries(p_limite integer DEFAULT 200)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
$function$
