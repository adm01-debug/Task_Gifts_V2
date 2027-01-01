-- E338: gestao da chave que o Promo 360 usa para ler a porta de numeros.
--
-- A migration da porta criava a tabela e a funcao de cadastro, mas nao havia
-- como o administrador ver, desligar nem revogar o que ja foi cadastrado; e a
-- tabela entrou na trilha de exclusao como registro comum, o que guardaria o
-- hash da chave numa copia legivel. Aqui os dois pontos fecham:
--   * listar / ligar / desligar / revogar, para administrador;
--   * trilha de exclusao de `indicadores_360_chaves` sem conteudo, como nas
--     demais credenciais (external_api_keys, webhook_subscriptions).

-- ---- trilha de exclusao: credencial nao guarda valor na copia -------------
-- A tabela nasceu na migration da porta e recebeu os gatilhos da trilha como
-- registro comum — a copia guardaria o chave_hash. Aqui os quatro gatilhos sao
-- refeitos com `sem_conteudo` (como external_api_keys). Cada um so nasce se
-- ainda nao existir, entao rodar de novo nao quebra.
DO $d$
DECLARE
  t record;
BEGIN
  SELECT c.oid, c.relname INTO t
    FROM pg_class c
   WHERE c.relnamespace = 'public'::regnamespace
     AND c.relname = 'indicadores_360_chaves';
  IF t.oid IS NULL THEN
    RAISE EXCEPTION 'indicadores_360_chaves nao existe: rode a migration da porta 360 antes';
  END IF;

  -- copia sem conteudo (o gatilho antigo era chamado sem o argumento)
  IF EXISTS (SELECT 1 FROM pg_trigger g WHERE g.tgrelid = t.oid AND g.tgname = 'zz_exclusao_logica') THEN
    EXECUTE format('DROP TRIGGER zz_exclusao_logica ON public.%I', t.relname);
  END IF;
  EXECUTE format('CREATE TRIGGER zz_exclusao_logica BEFORE DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.arquivar_registro_excluido(%L)',
    t.relname, 'sem_conteudo');

  -- um registro por vez
  IF EXISTS (SELECT 1 FROM pg_trigger g WHERE g.tgrelid = t.oid AND g.tgname = 'zz_exclusao_logica_uma_por_vez') THEN
    EXECUTE format('DROP TRIGGER zz_exclusao_logica_uma_por_vez ON public.%I', t.relname);
  END IF;
  EXECUTE format('CREATE TRIGGER zz_exclusao_logica_uma_por_vez BEFORE DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.barrar_exclusao_em_massa()', t.relname);

  IF EXISTS (SELECT 1 FROM pg_trigger g WHERE g.tgrelid = t.oid AND g.tgname = 'zz_exclusao_logica_inicio') THEN
    EXECUTE format('DROP TRIGGER zz_exclusao_logica_inicio ON public.%I', t.relname);
  END IF;
  EXECUTE format('CREATE TRIGGER zz_exclusao_logica_inicio BEFORE DELETE ON public.%I FOR EACH STATEMENT EXECUTE FUNCTION public.barrar_exclusao_em_massa()', t.relname);

  IF EXISTS (SELECT 1 FROM pg_trigger g WHERE g.tgrelid = t.oid AND g.tgname = 'zz_exclusao_logica_sem_esvaziar') THEN
    EXECUTE format('DROP TRIGGER zz_exclusao_logica_sem_esvaziar ON public.%I', t.relname);
  END IF;
  EXECUTE format('CREATE TRIGGER zz_exclusao_logica_sem_esvaziar BEFORE TRUNCATE ON public.%I FOR EACH STATEMENT EXECUTE FUNCTION public.barrar_truncate()', t.relname);
END $d$;

CREATE OR REPLACE FUNCTION public.aplicar_trilha_exclusao()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog', 'public' AS $f$
DECLARE
  c_tecnicas CONSTANT text[] := ARRAY['webhook_idempotency','registros_excluidos'];
  c_segredos CONSTANT text[] := ARRAY['indicadores_360_chaves','webauthn_challenges','webauthn_credentials','password_reset_requests','two_factor_sessions',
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
END $f$;
REVOKE ALL ON FUNCTION public.aplicar_trilha_exclusao() FROM PUBLIC, anon, authenticated;

-- ---- coluna de revogacao ---------------------------------------------------
-- Revogar nao apaga: a linha guarda o hash e a trilha de exclusao nao copia
-- valor de credencial. `revogada_em` marca a decisao do administrador.
ALTER TABLE public.indicadores_360_chaves
  ADD COLUMN IF NOT EXISTS revogada_em timestamptz;

-- `ultimo_acesso_em` alimenta a coluna "ultimo acesso" da tela: e como o
-- administrador sabe se o Promo 360 esta mesmo lendo. Entra antes de
-- `indicadores_360_listar_chaves`, que devolve a coluna: criada depois, a
-- funcao nao aplicava (ERROR: column "ultimo_acesso_em" does not exist).
ALTER TABLE public.indicadores_360_chaves
  ADD COLUMN IF NOT EXISTS ultimo_acesso_em timestamptz;

-- ---- leitura e manutencao da chave, so para administrador -----------------
-- Devolve o cadastro SEM o hash: nem o administrador precisa ver o segredo.
CREATE OR REPLACE FUNCTION public.indicadores_360_listar_chaves()
RETURNS TABLE (id uuid, nome text, empresa_id text, ativo boolean, expira_em timestamptz,
               criado_em timestamptz, ultimo_acesso_em timestamptz, revogada_em timestamptz)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $f$
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'somente admin lista chaves da porta 360' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
    SELECT c.id, c.nome, c.empresa_id, c.ativo, c.expira_em, c.criado_em, c.ultimo_acesso_em, c.revogada_em
      FROM public.indicadores_360_chaves c
     ORDER BY c.criado_em DESC;
END $f$;
REVOKE ALL ON FUNCTION public.indicadores_360_listar_chaves() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.indicadores_360_listar_chaves() TO authenticated;

-- Desligar sem apagar: o consumidor para de entrar na hora, o cadastro fica
-- para ser religado quando a integracao voltar.
CREATE OR REPLACE FUNCTION public.indicadores_360_definir_chave_ativa(p_id uuid, p_ativo boolean)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $f$
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'somente admin altera chave da porta 360' USING ERRCODE = '42501';
  END IF;
  IF p_ativo AND EXISTS (SELECT 1 FROM public.indicadores_360_chaves c WHERE c.id = p_id AND c.revogada_em IS NOT NULL) THEN
    RAISE EXCEPTION 'chave revogada nao volta a funcionar; gere uma chave nova' USING ERRCODE = '55000';
  END IF;
  UPDATE public.indicadores_360_chaves SET ativo = p_ativo WHERE id = p_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'chave da porta 360 nao encontrada' USING ERRCODE = 'P0002';
  END IF;
END $f$;
REVOKE ALL ON FUNCTION public.indicadores_360_definir_chave_ativa(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.indicadores_360_definir_chave_ativa(uuid, boolean) TO authenticated;

-- Revogar de vez = desligar. O cadastro NAO e' apagado: a tabela e' a unica
-- com o hash da chave e a trilha de exclusao guarda o fato, nao o valor. Quem
-- tenta apagar por outro caminho e' barrado pelo gatilho da trilha.
CREATE OR REPLACE FUNCTION public.indicadores_360_revogar_chave(p_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $f$
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'somente admin revoga chave da porta 360' USING ERRCODE = '42501';
  END IF;
  IF EXISTS (SELECT 1 FROM public.indicadores_360_chaves c WHERE c.id = p_id AND c.revogada_em IS NOT NULL) THEN
    RETURN;
  END IF;
  UPDATE public.indicadores_360_chaves
     SET ativo = false, revogada_em = now()
   WHERE id = p_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'chave da porta 360 nao encontrada' USING ERRCODE = 'P0002';
  END IF;
END $f$;
REVOKE ALL ON FUNCTION public.indicadores_360_revogar_chave(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.indicadores_360_revogar_chave(uuid) TO authenticated;

-- ---- a porta passa a marcar o uso ----------------------------------------

COMMENT ON COLUMN public.indicadores_360_chaves.ultimo_acesso_em IS
  'Ultima chamada aceita da porta indicadores-360 com esta chave (E338).';

COMMENT ON COLUMN public.indicadores_360_chaves.chave_hash IS
  'sha256 do segredo. O valor em claro nunca entra no banco deste sistema.';

-- ---- a porta marca o uso ------------------------------------------------
-- `ultimo_acesso_em` alimenta a coluna "ultimo acesso" da tela: e como o
-- administrador sabe se o Promo 360 esta mesmo lendo. A conta continua sendo
-- a da migration da porta; aqui so entra a marca, com o mesmo criterio de
-- aceite (chave ativa e nao expirada).
CREATE OR REPLACE FUNCTION public.indicadores_360_registrar_uso(p_chave text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $f$
BEGIN
  UPDATE public.indicadores_360_chaves SET ultimo_acesso_em = now()
   WHERE chave_hash = encode(extensions.digest(p_chave, 'sha256'), 'hex')
     AND ativo
     AND revogada_em IS NULL
     AND (expira_em IS NULL OR expira_em > now());
  RETURN FOUND;
END $f$;
REVOKE ALL ON FUNCTION public.indicadores_360_registrar_uso(text) FROM PUBLIC, anon, authenticated;

-- ---- a porta passa a marcar o acesso --------------------------------------
-- Mesma funcao que a migration da porta criou, com uma linha a mais: depois de
-- aceitar a chave, grava `ultimo_acesso_em`. Por gravar, a funcao deixa de ser
-- STABLE (nao pode mais ser chamada em consulta somente leitura). A conta e o
-- contrato de resposta nao mudam.
CREATE OR REPLACE FUNCTION public.indicadores_360_gifts(p_chave text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $f$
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

  -- ---- 1b. a chave e' valida: marca o uso (E338) ----
  -- A tela de chaves mostra "ultimo acesso"; sem esta linha o administrador
  -- nao teria como provar que o Promo 360 le. A marca nao bloqueia a leitura.
  PERFORM public.indicadores_360_registrar_uso(p_chave);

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
$f$;

REVOKE ALL ON FUNCTION public.indicadores_360_gifts(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.indicadores_360_gifts(text) TO anon, authenticated;
