-- Catalogo de consultas de leitura no banco vivo, usado por
-- .github/workflows/db-migrate.yml (modo consulta -> scripts/db-audit/consultar-sql.mjs).
-- Cada consulta comeca com '-- nome: <slug>' e roda sozinha, numa unica instrucao.
-- Fica versionado de proposito: texto digitado no disparo nunca vira SQL.

-- nome: janela_de_silencio
-- Cobertura do silencio por usuario: quem tem linha ligada, quem so tem a linha padrao e
-- quem ficou de fora do backfill (criado depois dele).
SELECT
  (SELECT count(*) FROM auth.users) AS usuarios,
  (SELECT count(*) FROM public.notification_preferences) AS linhas_de_preferencia,
  (SELECT count(*) FROM public.notification_preferences WHERE do_not_disturb_enabled) AS silencio_ligado,
  (SELECT count(*) FROM public.notification_preferences
    WHERE coalesce(do_not_disturb_start, quiet_hours_start) = '22:00'::time
      AND coalesce(do_not_disturb_end, quiet_hours_end) = '08:00'::time) AS janela_padrao

-- nome: usuarios_sem_preferencia
-- Usuarios sem nenhuma linha em notification_preferences: o silencio e os tipos de aviso nao valem para eles.
SELECT u.id, u.email, u.created_at
FROM auth.users u
LEFT JOIN public.notification_preferences p ON p.user_id = u.id
WHERE p.user_id IS NULL
ORDER BY u.created_at

-- nome: lembrete_semanal_cron
-- Ultimas execucoes do job do lembrete semanal, para provar que saiu sem toque humano.
SELECT jobid, status, return_message, start_time, end_time
FROM cron.job_run_details
WHERE jobid IN (SELECT jobid FROM cron.job WHERE jobname = 'engagement-reminders')
ORDER BY start_time DESC
LIMIT 20

-- nome: jobs_do_cron
-- Todo job agendado, com o ultimo status conhecido. A "ultima execucao" so vale se o cleanup de
-- 7 dias (cleanup-job-run-details-7d) tambem estiver com execucao recente; senao a tabela pode
-- estar vazia e o NULL significa "sem registro", nao "nunca rodou".
SELECT j.jobid, j.jobname, j.schedule, j.active,
  (SELECT max(d.start_time) FROM cron.job_run_details d WHERE d.jobid = j.jobid) AS ultima_execucao
FROM cron.job j
ORDER BY j.jobid

-- nome: rastros_do_lembrete
-- Por que o engagement-reminders (segunda 11:00 UTC) nao deixa aviso. Olha a serie inteira desde 01/09,
-- nao so os 7 dias do job_run_details: o cleanup-job-run-details-7d apaga o historico.
WITH segundas AS (
  SELECT min(created_at) AS primeiro, count(*) AS avisos
  FROM public.notifications
  WHERE created_at >= '2026-09-01 00:00:00+00'::timestamptz
    AND (extract(isodow FROM created_at) = 1 OR extract(isodow FROM (created_at AT TIME ZONE 'America/Sao_Paulo')) = 1)
), janela AS (
  SELECT count(*) AS avisos_na_hora_do_job
  FROM public.notifications
  WHERE created_at >= '2026-09-01 00:00:00+00'::timestamptz
    AND extract(hour FROM (created_at AT TIME ZONE 'America/Sao_Paulo')) = 8
)
SELECT
  (SELECT count(*) FROM public.notifications) AS notificacoes_total,
  (SELECT count(*) FROM public.push_outbox) AS push_outbox_total,
  (SELECT min(created_at) FROM public.notifications) AS primeira_notificacao,
  (SELECT max(created_at) FROM public.notifications) AS ultima_notificacao,
  (SELECT min(created_at) FROM public.push_outbox) AS primeiro_push,
  (SELECT count(*) FROM public.notifications WHERE created_at >= '2026-09-01 00:00:00+00'::timestamptz) AS notificacoes_desde_setembro,
  (SELECT avisos FROM segundas) AS em_segundas,
  (SELECT avisos_na_hora_do_job FROM janela) AS as_8h_de_brasilia,
  (SELECT count(*) FROM public.notification_preferences WHERE do_not_disturb_enabled) AS silencio_ligado,
  (SELECT count(*) FROM public.notification_preferences) AS linhas_de_preferencia
-- nome: jobs_do_usuario
-- Cobertura da janela de silencio: quantas linhas, quantos usuarios e desde quando.
SELECT count(*) AS linhas, count(DISTINCT user_id) AS usuarios_cobertos,
  count(*) FILTER (WHERE do_not_disturb_enabled) AS silencio_ligado,
  min(created_at) AS primeira_linha, max(created_at) AS ultima_linha
FROM public.notification_preferences

-- nome: ultima_entrega_do_lembrete
-- O que a ultima execucao do engagement-reminders entregou. Vazio quando o job_run_details foi limpo.
SELECT d.jobid, d.status, d.return_message, d.start_time, d.end_time,
  (SELECT count(*) FROM public.notifications n WHERE n.created_at >= d.start_time) AS avisos_criados_desde
FROM cron.job_run_details d
JOIN cron.job j ON j.jobid = d.jobid
WHERE j.jobname = 'engagement-reminders'
ORDER BY d.start_time DESC
LIMIT 5

-- nome: entregas_recentes_do_lembrete
-- O que chegou em notifications e push_outbox desde 20/11, para reconhecer a entrega do
-- engagement-reminders sem depender de cron.job_run_details. push_outbox nao tem o id do aviso:
-- a ligacao possivel e por type + mesma hora, feita em CTE (subquery com coluna da consulta externa
-- e proibida dentro de GROUP BY: erro 42803 no run 46023668003).
WITH avisos AS (
  SELECT date_trunc('hour', created_at) AS hora, type, count(*) AS avisos
  FROM public.notifications
  WHERE created_at >= '2026-11-20 00:00:00+00'::timestamptz
  GROUP BY 1, 2
), pushes AS (
  SELECT date_trunc('hour', created_at) AS hora, type, count(*) AS pushes
  FROM public.push_outbox
  WHERE created_at >= '2026-11-20 00:00:00+00'::timestamptz
  GROUP BY 1, 2
)
SELECT a.hora, a.type, a.avisos, coalesce(p.pushes, 0) AS pushes_na_mesma_hora
FROM avisos a
LEFT JOIN pushes p ON p.hora = a.hora AND p.type = a.type
ORDER BY a.hora DESC, a.type
LIMIT 60

-- nome: entregas_do_lembrete_semanal
-- Entrega do engagement-reminders (segunda, 0 11 * * 1): avisos por data e tipo em toda segunda desde 01/09.
-- O job_run_details nao guarda essa execucao, entao a prova de entrega vem do efeito em notifications
-- e do push enfileirado na mesma hora e do mesmo tipo.
-- Colunas com nome de tabela (created_at) dentro da CTE precisam de GROUP BY pela expressao inteira.
WITH avisos AS (
  SELECT date_trunc('day', n.created_at) AS dia, n.type AS tipo, count(*) AS qtd, min(n.created_at) AS primeiro
  FROM public.notifications n
  WHERE extract(isodow FROM n.created_at) = 1 AND n.created_at >= '2026-09-01 00:00:00+00'::timestamptz
  GROUP BY date_trunc('day', n.created_at), n.type
), pushes AS (
  SELECT date_trunc('hour', o.created_at) AS hora, o.type AS tipo, count(*) AS qtd
  FROM public.push_outbox o
  WHERE extract(isodow FROM o.created_at) = 1
  GROUP BY date_trunc('hour', o.created_at), o.type
)
SELECT a.dia, a.tipo, a.qtd AS avisos, a.primeiro, coalesce(sum(p.qtd), 0) AS pushes_do_dia
FROM avisos a
LEFT JOIN pushes p ON p.tipo = a.tipo AND p.hora = date_trunc('hour', a.primeiro)
GROUP BY a.dia, a.tipo, a.qtd, a.primeiro
ORDER BY a.dia DESC, a.tipo
LIMIT 40

-- nome: ultima_execucao_por_job
-- Data da ultima linha de cada job em cron.job_run_details e quanto dessa tabela ainda existe.
-- Serve para separar "job nunca rodou" de "registro apagado pelo cleanup de 7 dias".
SELECT d.jobid, j.jobname, max(d.start_time) AS ultima_linha, count(*) AS linhas,
  min(d.start_time) AS linha_mais_velha
FROM cron.job_run_details d
JOIN cron.job j ON j.jobid = d.jobid
GROUP BY d.jobid, j.jobname
ORDER BY max(d.start_time) DESC

-- nome: elegiveis_do_lembrete
-- Quantas pessoas a regra do send_engagement_reminders deveria atingir agora: ciclo ativo, dentro da
-- janela e pergunta nao respondida. Zero aqui explica o job 65 sem linha em job_run_details.
WITH ativos AS (
  SELECT id, title, ends_at FROM public.engagement_cycles WHERE status = 'active'
    AND starts_at <= now() AND ends_at > now()
), pendentes AS (
  SELECT a.user_id, count(*) AS perguntas
  FROM public.engagement_question_assignments a
  JOIN ativos c ON c.id = a.cycle_id
  JOIN public.profiles p ON p.id = a.user_id AND p.status = 'confirmed'
  WHERE a.answered_at IS NULL
  GROUP BY a.user_id
)
SELECT (SELECT count(*) FROM public.engagement_cycles) AS ciclos_total,
  (SELECT count(*) FROM ativos) AS ciclos_ativos,
  (SELECT count(*) FROM public.engagement_cycles WHERE status = 'active') AS marcados_ativos,
  (SELECT count(*) FROM public.engagement_question_assignments) AS atribuicoes_total,
  (SELECT count(*) FROM public.engagement_question_assignments WHERE answered_at IS NULL) AS sem_resposta,
  (SELECT count(*) FROM pendentes) AS pessoas_elegiveis,
  (SELECT coalesce(sum(perguntas), 0) FROM pendentes) AS perguntas_pendentes

-- nome: alcance_do_silencio
-- Janela de silencio com a regra que o dispatcher usa (America/Sao_Paulo por padrao) + os tipos que
-- de fato chegariam entre 22h e 8h se a regra fosse aplicada hoje. O dispatcher foi agendado antes
-- da janela entrar no codigo, entao o teste final e um push as 22h.
WITH prefs AS (
  SELECT user_id, do_not_disturb_enabled, do_not_disturb_start AS quiet_hours_start,
    do_not_disturb_end AS quiet_hours_end
  FROM public.notification_preferences
), agora AS (
  SELECT (now() AT TIME ZONE 'America/Sao_Paulo')::time AS hora_local
)
SELECT
  p.do_not_disturb_enabled, p.quiet_hours_start, p.quiet_hours_end, count(*) AS pessoas,
  (SELECT hora_local FROM agora) AS hora_local_agora,
  CASE WHEN p.quiet_hours_start > p.quiet_hours_end
    THEN (SELECT hora_local FROM agora) >= p.quiet_hours_start
         OR (SELECT hora_local FROM agora) < p.quiet_hours_end
    ELSE (SELECT hora_local FROM agora) >= p.quiet_hours_start
         AND (SELECT hora_local FROM agora) < p.quiet_hours_end
  END AS em_silencio_agora,
  (SELECT count(*) FROM public.notifications
    WHERE created_at >= now() - interval '14 days') AS avisos_14_dias,
  (SELECT count(*) FROM public.push_outbox
    WHERE status = 'pending') AS push_pendentes
FROM prefs p
GROUP BY p.do_not_disturb_enabled, p.quiet_hours_start, p.quiet_hours_end
ORDER BY pessoas DESC
-- nome: ensaio_do_lembrete
-- A funcao depende de dados (perfil confirmado, pergunta sem resposta)? Os elegiveis existem,
-- entao o runner abre BEGIN e sempre faz ROLLBACK (nada fica gravado mesmo se a funcao
-- enfileirar avisos), e uma excecao da funcao aparece com a mensagem do Postgres.
BEGIN;
SELECT public.send_engagement_reminders() AS retorno;
-- nome: porque_o_lembrete_nao_enfileira
-- O ensaio devolveu 0 mesmo com 6 elegiveis: a funcao roda, mas nenhuma linha passa pelos filtros.
-- Cada contagem abaixo e' a mesma condicao do send_engagement_reminders, separada, para apontar
-- qual delas zera. `preferencia_in_app` e' a condicao do IF que envolve o INSERT do aviso.
WITH elegiveis AS (
  SELECT c.id AS cycle_id, c.title AS cycle_title, a.user_id, count(*) AS pendentes
  FROM public.engagement_question_assignments a
  JOIN public.engagement_cycles c ON c.id = a.cycle_id
  JOIN public.profiles p ON p.id = a.user_id AND p.status = 'confirmed'
  WHERE a.answered_at IS NULL
    AND c.status = 'active'
    AND c.starts_at <= now()
    AND c.ends_at > now()
  GROUP BY c.id, c.title, a.user_id
)
SELECT (SELECT count(*) FROM elegiveis) AS elegiveis,
  (SELECT count(*) FROM public.profiles WHERE status = 'confirmed') AS perfis_confirmados,
  (SELECT count(*) FROM public.engagement_cycles WHERE status = 'active') AS ciclos_ativos,
  (SELECT count(*) FROM public.engagement_question_assignments WHERE answered_at IS NULL) AS pendentes_ativas,
  (SELECT count(*) FROM elegiveis e WHERE public.user_wants_in_app_notification(e.user_id, 'engagement_survey_reminder')) AS preferencia_in_app,
  (SELECT count(*) FROM public.notifications WHERE type = 'engagement_survey_reminder') AS avisos_existentes,
  (SELECT string_agg(user_id::text || '=' || user_wants_in_app_notification(user_id, 'engagement_survey_reminder')::text, ' ') FROM elegiveis) AS detalhe
-- nome: duplicata_do_lembrete
-- porque_o_lembrete_nao_enfileira mostrou avisos_existentes=6: o INSERT do aviso cai no ON CONFLICT
-- DO NOTHING. Aqui aparece qual constraint esta batendo, isto e, se o aviso ja foi entregue no
-- mesmo balde semanal ou se a linha ficou presa em outro status.
SELECT n.created_at, n.read, n.data->>'balde' AS balde, n.user_id,
  (n.data->>'balde') = date_trunc('week', now())::date::text AS mesmo_balde_desta_semana,
  (SELECT count(*) FROM public.push_outbox o
    WHERE o.user_id = n.user_id AND o.type = 'engagement_survey_reminder') AS pushes_da_pessoa
FROM public.notifications n
WHERE n.type = 'engagement_survey_reminder'
ORDER BY n.created_at DESC

-- nome: comparecimento_do_cron
-- O lembrete semanal (jobid 65) nunca teve linha em cron.job_run_details, enquanto outros jobs do
-- mesmo pg_cron rodam. Aqui cada job aparece com o agendamento registrado, quantas execucoes
-- ficaram na janela retida e a ultima. Job ativo com zero execucao = o agendador nao esta'
-- disparando aquele job, e nao o codigo dele.
SELECT j.jobid, j.jobname, j.schedule, j.active, j.username,
  (SELECT count(*) FROM cron.job_run_details d WHERE d.jobid = j.jobid) AS execucoes,
  (SELECT max(d.start_time) FROM cron.job_run_details d WHERE d.jobid = j.jobid) AS ultima,
  left(j.command, 70) AS comando
FROM cron.job j
ORDER BY execucoes ASC, j.jobid
-- nome: prova_do_vigia
-- Prova em producao que o vigia enxerga o que deveria: jobs ativos, o marco zero criado para quem
-- nunca rodou, e o que check_stale_cron_jobs(p_force => true) devolve. `p_force` ignora a espera
-- (um job morto ha semanas nao espere 8 dias para aparecer), mas nao cria job nem apaga nada.
SELECT (SELECT count(*) FROM cron.job WHERE active) AS jobs_ativos,
  (SELECT count(*) FROM public.cron_job_watch_baseline) AS marcos_zero,
  (SELECT count(*) FROM cron.job WHERE jobname = 'cron-jobs-parados') AS vigia_agendado,
  (SELECT schedule FROM cron.job WHERE jobname = 'cron-jobs-parados') AS vigia_schedule,
  (SELECT count(*) FROM public.check_stale_cron_jobs(true)) AS parados

-- nome: verificar_vigia
-- Mostra se a funcao instalada em producao e' a versao corrigida. Se tem_apelido = false, o banco
-- ainda tem o codigo antigo que estoura 42702 - prova de que a migration nao chegou.
SELECT p.proname,
       pg_get_function_identity_arguments(p.oid) AS argumentos,
       p.prosecdef AS security_definer,
       (pg_get_functiondef(p.oid) LIKE '%nome_job%') AS tem_apelido
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.proname = 'check_stale_cron_jobs';

-- nome: vigia_no_baseline
-- Quantas linhas o marco zero gravou e se sobrou job ativo sem execucao e sem marco zero.
SELECT (SELECT count(*) FROM public.cron_job_watch_baseline) AS no_baseline,
       (SELECT count(*) FROM cron.job WHERE active) AS jobs_ativos,
       (SELECT count(*) FROM cron.job j WHERE j.active
          AND NOT EXISTS (SELECT 1 FROM cron.job_run_details d WHERE d.jobid = j.jobid)
          AND NOT EXISTS (SELECT 1 FROM public.cron_job_watch_baseline w WHERE w.jobname = j.jobname)) AS ativos_sem_baseline;
-- nome: ensaio_do_vigia
-- Roda o vigia de verdade, forcado (ignora a espera), dentro de BEGIN/ROLLBACK: grava o marco zero e
-- devolve o que ele acusaria, sem deixar nada no banco. Um job morto ha semanas nao pode esperar 8 dias.
BEGIN;
SELECT * FROM public.check_stale_cron_jobs(true) AS vigia;
-- nome: corpo_instalado_do_vigia
-- Fonte exata da funcao que esta rodando agora no banco. Se o INSERT nao tiver "AS b" ou se nao houver
-- "nome_job", o corpo instalado nao e' o do repositorio (e o 42702 volta no proximo disparo).
SELECT position('nome_job' IN pg_get_functiondef(p.oid)) > 0 AS tem_nome_job,
       position('AS b (jobname)' IN pg_get_functiondef(p.oid)) > 0 AS insert_qualificado,
       length(pg_get_functiondef(p.oid)) AS bytes_fonte
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.proname = 'check_stale_cron_jobs';
-- nome: versoes_da_funcao_do_vigia
-- Uma linha por versao instalada. Duas linhas = overload: o Postgres escolhe pela assinatura e a
-- versao errada continua sendo chamada mesmo depois do CREATE OR REPLACE na outra.
SELECT p.oid::regprocedure AS assinatura,
       position('nome_job' IN pg_get_functiondef(p.oid)) > 0 AS tem_nome_job,
       position('AS b (jobname)' IN pg_get_functiondef(p.oid)) > 0 AS insert_qualificado,
       length(pg_get_functiondef(p.oid)) AS bytes_fonte
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.proname = 'check_stale_cron_jobs'
ORDER BY p.oid;
-- nome: colunas_do_cron_job
-- Colunas reais de cron.job e cron.job_run_details na versao instalada do pg_cron. Sem isso o vigia
-- chuta nomes (min_time nao existe) e so' descobre em producao.
SELECT c.relname AS relacao,
       string_agg(a.attname, ', ' ORDER BY a.attname) AS colunas
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
JOIN pg_attribute a ON a.attrelid = c.oid AND a.attnum > 0 AND NOT a.attisdropped
WHERE n.nspname = 'cron' AND c.relname IN ('job', 'job_run_details')
GROUP BY c.relname
ORDER BY c.relname;
-- nome: prova_do_rollback
-- A Management API executa so' a PRIMEIRA instrucao do lote: o BEGIN/ROLLBACK anterior nunca chegou
-- ao banco (run 46060242692 devolveu so' "antes", e o baseline continuou em 0). Aqui tudo cabe numa
-- instrucao so': a CTE dispara o vigia (que grava o marco zero) e a leitura do contador vem depois
-- do efeito, na mesma consulta. Sem transacao aberta, nada fica pendente.
WITH disparo AS MATERIALIZED (
  SELECT count(*) AS acusados FROM public.check_stale_cron_jobs(true)
)
SELECT (SELECT acusados FROM disparo) AS acusados,
       (SELECT count(*) FROM public.cron_job_watch_baseline) AS baseline_depois
-- nome: dono_do_vigia
-- SECURITY DEFINER roda como o dono da funcao. Se o dono nao for quem aplicou a migration (postgres),
-- o INSERT do marco zero pode ser barrado por RLS ou por falta de privilegio, e a funcao devolve
-- linhas sem gravar nada - foi o que aconteceu em producao (acusados=35 | baseline_depois=0).
SELECT p.prosecdef AS security_definer,
       pg_get_userbyid(p.proowner) AS dono_da_funcao,
       (SELECT rolbypassrls FROM pg_roles r WHERE r.rolname = pg_get_userbyid(p.proowner)::text) AS dono_ignora_rls,
       (SELECT bool_or(a.privilege_type = 'INS' || 'ERT') FROM aclexplode((SELECT c2.relacl FROM pg_class c2 WHERE c2.oid = 'public.cron_job_watch_baseline'::regclass)) a WHERE a.grantee = p.proowner OR a.grantee = 0) AS dono_tem_privilegio_na_tabela,
       (SELECT relrowsecurity FROM pg_class c WHERE c.oid = 'public.cron_job_watch_baseline'::regclass) AS tabela_tem_rls,
       (SELECT count(*) FROM public.cron_job_watch_baseline) AS linhas
FROM pg_proc p
WHERE p.proname = 'check_stale_cron_jobs' AND p.pronamespace = 'public'::regnamespace
-- nome: disparar_o_vigia
-- Executa o vigia de verdade (sem ROLLBACK) e mostra o que saiu. Serve para provar o caminho completo:
-- marco zero gravado, jobs parados acusados e aviso enfileirado para cada admin.
-- `MATERIALIZED` obriga o disparo antes das leituras; tudo numa instrucao so' porque a Management API
-- executa apenas a primeira.
WITH disparo AS MATERIALIZED (
  SELECT count(*) AS acusados FROM public.check_stale_cron_jobs(true)
)
SELECT (SELECT acusados FROM disparo) AS acusados,
       (SELECT count(*) FROM public.cron_job_watch_baseline) AS baseline,
       (SELECT count(*) FROM public.notifications
         WHERE type = 'cron_job_parado') AS avisos_do_vigia,
       (SELECT count(*) FROM cron.job WHERE active) AS jobs_ativos
-- nome: preferencia_do_vigia
-- O enqueue_push so' grava se user_wants_push_notification(user, 'cron_job_parado') for true. Se o tipo
-- nao estiver na lista de tipos do painel, a preferencia devolve false e o aviso do vigia morre calado.
SELECT public.user_wants_push_notification(ur.user_id, 'cron_job_parado') AS admin_aceita_cron_parado,
       count(*) AS admins
FROM public.user_roles ur
WHERE ur.role = 'admin'
GROUP BY 1
-- nome: avisos_do_vigia_no_outbox
-- enqueue_push grava em push_outbox, nao em notifications (o dispatcher e' que entrega). A consulta
-- disparar_o_vigia contava notifications e por isso lia 0 com tudo funcionando.
SELECT type, dedupe_key, title, created_at
FROM public.push_outbox
WHERE type = 'cron_job_parado'
ORDER BY created_at DESC
LIMIT 20
-- nome: entrega_do_push_do_vigia
-- O aviso existir no outbox nao quer dizer que chegou no aparelho. O dispatcher marca sent_at/failed_at/
-- attempts em push_outbox. Esta consulta mostra o ciclo completo de cada aviso do vigia.
SELECT o.dedupe_key,
       o.status,
       o.attempts AS tentativas,
       o.last_error AS ultimo_erro,
       o.processed_at AS processado,
       o.created_at AS criado,
       (SELECT count(*) FROM public.push_subscriptions s WHERE s.user_id = o.user_id) AS aparelhos
FROM public.push_outbox o
WHERE o.type = 'cron_job_parado'
ORDER BY o.created_at DESC
LIMIT 20

-- nome: rpcs_do_servidor
-- Catalogo das funcoes public que o cliente autenticado consegue executar. Serve para provar que
-- toda RPC chamada pelo front (grep por rpc") existe no banco vivo e que o EXECUTE foi concedido:
-- nome ausente aqui e chamada que estoura em producao com 404 do PostgREST; nome sem EXECUTE e
-- feature que so falha quando o usuario comum tenta usar.
SELECT (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'public' AND p.prokind = 'f') AS total_public,
  (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public' AND p.prokind = 'f'
     AND has_function_privilege('authenticated', p.oid, 'EXECUTE')) AS total_authenticated,
  (SELECT string_agg(p.proname, ' ' ORDER BY p.proname) FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public' AND p.prokind = 'f'
     AND has_function_privilege('authenticated', p.oid, 'EXECUTE')) AS nomes_authenticated;

-- nome: saude_do_zapp
-- O aviso ao colaborador so existe de ponta a ponta se as tres pecas estiverem de pe: o job do pg_cron
-- com execucao recente, a edge respondendo 2xx (net._http_response) e a linha em zapp_mensagens.
-- `sem_destino` > 0 com telefone vazio em profiles e' a causa mais comum de o colaborador nao receber.
SELECT
  (SELECT max(d.start_time) FROM cron.job_run_details d
    WHERE d.jobid = (SELECT jobid FROM cron.job WHERE jobname = 'zapp-mensagens-pendentes-5min')) AS ultima_execucao_do_job,
  (SELECT count(*) FROM cron.job_run_details d
    WHERE d.jobid = (SELECT jobid FROM cron.job WHERE jobname = 'zapp-mensagens-pendentes-5min')
      AND d.start_time > now() - interval '1 hour') AS execucoes_ultima_hora,
  (SELECT count(*) FROM public.zapp_mensagens) AS mensagens,
  (SELECT string_agg(status || '=' || total, ' ' ORDER BY status) FROM
    (SELECT status, count(*) AS total FROM public.zapp_mensagens GROUP BY status) s) AS por_status,
  (SELECT count(*) FROM public.profiles WHERE nullif(btrim(coalesce(phone, '')), '') IS NULL) AS perfis_sem_telefone,
  (SELECT count(*) FROM public.notifications n
    WHERE NOT EXISTS (SELECT 1 FROM public.zapp_mensagens m WHERE m.notificacao_id = n.id)) AS avisos_sem_mensagem,
  (SELECT count(*) FROM net._http_response
    WHERE created > now() - interval '1 hour'
      AND content::text ILIKE '%zapp_mensagens%') AS respostas_da_api_sem_prova,
  (SELECT string_agg(DISTINCT status_code::text, ' ') FROM net._http_response
    WHERE created > now() - interval '1 hour') AS codigos_http_ultima_hora;

-- nome: corridas_do_cron_zapp
-- `cron.job_run_details.return_message` guarda o id da requisicao criada por `net.http_post`;
-- casando esse id com `net._http_response.id` sabe-se, por execucao, qual foi o codigo HTTP que a
-- edge devolveu ao cron. E' o que separa "o job nao rodou" de "o job rodou e tomou 401".
SELECT d.start_time,
  d.status AS status_do_job,
  left(btrim(coalesce(d.return_message, '')), 40) AS retorno_do_job,
  r.status_code,
  r.timed_out,
  left(coalesce(r.error_msg, ''), 120) AS erro_da_requisicao
FROM cron.job_run_details d
LEFT JOIN net._http_response r
  ON r.id = CASE WHEN d.return_message ~ '^[0-9]+$' THEN d.return_message::bigint END
WHERE d.jobid = (SELECT jobid FROM cron.job WHERE jobname = 'zapp-mensagens-pendentes-5min')
ORDER BY d.start_time DESC
LIMIT 10;

-- nome: origem_dos_avisos
-- `notificarPendentes` so chega a gravar em `zapp_mensagens` quando acha o perfil do destinatario:
-- aviso cujo `notifications.user_id` nao existe em `profiles.user_id` e' pulado com `continue`, sem
-- log e sem linha no historico. Esta consulta separa "ausencia de perfil" de "sem telefone/e-mail".
SELECT
  (SELECT count(*) FROM public.notifications) AS avisos_total,
  (SELECT count(*) FROM public.notifications n JOIN public.profiles p ON p.id = n.user_id)
    AS avisos_com_perfil,
  (SELECT count(*) FROM public.profiles) AS perfis,
  (SELECT count(*) FROM public.profiles WHERE nullif(btrim(coalesce(email, '')), '') IS NULL)
    AS perfis_sem_email,
  (SELECT count(*) FROM public.profiles WHERE nullif(btrim(coalesce(phone, '')), '') IS NOT NULL)
    AS perfis_com_telefone,
  (SELECT string_agg(CASE WHEN p.id IS NULL THEN 'sem_perfil' ELSE 'com_perfil' END, ' ' ORDER BY n.created_at DESC)
     FROM (SELECT id, user_id, created_at FROM public.notifications ORDER BY created_at DESC LIMIT 20) n
     LEFT JOIN public.profiles p ON p.id = n.user_id) AS ultimos_vinte,
  -- `profiles.id` E' o id do auth.users; coluna `user_id` nao existe nesta tabela. Qualquer
  -- `select ... user_id` em `profiles` volta 400 do PostgREST, o que vira "colaborador
  -- inexistente" em silencio. A lista abaixo e' a fonte da verdade das colunas.
  (SELECT string_agg(column_name, ' ' ORDER BY ordinal_position)
     FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'profiles') AS colunas_de_profiles;

-- nome: respostas_http_recentes
-- `net._http_response` guarda o corpo devolvido por cada chamada de `net.http_post`. Agrupar por
-- codigo na ultima hora mostra a diferenca entre "o job rodou" e "o job foi recusado": 401 aqui e'
-- o job batendo na edge com um segredo que a funcao nao aceita (ou sem o header).
SELECT status_code,
  count(*) AS total,
  min(created) AS primeira,
  max(created) AS ultima,
  left(coalesce(max(content::text), ''), 160) AS exemplo_de_corpo
FROM net._http_response
WHERE created > now() - interval '1 hour'
GROUP BY status_code
ORDER BY status_code;

-- nome: mensagens_do_zapp_por_erro
-- `status='zapp_indisponivel'` tem duas causas possiveis e o painel so mostra o texto do erro:
-- (a) a edge nao esta com `EXTERNAL_SEND_SECRET`/`ZAPP_ENVIO_URL` (erro comeca por "EXTERNAL_SEND_SECRET");
-- (b) a edge tem a credencial e o Zapp recusou (erro comeca por "HTTP <codigo>"). Agrupar por texto do
-- erro separa as duas, e a faixa de horario prova se o problema e' de agora ou anterior ao deploy.
SELECT status,
  count(*) AS total,
  min(created_at) AS primeira,
  max(updated_at) AS ultima,
  left(coalesce(erro, '(sem erro)'), 160) AS erro,
  count(DISTINCT destino) AS destinos
FROM public.zapp_mensagens
GROUP BY status, left(coalesce(erro, '(sem erro)'), 160)
ORDER BY total DESC

-- nome: jobs_do_zapp
-- `execucoes_ultima_hora` no dobro do esperado (12 com passo de 5 min) sugere dois jobs apontando para a
-- mesma edge: um duplicado faria o colaborador receber o mesmo aviso duas vezes se a idempotencia falhasse.
SELECT j.jobid, j.jobname, j.schedule, j.active,
  left(regexp_replace(j.command, '\s+', ' ', 'g'), 120) AS comando,
  (SELECT count(*) FROM cron.job_run_details d
     WHERE d.jobid = j.jobid AND d.start_time > now() - interval '1 hour') AS execucoes_ultima_hora
FROM cron.job j
WHERE j.jobname ILIKE '%zapp%' OR j.command ILIKE '%zapp-mensagens%'
ORDER BY j.jobid;

-- nome: alcance_dos_colaboradores
-- Diz, por perfil, se o aviso sai pelo WhatsApp ou morre no Zapp: telefone preenchido,
-- e-mail que a porta `external-send-message` consegue entregar (exige `phone_e164`/`wa_jid`
-- em `external_collaborators` do Zapp) e quantas mensagens ficaram presas no status.
-- `canal=bloqueado` com `telefone=` nulo e' a causa medida do `HTTP 400` da porta.
SELECT coalesce(p.full_name, p.nome, p.id::text) AS colaborador,
  nullif(btrim(coalesce(p.phone, '')), '') AS telefone,
  u.email,
  (SELECT count(*) FROM public.zapp_mensagens m WHERE m.destino = u.email OR m.destino = nullif(btrim(coalesce(p.phone, '')), '')) AS mensagens_no_destino,
  (SELECT string_agg(DISTINCT m.status, ',') FROM public.zapp_mensagens m WHERE m.destino = u.email) AS status_do_email
FROM public.profiles p
LEFT JOIN auth.users u ON u.id = p.id
ORDER BY 1;

-- nome: dois_fatores_ativos
-- Quantas contas de admin e gestor tem 2FA ligado (so contagem: o log do workflow e publico).
SELECT
  (SELECT count(*) FROM public.user_two_factor WHERE is_enabled) AS contas_com_2fa,
  (SELECT count(*) FROM public.user_two_factor f JOIN public.user_roles r ON r.user_id = f.user_id
    WHERE f.is_enabled AND r.role::text IN ('admin','manager')) AS admins_e_gestores_com_2fa,
  (SELECT count(*) FROM public.user_roles WHERE role::text = 'admin') AS admins

-- nome: conferir_porta_indicadores_360
-- Depois do apply da E338: a RPC existe, a tabela da chave existe e
-- quantas chaves foram criadas/acessadas (so contagem e data, nunca o hash nem
-- a chave: a prova pode ser lida em log de workflow publico).
SELECT
  (SELECT count(*) FROM pg_proc pr JOIN pg_namespace n ON n.oid = pr.pronamespace
    WHERE n.nspname = 'public' AND pr.proname = 'indicadores_360_gifts') AS rpc_da_porta,
  (SELECT count(*) FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'indicadores_360_chaves') AS tabela_da_chave,
  (SELECT count(*) FROM public.indicadores_360_chaves
    WHERE revogada_em IS NULL AND ativo AND (expira_em IS NULL OR expira_em > now())) AS chaves_ativas,
  (SELECT max(ultimo_acesso_em) FROM public.indicadores_360_chaves) AS ultimo_acesso_em
