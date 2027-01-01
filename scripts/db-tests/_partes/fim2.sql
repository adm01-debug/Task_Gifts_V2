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
