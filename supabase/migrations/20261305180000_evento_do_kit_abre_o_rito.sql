-- E456: o evento do kit abre e devolve o rito do atraso.
--
-- Ate aqui o receptor (`20261294000000`) so descontava XP no `tarefa.atrasada`:
-- o dossie do rito (`atraso_pendente_do_gestor`) nunca nascia pelo caminho real
-- do kit, e o `tarefa.reaberta` nao devolvia a perda proposta. Esta migration
-- liga os dois sem mexer na conta de XP que ja roda em producao.
--
-- Regras:
--   tarefa.atrasada   abre/atualiza o dossie (`abrir_atraso_do_gestor`). Se o
--                     dossie ainda esta em `proposta` e ainda nao ouviu ninguem,
--                     a pessoa esta vendo a proposta: marca `manifestado_em`
--                     (o sistema contou o atraso pelo evento), senao a regra de
--                     ouvida travaria a decisao do proprio gestor. Dossie ja
--                     em ouvida/decidido nao e tocado.
--   tarefa.reaberta   devolve a perda proposta e ainda nao decidida daquela
--                     tarefa (`estornar_perda_do_atraso`). Dossie decidido
--                     fica como esta: decisao de grau nao se desfaz por evento.
-- Falha aqui nao derruba o evento: o efeito do XP ja foi aplicado e volta no
-- JSON o motivo (`rito_erro`).

BEGIN;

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
  v_rito jsonb;
  v_atraso_id uuid;
  v_dano smallint := 0;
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

    -- Rito (E456): o atraso medido pelo kit abre/atualiza o dossie. Sem
    -- responsavel nao ha de quem cobrar, entao o dossie nao nasce.
    IF v_origem_efetiva <> 'propria' AND v_user IS NOT NULL THEN
      BEGIN
        v_rito := public.abrir_atraso_do_gestor(
          v_sistema, COALESCE(NULLIF(v_task.external_system, ''), 'promo-tarefas'),
          v_dono, v_user, v_titulo, COALESCE(v_horas, 0), 0::smallint, 'medido');
        v_atraso_id := NULLIF(v_rito ->> 'id', '')::uuid;
        -- O sistema contou o atraso pelo evento: a pessoa esta vendo a
        -- proposta. Sem isso a trava de ouvida barraria a decisao do gestor
        -- (ninguem se manifestou porque ninguem perguntou). Dossie em ouvida
        -- (a pessoa ja respondeu) ou decidido nao e tocado.
        UPDATE public.atraso_pendente_do_gestor a
           SET manifestado_em = now(),
               sem_manifestacao = true,
               etapa_do_rito = 'ouvida',
               ouvir_ate = COALESCE(a.ouvir_ate, now() + make_interval(days => GREATEST(0,
                             COALESCE((public.regra_de_pontos_em_vigor() ->> 'dias_ouvir')::integer, 2))))
         WHERE a.id = v_atraso_id
           AND a.etapa_do_rito = 'proposta'
           AND a.manifestado_em IS NULL;
        v_efeito := v_efeito || jsonb_build_object('rito_atraso_id', v_atraso_id,
                                                   'rito_etapa', (SELECT a.etapa_do_rito
                                                                    FROM public.atraso_pendente_do_gestor a
                                                                   WHERE a.id = v_atraso_id));
      EXCEPTION WHEN OTHERS THEN
        -- O XP ja foi aplicado: falha do rito vira aviso no efeito, nunca
        -- derruba o evento nem deixa a inbox pendente.
        v_efeito := v_efeito || jsonb_build_object('rito_erro', SQLERRM);
      END;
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

    IF v_origem_efetiva = 'propria' THEN
      UPDATE public.external_tasks et
         SET status = 'done',
             completed_at = COALESCE((NULLIF(p_dados ->> 'concluida_em', '')::timestamptz), now()),
             tarefa_dono_id = v_dono, versao_dono = v_versao,
             last_event = p_tipo, last_evento_id = p_evento_id, updated_at = now()
       WHERE et.id = v_task.id;
      v_efeito := v_efeito || jsonb_build_object('pontuou', false, 'motivo', 'origem_propria');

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

      v_efeito := v_efeito || jsonb_build_object(
        'pontuou', true,
        'xp_earned', COALESCE((v_grant ->> 'amount')::integer, 0),
        'early_bonus', v_bonus,
        'coins_earned', v_coins,
        'late_hours', COALESCE(v_horas, 0),
        'is_late', COALESCE(v_horas, 0) > 0,
        'already', COALESCE((v_grant ->> 'already')::boolean, false));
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
    -- Rito (E456): a tarefa voltou, entao a perda proposta e ainda nao
    -- decidida daquele dossie sai. Dossie decidido fica: decisao de grau nao
    -- se desfaz por evento, so por contestacao.
    IF v_task.tarefa_dono_id IS NOT NULL AND p_tipo = 'tarefa.reaberta' THEN
      BEGIN
        FOR v_atraso_id IN
          SELECT a.id FROM public.atraso_pendente_do_gestor a
           WHERE a.sistema = COALESCE(NULLIF(v_task.external_system, ''), 'promo-tarefas')
             AND a.tarefa_dono_id = v_task.tarefa_dono_id
             AND a.etapa_do_rito IN ('proposta', 'ouvida', 'confirmacao')
        LOOP
          v_rito := public.estornar_perda_do_atraso(
            v_atraso_id, 'tarefa reaberta pelo dono', v_user, 'automatica');
          v_efeito := v_efeito || jsonb_build_object('rito_estorno_id', v_atraso_id,
                                                     'rito_resultado', v_rito->>'etapa');
        END LOOP;
      EXCEPTION WHEN OTHERS THEN
        v_efeito := v_efeito || jsonb_build_object('rito_erro', SQLERRM);
      END;
    END IF;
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

  -- Efeito sem responsavel: a trilha fica no inbox, mas o evento e marcado
  -- como RECUSADO (volta a valer se o colaborador for vinculado e o dono
  -- reemitir) e a linha nao avanca de versao, para a conclusao nao virar
  -- `fora_de_ordem` depois do vinculo.
  IF COALESCE((v_efeito ->> 'sem_responsavel')::boolean, false) THEN
    DELETE FROM public.tarefa_evento_estado e
     WHERE e.tarefa_dono_id = v_dono
       AND e.ultimo_evento_id = p_evento_id
       AND e.versao_aplicada = v_versao;
    UPDATE public.evento_inbox
       SET processado_em = NULL, efeito = v_efeito
     WHERE evento_id = p_evento_id;
    RETURN jsonb_build_object('aplicado', false, 'motivo', 'sem_responsavel') || v_efeito;
  END IF;

  RETURN jsonb_build_object('aplicado', true, 'motivo', 'aplicado') || v_efeito;
END;
END;
$fn$;

COMMENT ON FUNCTION public.aplicar_evento_tarefa(uuid, text, text, timestamptz, jsonb, jsonb) IS
  'Aplica um evento tarefa.* do kit promo-tarefas: inbox por evento_id, ordem por versao_dono, penalidade diaria de atraso, estorno por lancamento e o rito do atraso (abre no atrasada, devolve a perda proposta no reaberta).';

REVOKE ALL ON FUNCTION public.aplicar_evento_tarefa(uuid, text, text, timestamptz, jsonb, jsonb)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.aplicar_evento_tarefa(uuid, text, text, timestamptz, jsonb, jsonb)
  TO service_role;

COMMIT;