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
