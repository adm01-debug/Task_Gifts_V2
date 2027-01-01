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
