-- Desfaz a 20261307000000_e289_tarefa_pontuada.
--
-- Devolve `aplicar_evento_tarefa` ao corpo da 20261294000000 (sem registro do
-- ponto, sem recusa por motivo) e remove o que a E289 criou: as duas leituras
-- de pontos e a tabela `tarefa_pontuada`.
--
-- Os pontos JA lancados ficam como estao: sao `economy_grants` + `profiles`,
-- e nenhum ponto foi apagado nem recalculado aqui. A tabela de registro e
-- removida; se ela estiver desligada e houver ponto lancado, a guarda abaixo
-- aborta e pede decisao em vez de apagar a trilha.
--
-- Idempotente. Quem executa usa:
--   psql -v ON_ERROR_STOP=1 --single-transaction -f <este arquivo>.

DO $$
DECLARE
  v_pontos bigint;
  v_registros bigint;
BEGIN
  IF to_regclass('public.tarefa_pontuada') IS NULL THEN
    RETURN;
  END IF;
  SELECT count(*) INTO v_registros FROM public.tarefa_pontuada;
  SELECT count(*) INTO v_pontos
    FROM public.economy_grants g
   WHERE g.kind = 'external_task';
  IF v_registros > 0 AND v_pontos > 0 THEN
    RAISE EXCEPTION 'tarefa_pontuada tem % registro(s) e ha % ponto(s) de tarefa lancado(s): exporte o registro antes de desfazer (nenhum ponto e apagado por esta rotina).', v_registros, v_pontos;
  END IF;
END;
$$;

DROP FUNCTION IF EXISTS public.tarefas_pontuadas_do_time(integer);
DROP FUNCTION IF EXISTS public.minhas_tarefas_pontuadas(integer);
DROP TABLE IF EXISTS public.tarefa_pontuada;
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
  v_efeito_conclusao_antes jsonb;
  v_estado_antes text;
  v_efeito_antes jsonb;
  v_versao_antes integer;
BEGIN
  v_dono := NULLIF(p_ids ->> 'tarefa_dono_id', '')::uuid;
  v_versao := NULLIF(p_dados ->> 'versao_dono', '')::integer;

  -- Trava 1: reentrega do mesmo evento nao aplica nada.
  INSERT INTO public.evento_inbox AS ei (evento_id, tipo, origem, ocorrido_em, ids, dados)
  VALUES (p_evento_id, p_tipo, p_origem, p_ocorrido_em,
          COALESCE(p_ids, '{}'::jsonb), COALESCE(p_dados, '{}'::jsonb))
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

    IF v_versao_aplicada IS NOT NULL AND v_versao < v_versao_aplicada THEN
      RETURN jsonb_build_object(
        'aplicado', false, 'motivo', 'fora_de_ordem', 'tipo', p_tipo,
        'versao_dono', v_versao, 'versao_aplicada', v_versao_aplicada);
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
  v_titulo := COALESCE(NULLIF(p_dados ->> 'titulo', ''), 'Tarefa');
  v_prazo := NULLIF(p_dados ->> 'prazo', '')::timestamptz;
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
  v_efeito_antes := v_efeito;
  v_estado_antes := v_estado;
  v_versao_antes := v_versao_aplicada;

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

    v_efeito_conclusao_antes := v_efeito;
    v_estado_antes := v_estado;
    v_versao_antes := v_versao_aplicada;
    v_pontuada_anterior := NULL;
    SELECT tp.resultado INTO v_pontuada_anterior
      FROM public.tarefa_pontuada tp
     WHERE tp.origem = v_sistema AND tp.tarefa_id = v_task.id::text;
    v_pontuada_resultado_antes := COALESCE(v_pontuada_anterior, v_pontuada_resultado_antes);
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
                              NULLIF(p_dados ->> 'prazo', '')::timestamptz, now());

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
    SELECT tp.resultado INTO v_pontuada_resultado_antes
      FROM public.tarefa_pontuada tp
     WHERE tp.origem = v_sistema AND tp.tarefa_id = v_task.id::text;
    INSERT INTO public.tarefa_pontuada (
      evento_id, origem, tarefa_id, tarefa_dono_id, external_task_id, user_id,
      concluida_em, xp, coins, resultado, motivo
    ) VALUES (
      p_evento_id, v_sistema, v_task.id::text, v_dono, v_task.id, v_user,
      COALESCE(v_conclusao, now()), v_pontuada_xp, v_pontuada_coins,
      v_pontuada_resultado, v_pontuada_motivo
    )
    ON CONFLICT DO NOTHING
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
      v_efeito := v_efeito_antes;
      v_estado := v_estado_antes;
      v_versao_aplicada := v_versao_antes;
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
  IF v_pontuada_resultado = 'nao_pontuado' AND v_pontuada_motivo IN ('sem_responsavel', 'sem_regra') THEN
    DELETE FROM public.tarefa_evento_estado
     WHERE tarefa_dono_id = v_dono
       AND ultimo_evento_id = p_evento_id
       AND versao_aplicada = v_versao;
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
    DELETE FROM public.tarefa_evento_estado
     WHERE tarefa_dono_id = v_dono
       AND ultimo_evento_id = p_evento_id
       AND versao_aplicada = v_versao;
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
