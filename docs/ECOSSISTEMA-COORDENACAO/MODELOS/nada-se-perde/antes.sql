-- ============================================================================
-- nada-se-perde / antes.sql
-- ----------------------------------------------------------------------------
-- Rode ANTES de aplicar o modelo, no sistema de destino, e guarde a saida.
-- Ele responde tres perguntas que decidem se o padrao cabe sem quebrar rotina:
--   1) que FUNCAO apaga (e que esvazia tabela) -- e por isso que o modelo
--      nasce com um por vez e TRUNCATE DESLIGADOS;
--   2) que ROTINA roda em horario fixo (job/pg_cron) e pode ser afetada;
--   3) que TABELAS sao as mais apagadas/reescritas -- as candidatas a lista
--      tecnica de nome.
-- Somente leitura: nao altera nada. Nao use com -v ON_ERROR_STOP em base sem
-- pg_cron/extensao: cada bloco que nao existir devolve aviso e segue.
-- ============================================================================
\pset pager off
\echo '=== 1. FUNCOES QUE APAGAM (DELETE) OU ESVAZIAM (TRUNCATE) EM public ==='
SELECT n.nspname AS esquema,
       p.proname  AS funcao,
       CASE WHEN p.prosrc ~* 'truncate' THEN 'truncate' ELSE 'delete' END AS verbo,
       CASE WHEN p.prosecdef THEN 'security definer' ELSE 'invoker' END AS executa_como,
       pg_get_userbyid(p.proowner) AS dono
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
 WHERE n.nspname NOT IN ('pg_catalog','information_schema')
   AND p.prokind = 'f'
   AND p.prosrc ~* '\m(delete\s+from|truncate\s+)\M'
 ORDER BY 1, 3, 2;

\echo '=== 2. ROTINAS AGENDADAS (pg_cron, se existir) ==='
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    EXECUTE 'SELECT jobid, schedule, command, active FROM cron.job ORDER BY jobid';
  ELSE
    RAISE NOTICE 'sem pg_cron neste banco: confira o agendador externo (n8n, edge function, worker)';
  END IF;
END $$;

\echo '=== 3. TABELAS MAIS ESCRITAS/APAGADAS (n_tup_del alto = alvo de rotina) ==='
SELECT c.relname AS tabela,
       s.n_live_tup AS linhas_agora,
       s.n_tup_del  AS linhas_apagadas_desde_o_reset,
       s.n_tup_upd  AS linhas_atualizadas,
       pg_size_pretty(pg_total_relation_size(c.oid)) AS tamanho
  FROM pg_stat_user_tables s
  JOIN pg_class c ON c.oid = s.relid
  JOIN pg_namespace n ON n.oid = c.relnamespace
 WHERE n.nspname = 'public'
 ORDER BY s.n_tup_del DESC
 LIMIT 30;

\echo '=== 4. JA TEM PROTECAO? (gatilho de trilha existente, para nao duplicar) ==='
SELECT c.relname AS tabela,
       string_agg(g.tgname, ', ' ORDER BY g.tgname) AS gatilhos
  FROM pg_trigger g
  JOIN pg_class c ON c.oid = g.tgrelid
  JOIN pg_namespace n ON n.oid = c.relnamespace
 WHERE n.nspname = 'public' AND NOT g.tgisinternal
   AND (g.tgname ILIKE '%zz_nada_se_perde%' OR g.tgname ILIKE '%exclu%' OR g.tgname ILIKE '%deleted%')
 GROUP BY c.relname ORDER BY 1;

\echo '=== 5. TABELAS QUE CAIRIAM NA LISTA TECNICA POR PADRAO DE NOME ==='
SELECT c.relname AS tabela,
       substring(c.relname FROM '(rate_limit|_cache|health|metrics|telemetry|performance|snapshot|processing_log)') AS padrao_casado
  FROM pg_class c
 WHERE c.relnamespace = 'public'::regnamespace
   AND c.relkind IN ('r','p') AND NOT c.relispartition
   AND c.relname ~* '(rate_limit|_cache|health|metrics|telemetry|performance|snapshot|processing_log)'
 ORDER BY 1;

\echo '=== 6. TABELAS COM COLUNA QUE PARECE SEGREDO (o modelo guarda sem o conteudo) ==='
SELECT c.relname AS tabela,
       string_agg(a.attname, ', ' ORDER BY a.attname) AS colunas
  FROM pg_attribute a
  JOIN pg_class c ON c.oid = a.attrelid
 WHERE c.relnamespace = 'public'::regnamespace
   AND c.relkind = 'r' AND NOT c.relispartition
   AND a.attnum > 0 AND NOT a.attisdropped
   AND a.attname ~* '(senha|password|passwd|secret|segredo|api_key|apikey|access_token|refresh_token|private_key|chave_privada)'
 GROUP BY c.relname ORDER BY 1;
