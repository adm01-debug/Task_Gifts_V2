-- E338: o coletor do Promo 360 recusava a leitura inteira da porta indicadores-360.
--
--   * gerado_em/sinal_de_vida saiam como +00: agora com fuso de Sao Paulo (-03:00);
--   * referencia_abrir vinha sem https:// e para telas que nao existem;
--   * recorte.pessoa levava o id interno: o contrato pede a chave do DP
--     (colaborador_vinculo). Sem vinculo, a tarefa conta so no total;
--   * atrasadas tinham a mesma chave das abertas e eram descartadas.
--
-- So troca a funcao; nenhuma tabela, dado ou permissao muda.

CREATE OR REPLACE FUNCTION public.indicadores_360_gifts(p_chave text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
 SET timezone TO 'America/Sao_Paulo'
AS $function$
DECLARE
  -- Data de estreia (Q55): antes dela o dado não é real e não entra na conta.
  -- Task_Gifts_V2 nasce com engajamento a partir de 2027-01-05, junto das
  -- demais fontes do Promo 360.
  c_estreia    constant date := DATE '2027-01-05';
  v_empresa    text;
  v_nome       text;
  c_sistema    constant text := 'https://task-gifts-v2.vercel.app';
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
    SELECT v.dp_colaborador_id AS pessoa, count(*) AS qtd
      FROM public.quest_assignments qa
      LEFT JOIN LATERAL (SELECT cv.dp_colaborador_id FROM public.colaborador_vinculo cv
                          WHERE cv.user_id = qa.user_id
                          ORDER BY cv.vinculado_em DESC, cv.dp_colaborador_id LIMIT 1) v ON true
     WHERE qa.completed_at IS NOT NULL
       AND (qa.completed_at AT TIME ZONE v_fuso)::date BETWEEN GREATEST(v_inicio_mes, c_estreia) AND v_fim_mes
     GROUP BY GROUPING SETS ((v.dp_colaborador_id), ())
    HAVING count(*) > 0 AND (GROUPING(v.dp_colaborador_id) = 1 OR v.dp_colaborador_id IS NOT NULL)
  LOOP
    v_itens := v_itens || jsonb_build_object(
      'codigo', 'P10.F5.I01',
      'recorte', jsonb_build_object('empresa', v_empresa, 'setor', NULL, 'pessoa', v_rec.pessoa, 'cliente', NULL, 'ramo', NULL, 'produto', NULL),
      'periodo', jsonb_build_object('tipo', 'mes', 'inicio', GREATEST(v_inicio_mes, c_estreia), 'fim', v_fim_mes),
      'valor', v_rec.qtd,
      'unidade', 'tarefas',
      'n_amostra', v_rec.qtd,
      'referencia_abrir', c_sistema || '/minhas-missoes'
    );
  END LOOP;

  -- ---- 3. P10.F5.I03 tarefas abertas e atrasadas hoje, por pessoa ----
  -- Aberta = começou e não concluiu. Atrasada = passou do prazo da missão.
  FOR v_rec IN
    SELECT v.dp_colaborador_id AS pessoa,
           count(*) AS abertas,
           count(*) FILTER (WHERE co.deadline_days IS NOT NULL
                              AND (qa.started_at AT TIME ZONE v_fuso)::date + co.deadline_days < v_agora) AS atrasadas
      FROM public.quest_assignments qa
      JOIN public.custom_quests co ON co.id = qa.quest_id
      LEFT JOIN LATERAL (SELECT cv.dp_colaborador_id FROM public.colaborador_vinculo cv
                          WHERE cv.user_id = qa.user_id
                          ORDER BY cv.vinculado_em DESC, cv.dp_colaborador_id LIMIT 1) v ON true
     WHERE qa.completed_at IS NULL
       AND qa.started_at IS NOT NULL
       AND (qa.started_at AT TIME ZONE v_fuso)::date >= c_estreia
     GROUP BY GROUPING SETS ((v.dp_colaborador_id), ())
    HAVING count(*) > 0 AND (GROUPING(v.dp_colaborador_id) = 1 OR v.dp_colaborador_id IS NOT NULL)
  LOOP
    v_itens := v_itens || jsonb_build_object(
      'codigo', 'P10.F5.I03',
      'recorte', jsonb_build_object('empresa', v_empresa, 'setor', NULL, 'pessoa', v_rec.pessoa, 'cliente', NULL, 'ramo', NULL, 'produto', NULL),
      'periodo', jsonb_build_object('tipo', 'agora', 'inicio', c_estreia, 'fim', v_agora),
      'valor', v_rec.abertas,
      'unidade', 'tarefas',
      'n_amostra', v_rec.abertas,
      'referencia_abrir', c_sistema || '/minhas-missoes'
    );
    IF v_rec.atrasadas > 0 THEN
      v_itens := v_itens || jsonb_build_object(
        'codigo', 'P10.F5.I03',
        'recorte', jsonb_build_object('empresa', v_empresa, 'setor', NULL, 'pessoa', v_rec.pessoa, 'cliente', NULL, 'ramo', NULL, 'produto', NULL, 'etapa', 'atrasadas'),
        'periodo', jsonb_build_object('tipo', 'agora', 'inicio', c_estreia, 'fim', v_agora),
        'valor', v_rec.atrasadas,
        'unidade', 'tarefas',
        'n_amostra', v_rec.atrasadas,
        'referencia_abrir', c_sistema || '/minhas-missoes'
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
      'referencia_abrir', c_sistema || '/minhas-missoes'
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
        'referencia_abrir', c_sistema || '/feed'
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
        'referencia_abrir', c_sistema || '/trails'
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
        'referencia_abrir', c_sistema || '/trails'
      );
    END IF;
  END LOOP;

  RETURN jsonb_build_object(
    'contrato_versao', '1',
    'fonte', 'gifts',
    'gerado_em', to_char(now(), 'YYYY-MM-DD"T"HH24:MI:SSTZH:TZM'),
    'sinal_de_vida', to_char(now(), 'YYYY-MM-DD"T"HH24:MI:SSTZH:TZM'),
    'data_de_estreia', to_char(c_estreia, 'YYYY-MM-DD'),
    'itens', v_itens
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.indicadores_360_gifts(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.indicadores_360_gifts(text) TO anon, authenticated, service_role;
