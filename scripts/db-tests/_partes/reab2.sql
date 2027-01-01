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
