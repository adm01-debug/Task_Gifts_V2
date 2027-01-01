-- Porta `indicadores-360` do Task_Gifts_V2 (E338, decisão do dono Q70, 23/12/2026).
--
-- O Promo 360 lê os sistemas donos por esta porta, em intervalo fixo, e não
-- recalcula conta de outro sistema. O contrato é o modelo em
-- docs/contratos/indicadores-360/_modelo.md (Promo_360_V1) e a ficha desta
-- fonte em docs/contratos/indicadores-360/gifts.md.
--
-- Regras que a função respeita:
--   * devolve indicador JÁ CALCULADO. Nada de linha crua.
--   * sem dado -> o item NÃO vai na resposta. Nunca zero no lugar de "sem dado".
--   * só vale o que aconteceu a partir da data de estreia (Q51, Q55).
--   * sem dado pessoal além da chave do colaborador (profiles.id).
--
-- Chave: uma por consumidor, em `indicadores_360_chaves`. Guarda só o hash
-- sha256. Sem registro ativo, a função recusa (42501 -> 401 no gateway).

CREATE TABLE IF NOT EXISTS public.indicadores_360_chaves (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome       text NOT NULL,
  empresa_id text,
  chave_hash text NOT NULL UNIQUE,
  ativo      boolean NOT NULL DEFAULT true,
  expira_em  timestamptz,
  criado_em  timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.indicadores_360_chaves IS
  'Chaves de leitura da porta indicadores-360 (Q70). Uma por consumidor; guarda só o hash sha256.';

ALTER TABLE public.indicadores_360_chaves ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.indicadores_360_chaves FROM PUBLIC, anon, authenticated;

-- Ninguém lê a tabela por PostgREST: a função SECURITY DEFINER é a única porta.

CREATE OR REPLACE FUNCTION public.indicadores_360_gifts(p_chave text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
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

-- ---- cadastro da chave do Promo 360 --------------------------------------
-- O valor em claro fica no Vault do Promo 360. Aqui entra só o hash.
-- Sem chave cadastrada, a porta recusa qualquer chamada (bom por padrão).
CREATE OR REPLACE FUNCTION public.indicadores_360_cadastrar_chave(
  p_nome text, p_chave text, p_empresa_id text DEFAULT NULL, p_expira_em timestamptz DEFAULT NULL)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $f$
DECLARE v_id uuid;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'somente admin cadastra chave da porta 360' USING ERRCODE = '42501';
  END IF;
  IF p_nome IS NULL OR length(trim(p_nome)) = 0 THEN
    RAISE EXCEPTION 'nome da chave obrigatorio' USING ERRCODE = '22023';
  END IF;
  IF p_chave IS NULL OR length(p_chave) < 32 THEN
    RAISE EXCEPTION 'chave precisa de pelo menos 32 caracteres' USING ERRCODE = '22023';
  END IF;
  INSERT INTO public.indicadores_360_chaves (nome, empresa_id, chave_hash, expira_em)
  VALUES (p_nome, p_empresa_id, encode(extensions.digest(p_chave, 'sha256'), 'hex'), p_expira_em)
  ON CONFLICT (chave_hash) DO UPDATE SET nome = EXCLUDED.nome, ativo = true, expira_em = EXCLUDED.expira_em
  RETURNING id INTO v_id;
  RETURN v_id;
END $f$;
REVOKE ALL ON FUNCTION public.indicadores_360_cadastrar_chave(text, text, text, timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.indicadores_360_cadastrar_chave(text, text, text, timestamptz) TO authenticated;

-- A migration que cria tabela termina ligando a trilha de exclusão.
SELECT public.aplicar_trilha_exclusao();