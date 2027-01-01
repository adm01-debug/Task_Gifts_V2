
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
