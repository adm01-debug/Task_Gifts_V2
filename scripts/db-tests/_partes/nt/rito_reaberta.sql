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
