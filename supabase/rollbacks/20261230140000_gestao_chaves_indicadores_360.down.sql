-- RASCUNHO gerado por conferir-entrega.py a partir da estrutura real. Leia, complete o que estiver em FALTA e rode a conferencia de novo.
\set ON_ERROR_STOP on
BEGIN;
CREATE OR REPLACE FUNCTION public.aplicar_trilha_exclusao()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  c_tecnicas CONSTANT text[] := ARRAY['webhook_idempotency','registros_excluidos'];
  c_segredos CONSTANT text[] := ARRAY['webauthn_challenges','webauthn_credentials','password_reset_requests','two_factor_sessions',
    'user_two_factor','push_subscriptions','external_api_keys','webhook_subscriptions'];
  c_listas CONSTANT text[] := ARRAY['memory_pairs','quest_steps','quiz_options','ai_coach_messages'];
  t record; v_n integer := 0;
BEGIN
  FOR t IN
    SELECT c.oid, c.relname FROM pg_class c
     WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r','p') AND NOT c.relispartition
       AND c.relname <> ALL (c_tecnicas)
       AND NOT EXISTS (SELECT 1 FROM pg_trigger g WHERE g.tgrelid = c.oid AND g.tgname = 'zz_exclusao_logica')
     ORDER BY c.relname
  LOOP
    EXECUTE format('CREATE TRIGGER zz_exclusao_logica BEFORE DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.arquivar_registro_excluido(%s)',
      t.relname, CASE WHEN t.relname = ANY (c_segredos) THEN quote_literal('sem_conteudo') ELSE '' END);
    EXECUTE format('CREATE TRIGGER zz_exclusao_logica_inicio BEFORE DELETE ON public.%I FOR EACH STATEMENT EXECUTE FUNCTION public.barrar_exclusao_em_massa(%s)',
      t.relname, CASE WHEN t.relname = ANY (c_listas) THEN quote_literal('lista_tecnica') ELSE '' END);
    EXECUTE format('CREATE TRIGGER zz_exclusao_logica_uma_por_vez BEFORE DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.barrar_exclusao_em_massa(%s)',
      t.relname, CASE WHEN t.relname = ANY (c_listas) THEN quote_literal('lista_tecnica') ELSE '' END);
    EXECUTE format('CREATE TRIGGER zz_exclusao_logica_sem_esvaziar BEFORE TRUNCATE ON public.%I FOR EACH STATEMENT EXECUTE FUNCTION public.barrar_truncate()', t.relname);
    v_n := v_n + 1;
  END LOOP;
  RETURN v_n;
END $function$;
CREATE OR REPLACE FUNCTION public.indicadores_360_gifts(p_chave text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  -- Data de estreia (Q55): antes dela o dado não é real e não entra na conta.
  -- Task_Gifts_V2 nasce com engajamento a partir de 2027-01-05, junto das
  -- demais fontes do Promo 360.
  c_estreia    constant date := DATE '2027-01-05';
  v_empresa    text;
  v_nome       text;
  v_itens      jsonb := '[]'::jsonb;
  v_fuso       constant text := 'America/Sao_Paulo';
  v_agora      constant date := (now() AT TIME ZONE 'America/Sao_Paulo')::date;
  v_inicio_mes constant date := date_trunc('month', (now() AT TIME ZONE 'America/Sao_Paulo'))::date;
  v_fim_mes    constant date := (date_trunc('month', (now() AT TIME ZONE 'America/Sao_Paulo')) + interval '1 month - 1 day')::date;
  v_rec        record;
BEGIN
  -- ---- 1. autenticação da chave ----
  SELECT c.nome, c.empresa_id INTO v_nome, v_empresa
    FROM public.indicadores_360_chaves c
   WHERE c.chave_hash = encode(extensions.digest(p_chave, 'sha256'), 'hex')
     AND c.ativo
     AND (c.expira_em IS NULL OR c.expira_em > now())
   LIMIT 1;

  IF v_nome IS NULL THEN
    RAISE EXCEPTION 'chave invalida para indicadores-360' USING ERRCODE = '42501';
  END IF;

  -- ---- 2. P10.F5.I01 tarefas concluídas no mês, por pessoa ----
  -- Só conta tarefa que a pessoa concluiu (quest_assignments.completed_at).
  FOR v_rec IN
    SELECT qa.user_id, count(*) AS qtd
      FROM public.quest_assignments qa
     WHERE qa.completed_at IS NOT NULL
       AND (qa.completed_at AT TIME ZONE v_fuso)::date BETWEEN GREATEST(v_inicio_mes, c_estreia) AND v_fim_mes
     GROUP BY 1
  LOOP
    v_itens := v_itens || jsonb_build_object(
      'codigo', 'P10.F5.I01',
      'recorte', jsonb_build_object('empresa', v_empresa, 'setor', NULL, 'pessoa', v_rec.user_id, 'cliente', NULL, 'ramo', NULL, 'produto', NULL),
      'periodo', jsonb_build_object('tipo', 'mes', 'inicio', GREATEST(v_inicio_mes, c_estreia), 'fim', v_fim_mes),
      'valor', v_rec.qtd,
      'unidade', 'tarefas',
      'n_amostra', v_rec.qtd,
      'referencia_abrir', '/quests'
    );
  END LOOP;

  -- ---- 3. P10.F5.I03 tarefas abertas e atrasadas hoje, por pessoa ----
  -- Aberta = começou e não concluiu. Atrasada = passou do prazo da missão.
  FOR v_rec IN
    SELECT qa.user_id,
           count(*) AS abertas,
           count(*) FILTER (WHERE co.deadline_days IS NOT NULL
                              AND (qa.started_at AT TIME ZONE v_fuso)::date + co.deadline_days < v_agora) AS atrasadas
      FROM public.quest_assignments qa
      JOIN public.custom_quests co ON co.id = qa.quest_id
     WHERE qa.completed_at IS NULL
       AND qa.started_at IS NOT NULL
       AND (qa.started_at AT TIME ZONE v_fuso)::date >= c_estreia
     GROUP BY 1
  LOOP
    v_itens := v_itens || jsonb_build_object(
      'codigo', 'P10.F5.I03',
      'recorte', jsonb_build_object('empresa', v_empresa, 'setor', NULL, 'pessoa', v_rec.user_id, 'cliente', NULL, 'ramo', NULL, 'produto', NULL),
      'periodo', jsonb_build_object('tipo', 'agora', 'inicio', c_estreia, 'fim', v_agora),
      'valor', v_rec.abertas,
      'unidade', 'tarefas',
      'n_amostra', v_rec.abertas,
      'referencia_abrir', '/quests?filtro=abertas'
    );
    IF v_rec.atrasadas > 0 THEN
      v_itens := v_itens || jsonb_build_object(
        'codigo', 'P10.F5.I03',
        'recorte', jsonb_build_object('empresa', v_empresa, 'setor', NULL, 'pessoa', v_rec.user_id, 'cliente', NULL, 'ramo', NULL, 'produto', NULL),
        'periodo', jsonb_build_object('tipo', 'agora', 'inicio', c_estreia, 'fim', v_agora),
        'valor', v_rec.atrasadas,
        'unidade', 'tarefas',
        'n_amostra', v_rec.atrasadas,
        'referencia_abrir', '/quests?filtro=atrasadas'
      );
    END IF;
  END LOOP;

  -- ---- 4. P10.F5.I04 mediana de dias entre início e conclusão, por missão ----
  FOR v_rec IN
    SELECT qa.quest_id,
           round(percentile_cont(0.5) WITHIN GROUP (ORDER BY
             EXTRACT(EPOCH FROM (qa.completed_at - qa.started_at)) / 86400.0)::numeric, 1) AS dias,
           count(*) AS qtd
      FROM public.quest_assignments qa
     WHERE qa.completed_at IS NOT NULL
       AND qa.started_at IS NOT NULL
       AND (qa.completed_at AT TIME ZONE v_fuso)::date >= c_estreia
     GROUP BY 1
    HAVING count(*) > 0
  LOOP
    v_itens := v_itens || jsonb_build_object(
      'codigo', 'P10.F5.I04',
      'recorte', jsonb_build_object('empresa', v_empresa, 'setor', v_rec.quest_id::text, 'pessoa', NULL, 'cliente', NULL, 'ramo', NULL, 'produto', NULL),
      'periodo', jsonb_build_object('tipo', 'agora', 'inicio', c_estreia, 'fim', v_agora),
      'valor', v_rec.dias,
      'unidade', 'dias',
      'n_amostra', v_rec.qtd,
      'referencia_abrir', '/quests'
    );
  END LOOP;

  -- ---- 5. engajamento do mês: reconhecimentos e certificados ----
  FOR v_rec IN
    SELECT count(*) AS qtd, count(DISTINCT k.to_user_id) AS pessoas
      FROM public.kudos k
     WHERE (k.created_at AT TIME ZONE v_fuso)::date BETWEEN GREATEST(v_inicio_mes, c_estreia) AND v_fim_mes
  LOOP
    IF v_rec.qtd > 0 THEN
      v_itens := v_itens || jsonb_build_object(
        'codigo', 'P10.F5.I01',
        'recorte', jsonb_build_object('empresa', v_empresa, 'setor', 'reconhecimentos', 'pessoa', NULL, 'cliente', NULL, 'ramo', NULL, 'produto', NULL),
        'periodo', jsonb_build_object('tipo', 'mes', 'inicio', GREATEST(v_inicio_mes, c_estreia), 'fim', v_fim_mes),
        'valor', v_rec.qtd,
        'unidade', 'elogios',
        'n_amostra', v_rec.pessoas,
        'referencia_abrir', '/kudos'
      );
    END IF;
  END LOOP;

  FOR v_rec IN
    SELECT count(*) AS qtd, count(DISTINCT uc.user_id) AS pessoas
      FROM public.user_certifications uc
     WHERE uc.issued_at IS NOT NULL
       AND (uc.issued_at AT TIME ZONE v_fuso)::date BETWEEN GREATEST(v_inicio_mes, c_estreia) AND v_fim_mes
  LOOP
    IF v_rec.qtd > 0 THEN
      v_itens := v_itens || jsonb_build_object(
        'codigo', 'P10.F5.I01',
        'recorte', jsonb_build_object('empresa', v_empresa, 'setor', 'certificacoes', 'pessoa', NULL, 'cliente', NULL, 'ramo', NULL, 'produto', NULL),
        'periodo', jsonb_build_object('tipo', 'mes', 'inicio', GREATEST(v_inicio_mes, c_estreia), 'fim', v_fim_mes),
        'valor', v_rec.qtd,
        'unidade', 'certificados',
        'n_amostra', v_rec.pessoas,
        'referencia_abrir', '/trilhas'
      );
    END IF;
  END LOOP;

  -- ---- 6. trilhas concluídas no mês ----
  FOR v_rec IN
    SELECT count(*) AS qtd, count(DISTINCT te.user_id) AS pessoas
      FROM public.trail_enrollments te
     WHERE te.completed_at IS NOT NULL
       AND (te.completed_at AT TIME ZONE v_fuso)::date BETWEEN GREATEST(v_inicio_mes, c_estreia) AND v_fim_mes
  LOOP
    IF v_rec.qtd > 0 THEN
      v_itens := v_itens || jsonb_build_object(
        'codigo', 'P10.F5.I01',
        'recorte', jsonb_build_object('empresa', v_empresa, 'setor', 'trilhas', 'pessoa', NULL, 'cliente', NULL, 'ramo', NULL, 'produto', NULL),
        'periodo', jsonb_build_object('tipo', 'mes', 'inicio', GREATEST(v_inicio_mes, c_estreia), 'fim', v_fim_mes),
        'valor', v_rec.qtd,
        'unidade', 'trilhas',
        'n_amostra', v_rec.pessoas,
        'referencia_abrir', '/trilhas'
      );
    END IF;
  END LOOP;

  RETURN jsonb_build_object(
    'contrato_versao', '1',
    'fonte', 'gifts',
    'gerado_em', to_char(now(), 'YYYY-MM-DD"T"HH24:MI:SSOF'),
    'sinal_de_vida', to_char(now(), 'YYYY-MM-DD"T"HH24:MI:SSOF'),
    'data_de_estreia', to_char(c_estreia, 'YYYY-MM-DD'),
    'itens', v_itens
  );
END;
$function$;
DROP TRIGGER IF EXISTS "zz_exclusao_logica" ON indicadores_360_chaves;
CREATE TRIGGER zz_exclusao_logica BEFORE DELETE ON public.indicadores_360_chaves FOR EACH ROW EXECUTE FUNCTION arquivar_registro_excluido();
DROP FUNCTION IF EXISTS indicadores_360_definir_chave_ativa(uuid,boolean);
DROP FUNCTION IF EXISTS indicadores_360_listar_chaves();
DROP FUNCTION IF EXISTS indicadores_360_registrar_uso(text);
DROP FUNCTION IF EXISTS indicadores_360_revogar_chave(uuid);
DO $g$ BEGIN IF EXISTS (SELECT 1 FROM indicadores_360_chaves WHERE "revogada_em" IS NOT NULL) THEN RAISE EXCEPTION 'desfazer recusado: indicadores_360_chaves.revogada_em tem dado'; END IF; ALTER TABLE indicadores_360_chaves DROP COLUMN IF EXISTS "revogada_em"; END $g$;
DO $g$ BEGIN IF EXISTS (SELECT 1 FROM indicadores_360_chaves WHERE "ultimo_acesso_em" IS NOT NULL) THEN RAISE EXCEPTION 'desfazer recusado: indicadores_360_chaves.ultimo_acesso_em tem dado'; END IF; ALTER TABLE indicadores_360_chaves DROP COLUMN IF EXISTS "ultimo_acesso_em"; END $g$;
COMMIT;
