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
