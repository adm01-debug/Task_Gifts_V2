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
