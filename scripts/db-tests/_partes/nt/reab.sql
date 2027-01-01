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

