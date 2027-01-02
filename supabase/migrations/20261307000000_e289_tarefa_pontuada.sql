-- ============================================================================
-- E289 - ponto da tarefa concluida em outro sistema
-- ============================================================================
-- Resultado da ordem E289: o colaborador conclui a tarefa no sistema dono (o
-- kit promo-tarefas) ou no Zapp e recebe os pontos aqui sem digitar de novo.
-- O Task Gifts NAO cria, NAO guarda, NAO edita e NAO conclui tarefa: recebe o
-- aviso, pontua uma vez e mostra. Mesma conclusao nunca pontua duas vezes.
--
-- O que muda nesta migration (nada existente e alterado nem apagado):
--
--   1) `tarefa_pontuada`: registro enxuto do ponto por tarefa concluida.
--      Guarda so o necessario para pontuar e auditar: sistema de origem,
--      identificador da tarefa no dono, colaborador, data da conclusao, pontos
--      e resultado. Nao guarda titulo, descricao, prazo nem andamento.
--      Unico por origem + identificador: a segunda noticia da mesma conclusao
--      (mesmo aviso, mesmo numero ou dois avisos ao mesmo tempo) nao lanca de
--      novo e responde sem erro. O mesmo numero em outra origem e tarefa
--      diferente e pontua nos dois.
--
--   2) `aplicar_evento_tarefa` passa a gravar esse registro na MESMA
--      transacao da pontuacao, e a recusar com motivo (sem lancar ponto) os
--      casos que antes ficavam so no JSON de efeito:
--        - `sem_responsavel`: colaborador do DP ainda sem perfil vinculado;
--        - `sem_regra`: tarefa sem pontuacao definida (config zerada). A ordem
--          proibe inventar valor: a conclusao fica registrada como nao
--          pontuada e o motivo vai para a tela;
--        - `fora_do_limite`: pontos acima do teto aceito pela regra.
--      Evento recusado nao avanca a versao aplicada: a reemissao depois do
--      acerto vale de novo.
--
--   3) `minhas_tarefas_pontuadas`: leitura do colaborador (as proprias) e
--      `tarefas_pontuadas_do_time`: leitura do gestor. Nao existe caminho de
--      escrita para o cliente: quem lanca ponto e o sistema dono.
--
-- Reabertura e cancelamento nao apagam o registro nem estornam ponto.
-- O desfazer desta migration esta em
-- `supabase/rollbacks/20261307000000_e289_tarefa_pontuada.down.sql`.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1) Registro do ponto
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.tarefa_pontuada (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  evento_id uuid NOT NULL,
  origem text NOT NULL,
  tarefa_id text NOT NULL,
  tarefa_dono_id uuid,
  external_task_id uuid,
  user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  concluida_em timestamptz NOT NULL,
  xp integer NOT NULL DEFAULT 0 CHECK (xp >= 0),
  coins integer NOT NULL DEFAULT 0 CHECK (coins >= 0),
  resultado text NOT NULL CHECK (resultado IN ('pontuado', 'nao_pontuado')),
  motivo text,
  criada_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tarefa_pontuada_origem_tarefa_key UNIQUE (origem, tarefa_id),
  CONSTRAINT tarefa_pontuada_evento_key UNIQUE (evento_id)
);

COMMENT ON TABLE public.tarefa_pontuada IS
  'E289: um registro por tarefa concluida em outro sistema. Guarda origem, identificador, colaborador, data da conclusao, pontos e resultado; nunca o conteudo da tarefa. Unico por origem + identificador: a mesma conclusao nao pontua duas vezes.';

COMMENT ON COLUMN public.tarefa_pontuada.origem IS
  'Sistema dono da tarefa (ex.: promo-tarefas, zapp). O mesmo identificador em outra origem e outra tarefa.';

COMMENT ON COLUMN public.tarefa_pontuada.resultado IS
  'pontuado = pontos lancados; nao_pontuado = conclusao registrada com motivo em `motivo` (sem_responsavel, sem_regra, fora_do_limite, origem_propria).';

CREATE INDEX IF NOT EXISTS tarefa_pontuada_user_idx
  ON public.tarefa_pontuada (user_id, concluida_em DESC);

ALTER TABLE public.tarefa_pontuada ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.tarefa_pontuada FROM PUBLIC, anon;
GRANT SELECT ON public.tarefa_pontuada TO authenticated;
GRANT ALL ON public.tarefa_pontuada TO service_role;

DROP POLICY IF EXISTS "tarefa_pontuada_dono_le" ON public.tarefa_pontuada;
CREATE POLICY "tarefa_pontuada_dono_le"
  ON public.tarefa_pontuada FOR SELECT TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "tarefa_pontuada_gestor_le" ON public.tarefa_pontuada;
CREATE POLICY "tarefa_pontuada_gestor_le"
  ON public.tarefa_pontuada FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager'));

-- ---------------------------------------------------------------------------
-- 2) Transacao do evento: pontuar e registrar no mesmo passo
-- ---------------------------------------------------------------------------
-- Corpo da 20261294000000 com o registro do ponto e a recusa com motivo.
CREATE OR REPLACE FUNCTION public.aplicar_evento_tarefa(
  p_evento_id uuid,
  p_tipo text,
  p_origem text,
  p_ocorrido_em timestamptz,
  p_ids jsonb,
  p_dados jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
DECLARE
  v_dono uuid;
  v_versao integer;
  v_versao_aplicada integer;
  v_task public.external_tasks%ROWTYPE;
  v_cfg public.tarefa_pontuacao_config%ROWTYPE;
  v_origem_tarefa text;
  v_origem_efetiva text;
  v_sistema text;
  v_titulo text;
  v_prazo timestamptz;
  v_colab uuid;
  v_user uuid;
  v_horas numeric;
  v_dias integer;
  v_dia date;
  v_xp integer;
  v_coins integer;
  v_bonus integer;
  v_grant jsonb;
  v_ja bigint;
  v_efeito jsonb;
  v_estado text;
  -- E289: registro enxuto do ponto por tarefa concluida (sem conteudo da tarefa).
  v_pontuada_id uuid;
  v_pontuada_resultado text;
  v_pontuada_motivo text;
  v_pontuada_xp integer := 0;
  v_pontuada_coins integer := 0;
  v_pontuada_registrou boolean := false;
  v_conclusao timestamptz;
  v_sem_regra boolean := false;
  v_fora_limite boolean := false;
  v_pontuada_resultado_antes text;
  v_pontuada_existente_id uuid;
  v_pontuada_existente_resultado text;
  v_pontuada_existente_motivo text;
  v_pontuada_anterior text;
BEGIN
  v_dono := NULLIF(p_ids ->> 'tarefa_dono_id', '')::uuid;
  v_versao := NULLIF(p_dados ->> 'versao_dono', '')::integer;

  -- Trava 1: reentrega do mesmo evento nao aplica nada.
  INSERT INTO public.evento_inbox AS ei (evento_id, tipo, origem, ocorrido_em, ids, dados)
  VALUES (p_evento_id, p_tipo, p_origem, p_ocorrido_em,
          COALESCE(p_ids, '{}'::jsonb),
          -- E289: so os campos que pontuam. Titulo, descricao, prazo e qualquer
          -- outro conteudo da tarefa nao sao guardados.
          (SELECT COALESCE(jsonb_object_agg(d.key, d.value), '{}'::jsonb)
             FROM jsonb_each(COALESCE(p_dados, '{}'::jsonb)) d
            WHERE d.key IN ('versao_dono', 'sistema_dono', 'origem', 'tipo', 'concluida_em',
                            'atraso_horas_uteis', 'dias_uteis_atraso', 'dia',
                            'responsavel_colaborador_id')))
  ON CONFLICT (evento_id) DO NOTHING;
  GET DIAGNOSTICS v_ja = ROW_COUNT;
  IF v_ja = 0 THEN
    RETURN jsonb_build_object('aplicado', false, 'motivo', 'repetido', 'tipo', p_tipo);
  END IF;

  IF p_tipo NOT IN ('tarefa.criada', 'tarefa.concluida', 'tarefa.cancelada',
                    'tarefa.reaberta', 'tarefa.atrasada') THEN
    RETURN jsonb_build_object('aplicado', false, 'motivo', 'ignorado', 'tipo', p_tipo);
  END IF;

  IF v_dono IS NULL OR v_versao IS NULL THEN
    RAISE EXCEPTION 'envelope sem ids.tarefa_dono_id ou dados.versao_dono'
      USING ERRCODE = '22023';
  END IF;

  -- Trava 3: ordem por versao_dono. Descarta so versao MENOR que a aplicada
  -- (`<`, nao `<=`): reemitir a mesma versao com o MESMO evento cai na trava 1
  -- por `evento_id`; reemitir a mesma versao com evento NOVO e fato novo e vale.
  --
  -- `tarefa.atrasada` fica FORA desta trava: a penalidade e diaria e o dono nao
  -- incrementa `versao_dono` para marcar atraso, entao comparar versao
  -- descartaria o atraso de amanha. O dedupe dela e pela chave do dia
  -- (`tarefa_penalidade_aplicada` PK (tarefa_dono_id, dia)).
  IF p_tipo <> 'tarefa.atrasada' THEN
    SELECT e.versao_aplicada, e.ultimo_tipo INTO v_versao_aplicada, v_estado
      FROM public.tarefa_evento_estado e
     WHERE e.tarefa_dono_id = v_dono;

    IF v_versao_aplicada IS NOT NULL THEN
      -- E289: eventos do mesmo dono que chegam juntos esperam aqui ate o
      -- primeiro commitar e ai leem o estado ja aplicado. Mesmo evento
      -- (mesmo evento_id) nao espera: a trava 1 acima garante que so um entra.
      PERFORM pg_advisory_xact_lock(hashtextextended('e289:' || v_dono::text, 0));
      SELECT e.versao_aplicada, e.ultimo_tipo INTO v_versao_aplicada, v_estado
        FROM public.tarefa_evento_estado e
       WHERE e.tarefa_dono_id = v_dono;
      IF v_versao_aplicada IS NOT NULL AND v_versao < v_versao_aplicada THEN
        RETURN jsonb_build_object(
          'aplicado', false, 'motivo', 'fora_de_ordem', 'tipo', p_tipo,
          'versao_dono', v_versao, 'versao_aplicada', v_versao_aplicada);
      END IF;
    END IF;
  END IF;

  SELECT * INTO v_cfg FROM public.tarefa_pontuacao_config WHERE id;
  IF v_cfg.id IS NULL THEN
    v_cfg.id := true;
    v_cfg.xp_padrao := 50;
    v_cfg.coins_padrao := 25;
    v_cfg.xp_por_hora_util_atraso := 10;
    v_cfg.bonus_antecipacao_percent := 10;
    v_cfg.percentual_xp_em_atraso := 100;
    v_cfg.percentual_moedas_em_atraso := 50;
  END IF;

  v_origem_tarefa := NULLIF(p_dados ->> 'origem', '');
  v_sistema := COALESCE(NULLIF(p_dados ->> 'sistema_dono', ''), NULLIF(p_origem, ''), 'promo-tarefas');
  -- E289: a tarefa e do sistema dono; aqui fica um rotulo neutro e sem prazo.
  v_titulo := 'Tarefa';
  v_prazo := NULL;
  v_colab := NULLIF(COALESCE(p_ids ->> 'dp_colaborador_id',
                             p_dados ->> 'responsavel_colaborador_id'), '')::uuid;
  v_horas := NULLIF(p_dados ->> 'atraso_horas_uteis', '')::numeric;
  v_dias := NULLIF(p_dados ->> 'dias_uteis_atraso', '')::integer;

  -- A linha existente manda no responsavel: se ja foi vinculada, nao troca.
  SELECT * INTO v_task
    FROM public.external_tasks et
   WHERE et.tarefa_dono_id = v_dono
   FOR UPDATE;

  v_user := COALESCE(v_task.assignee_user_id, v_task.user_id);

  -- O `dp_colaborador_id` vem do Departamento Pessoal e o id de la nao e o id do
  -- perfil daqui: o de-para vive em `colaborador_vinculo`. Tentar o id direto
  -- antes e barato e cobre o caso de os dois bancos usarem o mesmo uuid.
  IF v_user IS NULL AND v_colab IS NOT NULL THEN
    SELECT pr.id INTO v_user FROM public.profiles pr WHERE pr.id = v_colab LIMIT 1;
    IF v_user IS NULL THEN
      SELECT cv.user_id INTO v_user
        FROM public.colaborador_vinculo cv
       WHERE cv.dp_colaborador_id = v_colab
       LIMIT 1;
    END IF;
  END IF;

  -- Garante a linha: `tarefa.criada` nao chega a este sistema pelo contrato,
  -- entao a primeira noticia de uma tarefa pode ser a conclusao ou o atraso.
  -- E289: nada do evento antigo e desfeito se o evento que chega for recusado
  -- (sem responsavel ou sem regra): o ponto ja lancado continua de pe.
  IF v_task.id IS NULL THEN
    -- `user_email` e NOT NULL na tabela da main: vem do perfil vinculado.
    INSERT INTO public.external_tasks (
      external_system, external_id, title, description, category, priority,
      status, xp_reward, coin_reward, deadline_at, user_email,
      user_id, assignee_user_id, tarefa_dono_id, versao_dono, origem_tarefa,
      metadata, last_event, last_evento_id
    ) VALUES (
      v_sistema, v_dono::text, v_titulo, NULL, 'tarefa_externa', 'medium',
      'pending', v_cfg.xp_padrao, v_cfg.coins_padrao, v_prazo,
      COALESCE((SELECT pr.email FROM public.profiles pr WHERE pr.id = v_user), ''),
      v_user, v_user, v_dono, v_versao, v_origem_tarefa,
      jsonb_build_object('aberta_pelo_receptor', p_tipo), p_tipo, p_evento_id
    )
    ON CONFLICT (external_system, external_id) DO UPDATE
      SET tarefa_dono_id = COALESCE(public.external_tasks.tarefa_dono_id, EXCLUDED.tarefa_dono_id)
    RETURNING * INTO v_task;
  END IF;

  v_origem_efetiva := COALESCE(v_origem_tarefa, v_task.origem_tarefa, 'propria');
  v_efeito := jsonb_build_object(
    'tipo', p_tipo, 'versao_dono', v_versao,
    'tarefa_dono_id', v_dono, 'external_task_id', v_task.id, 'user_id', v_user);

  IF p_tipo = 'tarefa.criada' THEN
    UPDATE public.external_tasks et
       SET title = COALESCE(NULLIF(v_titulo, ''), et.title),
           deadline_at = COALESCE(v_prazo, et.deadline_at),
           assignee_user_id = COALESCE(et.assignee_user_id, v_user),
           user_id = COALESCE(et.user_id, v_user),
           tarefa_dono_id = v_dono,
           versao_dono = v_versao,
           origem_tarefa = COALESCE(v_origem_tarefa, et.origem_tarefa),
           last_event = p_tipo,
           last_evento_id = p_evento_id,
           updated_at = now()
     WHERE et.id = v_task.id;
    v_efeito := v_efeito || jsonb_build_object('pontuou', false);

  ELSIF p_tipo = 'tarefa.atrasada' THEN
    v_dia := COALESCE((NULLIF(p_dados ->> 'dia', '')::timestamptz AT TIME ZONE 'America/Sao_Paulo')::date,
                      (COALESCE(p_ocorrido_em, now()) AT TIME ZONE 'America/Sao_Paulo')::date);
    v_xp := 0;

    IF v_origem_efetiva <> 'propria' AND v_user IS NOT NULL THEN
      v_xp := LEAST(v_cfg.xp_padrao,
                    GREATEST(ROUND(COALESCE(v_horas, 0) * v_cfg.xp_por_hora_util_atraso)::integer, 1));
    END IF;

    UPDATE public.external_tasks et
       SET metadata = et.metadata || jsonb_build_object(
             'ultimo_atraso', jsonb_build_object(
               'dia', v_dia, 'atraso_horas_uteis', v_horas,
               'dias_uteis_atraso', v_dias, 'evento_id', p_evento_id)),
           deadline_at = COALESCE(v_prazo, et.deadline_at),
           tarefa_dono_id = v_dono,
           versao_dono = v_versao,
           last_event = p_tipo,
           last_evento_id = p_evento_id,
           updated_at = now()
     WHERE et.id = v_task.id;

    IF v_xp > 0 THEN
      INSERT INTO public.tarefa_penalidade_aplicada AS pa
        (tarefa_dono_id, dia, user_id, xp_deducted, atraso_horas_uteis, evento_id)
      VALUES (v_dono, v_dia, v_user, v_xp, v_horas, p_evento_id)
      ON CONFLICT (tarefa_dono_id, dia) DO NOTHING;
      GET DIAGNOSTICS v_ja = ROW_COUNT;

      IF v_ja > 0 THEN
        UPDATE public.profiles pr
           SET xp = GREATEST(0, pr.xp - v_xp), updated_at = now()
         WHERE pr.id = v_user;
        INSERT INTO public.task_penalties (user_id, task_score_id, penalty_type, xp_deducted, reason)
        VALUES (v_user, NULL, 'late', v_xp,
                'Tarefa externa (' || v_sistema || '): ' || v_titulo
                || ' - ' || COALESCE(v_horas, 0) || ' hora(s) util(eis) de atraso em ' || v_dia::text);
      END IF;
    END IF;

    -- Sem responsavel nao ha de quem descontar. O evento continua registrado
    -- (metadata + inbox) mas o efeito diz a verdade: nao aplicou. A edge
    -- devolve 409 para o alerta aparecer em vez do falso `aplicado: true`.
    v_efeito := v_efeito || jsonb_build_object(
      'xp_penalty', v_xp, 'late_hours', COALESCE(v_horas, 0),
      'is_late', true, 'dia', v_dia, 'already', v_xp > 0 AND v_ja = 0,
      'sem_responsavel', (v_origem_efetiva <> 'propria' AND v_user IS NULL));

  ELSIF p_tipo = 'tarefa.concluida' THEN
    -- Final repetido: o kit reemite a mesma `versao_dono` e o efeito ja esta
    -- aplicado. Repetir creditaria de novo por um `evento_id` novo. Fato novo
    -- (reaberta/cancelamento no meio) muda o estado aplicado e passa mesmo
    -- com a versao igual.
    IF v_versao_aplicada IS NOT NULL
       AND v_versao <= v_versao_aplicada
       AND COALESCE(v_estado, '') IN ('tarefa.concluida', 'tarefa.cancelada') THEN
      v_efeito := v_efeito || jsonb_build_object(
        'aplicado', false, 'motivo', 'fora_de_ordem',
        'versao_aplicada', v_versao_aplicada,
        'aviso', 'conclusao/cancelamento repetido: efeito ja estava aplicado');
      RETURN v_efeito;
    END IF;

    v_pontuada_anterior := NULL;
    SELECT tp.resultado, tp.motivo INTO v_pontuada_resultado_antes, v_pontuada_anterior
      FROM public.tarefa_pontuada tp
     WHERE tp.origem = v_sistema AND tp.tarefa_id = v_task.id::text;
    IF v_origem_efetiva = 'propria' THEN
      UPDATE public.external_tasks et
         SET status = 'done',
             completed_at = COALESCE((NULLIF(p_dados ->> 'concluida_em', '')::timestamptz), now()),
             tarefa_dono_id = v_dono, versao_dono = v_versao,
             last_event = p_tipo, last_evento_id = p_evento_id, updated_at = now()
       WHERE et.id = v_task.id;
      v_efeito := v_efeito || jsonb_build_object('pontuou', false, 'motivo', 'origem_propria');
      -- E289: so registra que a tarefa foi concluida; ponto nao e deste sistema.
      v_pontuada_resultado := 'nao_pontuado';
      v_pontuada_motivo := 'origem_propria';

    ELSIF v_user IS NULL THEN
      -- Sem responsavel nao ha de quem creditar. NAO derruba a transacao: o
      -- rollback apagaria a trilha (inbox e estado) e a reentrega repetiria o
      -- mesmo erro para sempre. A linha fica marcada, o inbox guarda o motivo
      -- e a edge devolve 409 para o alerta abrir.
      UPDATE public.external_tasks et
         SET status = 'pending',
             tarefa_dono_id = v_dono,
             versao_dono = v_versao,
             origem_tarefa = COALESCE(v_origem_tarefa, et.origem_tarefa),
             deadline_at = COALESCE(v_prazo, et.deadline_at),
             metadata = et.metadata || jsonb_build_object(
               'ultima_conclusao', jsonb_build_object(
                 'sem_responsavel', true, 'evento_id', p_evento_id,
                 'versao_dono', v_versao)),
             last_event = p_tipo,
             last_evento_id = p_evento_id,
             updated_at = now()
       WHERE et.id = v_task.id;

      v_efeito := v_efeito || jsonb_build_object(
        'pontuou', false, 'sem_responsavel', true,
        'aviso', 'conclusao sem responsavel: vincule o colaborador do DP (colaborador_vinculo)');
      -- E289: conclusao registrada como nao pontuada; o motivo vai para a tela.
      v_pontuada_resultado := 'nao_pontuado';
      v_pontuada_motivo := 'sem_responsavel';

    ELSE
      IF v_horas IS NULL OR v_horas = 0 THEN
        v_bonus := LEAST(ROUND(v_cfg.xp_padrao * v_cfg.bonus_antecipacao_percent / 100.0)::integer,
                         v_cfg.xp_padrao);
        v_xp := v_cfg.xp_padrao + v_bonus;
        v_coins := v_cfg.coins_padrao;
      ELSE
        -- Atraso: quanto ainda paga e decidido em tela
        -- (`percentual_xp_em_atraso` / `percentual_moedas_em_atraso`), nao
        -- cravado no codigo. Sem bonus de antecipacao.
        v_bonus := 0;
        v_xp := ROUND(v_cfg.xp_padrao
                      * COALESCE(v_cfg.percentual_xp_em_atraso, 100) / 100.0)::integer;
        v_coins := ROUND(v_cfg.coins_padrao
                         * COALESCE(v_cfg.percentual_moedas_em_atraso, 50) / 100.0)::integer;
      END IF;

      -- O valor pago fica na linha: `economy_reward_source('external_task')`
      -- le daqui, entao o cliente nunca decide quanto entra.
      UPDATE public.external_tasks et
         SET status = 'done',
             completed_at = COALESCE(NULLIF(p_dados ->> 'concluida_em', '')::timestamptz, now()),
             xp_reward = v_xp,
             coin_reward = v_coins,
             user_id = v_user,
             assignee_user_id = COALESCE(et.assignee_user_id, v_user),
             tarefa_dono_id = v_dono,
             versao_dono = v_versao,
             origem_tarefa = COALESCE(v_origem_tarefa, et.origem_tarefa),
             deadline_at = COALESCE(v_prazo, et.deadline_at),
             metadata = et.metadata || jsonb_build_object(
               'ultima_conclusao', jsonb_build_object(
                 'atraso_horas_uteis', COALESCE(v_horas, 0),
                 'versao_dono', v_versao, 'evento_id', p_evento_id)),
             last_event = p_tipo,
             last_evento_id = p_evento_id,
             updated_at = now()
       WHERE et.id = v_task.id;

      -- E289: dados registrados deste ponto (conclusao, pontos, resultado).
      v_conclusao := COALESCE(NULLIF(p_dados ->> 'concluida_em', '')::timestamptz,
                              p_ocorrido_em, now());

      -- E289: "sem regra" e nao ter pontuacao definida. Regra = config da
      -- tarefa com pelo menos um valor positivo, e nunca acima do teto de
      -- pontos. Sem regra, nao inventa valor: registra a conclusao como nao
      -- pontuada com o motivo.
      v_sem_regra := COALESCE(v_cfg.xp_padrao, 0) <= 0 AND COALESCE(v_cfg.coins_padrao, 0) <= 0;
      v_fora_limite := NOT v_sem_regra AND (v_xp > 10000 OR v_coins > 10000 OR v_xp < 0 OR v_coins < 0);
      IF v_sem_regra THEN
        UPDATE public.external_tasks et
           SET status = 'done',
               completed_at = v_conclusao,
               xp_reward = 0, coin_reward = 0,
               user_id = v_user,
               assignee_user_id = COALESCE(et.assignee_user_id, v_user),
               tarefa_dono_id = v_dono, versao_dono = v_versao,
               origem_tarefa = COALESCE(v_origem_tarefa, et.origem_tarefa),
               deadline_at = COALESCE(v_prazo, et.deadline_at),
               metadata = et.metadata || jsonb_build_object(
                 'ultima_conclusao', jsonb_build_object(
                   'versao_dono', v_versao, 'evento_id', p_evento_id, 'sem_regra', true)),
               last_event = p_tipo, last_evento_id = p_evento_id, updated_at = now()
         WHERE et.id = v_task.id;
        v_grant := NULL;
        v_pontuada_resultado := 'nao_pontuado';
        v_pontuada_motivo := 'sem_regra';
      ELSIF v_fora_limite THEN
        -- Fora do limite de pontos aceito pela regra: nao paga nada.
        UPDATE public.external_tasks et
           SET status = 'done',
               completed_at = v_conclusao,
               xp_reward = 0, coin_reward = 0,
               user_id = v_user,
               assignee_user_id = COALESCE(et.assignee_user_id, v_user),
               tarefa_dono_id = v_dono, versao_dono = v_versao,
               origem_tarefa = COALESCE(v_origem_tarefa, et.origem_tarefa),
               deadline_at = COALESCE(v_prazo, et.deadline_at),
               metadata = et.metadata || jsonb_build_object(
                 'ultima_conclusao', jsonb_build_object(
                   'versao_dono', v_versao, 'evento_id', p_evento_id, 'fora_do_limite', true)),
               last_event = p_tipo, last_evento_id = p_evento_id, updated_at = now()
         WHERE et.id = v_task.id;
        v_grant := NULL;
        v_pontuada_resultado := 'nao_pontuado';
        v_pontuada_motivo := 'fora_do_limite';
      ELSIF v_pontuada_anterior IN ('sem_regra', 'fora_do_limite') THEN
        -- E289: conclusao ja registrada como nao pontuada por falta de regra.
        -- A reemissao nao paga retroativo: devolve o registro guardado.
        -- `sem_responsavel` segue adiante (o vinculo feito depois paga) e a
        -- tarefa reaberta e refeita tambem: `economy_credit` impede pagar duas
        -- vezes e reativa o lancamento estornado.
        v_grant := NULL;
        v_pontuada_resultado := 'nao_pontuado';
      ELSE
        SELECT to_jsonb(c) INTO v_grant
          FROM public.economy_credit(v_user, 'external_task', v_task.id::text, 'xp', 0) c;
        IF v_coins > 0 THEN
          PERFORM public.economy_credit(v_user, 'external_task', v_task.id::text, 'coins', 0);
        END IF;

        IF NOT COALESCE((v_grant ->> 'already')::boolean, false) THEN
          UPDATE public.profiles pr
             SET quests_completed = pr.quests_completed + 1, updated_at = now()
           WHERE pr.id = v_user;
        END IF;

        v_pontuada_resultado := 'pontuado';
        v_pontuada_motivo := NULL;
      END IF;

      v_pontuada_xp := CASE WHEN v_pontuada_resultado = 'pontuado'
                            THEN COALESCE((v_grant ->> 'amount')::integer, 0) ELSE 0 END;
      v_pontuada_coins := CASE WHEN v_pontuada_resultado = 'pontuado' THEN v_coins ELSE 0 END;

      v_efeito := v_efeito || jsonb_build_object(
        'pontuou', v_pontuada_resultado = 'pontuado',
        'xp_earned', v_pontuada_xp,
        'early_bonus', v_bonus,
        'coins_earned', v_pontuada_coins,
        'late_hours', COALESCE(v_horas, 0),
        'is_late', COALESCE(v_horas, 0) > 0,
        'already', COALESCE((v_grant ->> 'already')::boolean, false));
      IF v_pontuada_resultado <> 'pontuado' THEN
        v_efeito := v_efeito || jsonb_build_object('motivo', v_pontuada_motivo, 'aviso',
          CASE v_pontuada_motivo
            WHEN 'sem_regra' THEN 'conclusao registrada sem pontuacao: a tarefa nao tem regra de pontuacao definida'
            ELSE 'conclusao registrada sem pontuacao: pontos fora do limite aceito pela regra'
          END);
      END IF;
    END IF;
  ELSIF p_tipo IN ('tarefa.reaberta', 'tarefa.cancelada') THEN
    -- Desfazer por lancamento: a reserva continua no historico, revogada.
    IF v_user IS NOT NULL THEN
      DECLARE
        v_xp_pago integer;
        v_coins_pago integer;
      BEGIN
        SELECT COALESCE(SUM(CASE WHEN g.credit = 'xp' THEN g.amount ELSE 0 END), 0),
               COALESCE(SUM(CASE WHEN g.credit = 'coins' THEN g.amount ELSE 0 END), 0)
          INTO v_xp_pago, v_coins_pago
          FROM public.economy_grants g
         WHERE g.user_id = v_user
           AND g.kind = 'external_task'
           AND g.source_id = v_task.id::text
           AND g.revoked_at IS NULL;

        IF v_xp_pago > 0 OR v_coins_pago > 0 THEN
          -- `quests_completed` foi incrementado 1x na conclusao; desfazer o
          -- credito tem de desfazer o contador tambem, senao ele mente.
          UPDATE public.profiles pr
             SET xp = GREATEST(0, pr.xp - v_xp_pago),
                 coins = GREATEST(0, pr.coins - v_coins_pago),
                 quests_completed = CASE WHEN v_xp_pago > 0
                                         THEN GREATEST(0, pr.quests_completed - 1)
                                         ELSE pr.quests_completed END,
                 updated_at = now()
           WHERE pr.id = v_user;
        END IF;

        -- `amount` NAO vai a zero: a trilha tem de mostrar quanto foi pago e
        -- depois desfeito; `revoked_at` e quem diz que nao vale mais.
        UPDATE public.economy_grants g
           SET revoked_at = now(),
               revoke_reason = p_tipo || ' v' || v_versao
         WHERE g.user_id = v_user
           AND g.kind = 'external_task'
           AND g.source_id = v_task.id::text
           AND g.revoked_at IS NULL
           AND g.amount > 0;

        v_efeito := v_efeito || jsonb_build_object(
          'desfez_pontuacao', (v_xp_pago + v_coins_pago) > 0,
          'xp_estornado', v_xp_pago, 'coins_estornados', v_coins_pago);
      END;
    ELSE
      v_efeito := v_efeito || jsonb_build_object('desfez_pontuacao', false);
    END IF;

    UPDATE public.external_tasks et
       SET status = CASE WHEN p_tipo = 'tarefa.cancelada' THEN 'cancelled' ELSE 'pending' END,
           completed_at = NULL,
           reopened_at = CASE WHEN p_tipo = 'tarefa.reaberta' THEN now() ELSE et.reopened_at END,
           tarefa_dono_id = v_dono,
           versao_dono = v_versao,
           last_event = p_tipo,
           last_evento_id = p_evento_id,
           updated_at = now()
     WHERE et.id = v_task.id;
  END IF;

  -- E289: registro enxuto do ponto (origem, identificador, colaborador, data
  -- da conclusao, pontos e resultado). Unico por origem + tarefa do dono:
  -- conclusao repetida (mesmo evento, mesmo numero ou concorrente) nao pontua
  -- de novo e devolve o mesmo resultado sem erro. Reabertura/cancelamento nao
  -- apaga o registro nem estorna ponto.
  IF v_pontuada_resultado IS NOT NULL THEN
    INSERT INTO public.tarefa_pontuada (
      evento_id, origem, tarefa_id, tarefa_dono_id, external_task_id, user_id,
      concluida_em, xp, coins, resultado, motivo
    ) VALUES (
      p_evento_id, v_sistema, v_task.id::text, v_dono, v_task.id, v_user,
      COALESCE(v_conclusao, now()), v_pontuada_xp, v_pontuada_coins,
      v_pontuada_resultado, v_pontuada_motivo
    )
    ON CONFLICT (origem, tarefa_id) DO UPDATE
      SET evento_id = EXCLUDED.evento_id, user_id = EXCLUDED.user_id,
          concluida_em = EXCLUDED.concluida_em, xp = EXCLUDED.xp,
          coins = EXCLUDED.coins, resultado = EXCLUDED.resultado,
          motivo = EXCLUDED.motivo
      -- So troca o registro que esperava vinculo, ou o ponto que voltou a valer.
      WHERE (public.tarefa_pontuada.motivo = 'sem_responsavel' AND EXCLUDED.user_id IS NOT NULL)
         OR (public.tarefa_pontuada.resultado = 'pontuado' AND EXCLUDED.resultado = 'pontuado'
             AND NOT COALESCE((v_grant ->> 'already')::boolean, false))
    RETURNING id INTO v_pontuada_id;
    IF v_pontuada_id IS NOT NULL THEN
      v_pontuada_registrou := true;
    ELSE
      v_pontuada_id := NULL;
      v_pontuada_resultado := NULL;
      v_pontuada_motivo := NULL;
      SELECT tp.id, tp.resultado, tp.motivo
        INTO v_pontuada_existente_id, v_pontuada_existente_resultado, v_pontuada_existente_motivo
        FROM public.tarefa_pontuada tp
       WHERE tp.origem = v_sistema AND tp.tarefa_id = v_task.id::text;
      v_pontuada_id := v_pontuada_existente_id;
      v_pontuada_resultado := v_pontuada_existente_resultado;
      v_pontuada_motivo := v_pontuada_existente_motivo;
    END IF;
    -- E289: evento recusado nao apaga nem desfaz o ponto de uma conclusao ja
    -- lancada (o registro e unico por origem + tarefa).
    IF NOT v_pontuada_registrou THEN
      IF v_pontuada_resultado_antes = 'pontuado' AND v_pontuada_resultado = 'nao_pontuado' THEN
        v_pontuada_resultado := 'pontuado';
        v_pontuada_motivo := NULL;
      END IF;
      v_efeito := COALESCE(v_efeito, '{}'::jsonb) - 'motivo' - 'aviso'
        || jsonb_build_object(
          'pontuou', v_pontuada_resultado = 'pontuado',
          'xp_earned', CASE WHEN v_pontuada_resultado = 'pontuado'
                            THEN v_pontuada_xp ELSE 0 END,
          'coins_earned', CASE WHEN v_pontuada_resultado = 'pontuado'
                               THEN v_pontuada_coins ELSE 0 END);
      IF v_pontuada_resultado <> 'pontuado' THEN
        v_efeito := v_efeito || jsonb_build_object('motivo', v_pontuada_motivo);
      END IF;
    END IF;
    v_efeito := v_efeito || jsonb_build_object(
      'tarefa_pontuada_id', v_pontuada_id,
      'resultado', v_pontuada_resultado,
      'motivo_pontuacao', v_pontuada_motivo,
      'pontuada_agora', v_pontuada_registrou);
  END IF;
  INSERT INTO public.tarefa_evento_estado AS e (
    tarefa_dono_id, versao_aplicada, ultimo_evento_id, ultimo_tipo, atualizado_em
  ) VALUES (v_dono, v_versao, p_evento_id, p_tipo, now())
  ON CONFLICT (tarefa_dono_id) DO UPDATE
    SET versao_aplicada = GREATEST(e.versao_aplicada, EXCLUDED.versao_aplicada),
        ultimo_evento_id = EXCLUDED.ultimo_evento_id,
        ultimo_tipo = EXCLUDED.ultimo_tipo,
        atualizado_em = now();

  UPDATE public.evento_inbox
     SET processado_em = now(), efeito = v_efeito
   WHERE evento_id = p_evento_id;

  -- E289: nao pontuou = evento nao aplicado. Nada avanca de versao nem fica
  -- marcado como processado, e a reemissao depois do acerto vale de novo.
  -- Mesmo desfazer para motivo de pontuacao (sem_responsavel, sem_regra) e para
  -- efeito sem responsavel: a linha do estado volta a ser aceita.
  IF v_pontuada_resultado = 'nao_pontuado'
     AND v_pontuada_motivo IN ('sem_responsavel', 'sem_regra')
     AND EXISTS (SELECT 1 FROM public.tarefa_evento_estado s
                  WHERE s.tarefa_dono_id = v_dono
                    AND s.ultimo_evento_id = p_evento_id
                    AND s.versao_aplicada = v_versao)
  THEN
    BEGIN
      DELETE FROM public.tarefa_evento_estado
       WHERE tarefa_dono_id = v_dono
         AND ultimo_evento_id = p_evento_id
         AND versao_aplicada = v_versao;
    EXCEPTION WHEN OTHERS THEN
      -- Linha ja removida por outro caminho: o desfazer ja estava feito.
      NULL;
    END;
    UPDATE public.evento_inbox
       SET processado_em = NULL, efeito = v_efeito
     WHERE evento_id = p_evento_id;
    RETURN jsonb_build_object('aplicado', false, 'motivo', v_pontuada_motivo) || v_efeito;
  END IF;

  -- Efeito sem responsavel: a trilha fica no inbox, mas o evento e marcado
  -- como RECUSADO (volta a valer se o colaborador for vinculado e o dono
  -- reemitir) e a linha nao avanca de versao, para a conclusao nao virar
  -- `fora_de_ordem` depois do vinculo.
  IF COALESCE((v_efeito ->> 'sem_responsavel')::boolean, false) THEN
    UPDATE public.evento_inbox
       SET processado_em = NULL, efeito = v_efeito
     WHERE evento_id = p_evento_id;
    RETURN jsonb_build_object('aplicado', false, 'motivo', 'sem_responsavel') || v_efeito;
  END IF;

  RETURN jsonb_build_object('aplicado', true, 'motivo', 'aplicado') || v_efeito;
END;
$fn$;

COMMENT ON FUNCTION public.aplicar_evento_tarefa(uuid, text, text, timestamptz, jsonb, jsonb) IS
  'Aplica um evento tarefa.* do kit promo-tarefas: inbox por evento_id, ordem por versao_dono, penalidade diaria de atraso, estorno por lancamento e registro do ponto (tarefa_pontuada) na mesma transacao. Unica porta de escrita dos eventos do kit.';

REVOKE ALL ON FUNCTION public.aplicar_evento_tarefa(uuid, text, text, timestamptz, jsonb, jsonb)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.aplicar_evento_tarefa(uuid, text, text, timestamptz, jsonb, jsonb)
  TO service_role;

-- ---------------------------------------------------------------------------
-- 3) Leitura: so pontos de tarefa concluida, nunca a tarefa em si
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.minhas_tarefas_pontuadas(p_limite integer DEFAULT 50)
RETURNS TABLE (
  id uuid,
  evento_id uuid,
  origem text,
  tarefa_id text,
  tarefa_dono_id uuid,
  concluida_em timestamptz,
  xp integer,
  coins integer,
  resultado text,
  motivo text,
  criada_em timestamptz,
  estornada boolean
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
  SELECT tp.id, tp.evento_id, tp.origem, tp.tarefa_id, tp.tarefa_dono_id,
         tp.concluida_em, tp.xp, tp.coins, tp.resultado, tp.motivo, tp.criada_em,
         tp.resultado = 'pontuado' AND NOT EXISTS (
           SELECT 1 FROM public.economy_grants g
            WHERE g.user_id = tp.user_id AND g.kind = 'external_task'
              AND g.source_id = tp.tarefa_id AND g.revoked_at IS NULL AND g.amount > 0)
    FROM public.tarefa_pontuada tp
   WHERE auth.uid() IS NOT NULL
     AND tp.user_id = auth.uid()
   ORDER BY tp.concluida_em DESC
   LIMIT LEAST(GREATEST(COALESCE(p_limite, 50), 1), 200);
$fn$;

REVOKE ALL ON FUNCTION public.minhas_tarefas_pontuadas(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.minhas_tarefas_pontuadas(integer) TO authenticated;

CREATE OR REPLACE FUNCTION public.tarefas_pontuadas_do_time(p_limite integer DEFAULT 100)
RETURNS TABLE (
  id uuid,
  evento_id uuid,
  origem text,
  tarefa_id text,
  user_id uuid,
  concluida_em timestamptz,
  xp integer,
  coins integer,
  resultado text,
  motivo text,
  criada_em timestamptz,
  estornada boolean
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'entre na sua conta para ver os pontos do time' USING ERRCODE = '42501';
  END IF;
  IF NOT public.has_role(auth.uid(), 'admin') AND NOT public.has_role(auth.uid(), 'manager') THEN
    RAISE EXCEPTION 'somente admin ou gestor ve os pontos do time' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
    SELECT tp.id, tp.evento_id, tp.origem, tp.tarefa_id, tp.user_id,
           tp.concluida_em, tp.xp, tp.coins, tp.resultado, tp.motivo, tp.criada_em,
           tp.resultado = 'pontuado' AND NOT EXISTS (
             SELECT 1 FROM public.economy_grants g
              WHERE g.user_id = tp.user_id AND g.kind = 'external_task'
                AND g.source_id = tp.tarefa_id AND g.revoked_at IS NULL AND g.amount > 0)
      FROM public.tarefa_pontuada tp
     ORDER BY tp.concluida_em DESC
     LIMIT LEAST(GREATEST(COALESCE(p_limite, 100), 1), 500);
END;
$fn$;

REVOKE ALL ON FUNCTION public.tarefas_pontuadas_do_time(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.tarefas_pontuadas_do_time(integer) TO authenticated;