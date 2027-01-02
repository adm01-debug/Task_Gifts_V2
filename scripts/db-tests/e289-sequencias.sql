-- E289: todas as sequencias de ate 4 avisos da mesma tarefa, com as invariantes
-- conferidas depois de cada aviso. So em banco descartavel com a migration
-- aplicada. Nao grava nada: tudo volta atras no fim.
\set QUIET on
\set ON_ERROR_STOP on
BEGIN;
-- so para o ensaio nao ficar lento (a transacao e longa); desfeito no ROLLBACK.
CREATE INDEX ON public.economy_grants (source_id);
CREATE INDEX ON public.tarefa_pontuada (tarefa_dono_id);
CREATE INDEX ON public.evento_inbox ((ids ->> 'tarefa_dono_id'));
DO $prepara$
BEGIN
  IF to_regclass('auth.users') IS NOT NULL THEN
    INSERT INTO auth.users (id, email)
    VALUES ('44444444-4444-4444-4444-444444444444', 'seq@promo.test') ON CONFLICT (id) DO NOTHING;
  END IF;
  INSERT INTO public.profiles (id, email, display_name)
  VALUES ('44444444-4444-4444-4444-444444444444', 'seq@promo.test', 'Seq')
  ON CONFLICT (id) DO UPDATE SET xp = 0, coins = 0, quests_completed = 0;
  INSERT INTO public.colaborador_vinculo (dp_colaborador_id, user_id, email, vinculado_por)
  VALUES ('e0000000-0000-0000-0000-000000000001', '44444444-4444-4444-4444-444444444444',
          'seq@promo.test', '44444444-4444-4444-4444-444444444444');
  INSERT INTO public.tarefa_pontuacao_config (id) VALUES (true) ON CONFLICT (id) DO NOTHING;
  UPDATE public.tarefa_pontuacao_config
     SET bonus_antecipacao_percent = 10, percentual_xp_em_atraso = 100,
         percentual_moedas_em_atraso = 50 WHERE id;
END
$prepara$;

DO $sequencias$
DECLARE
  -- criada, conclusao (valida, so moedas, sem regra, fora do limite, sem
  -- responsavel), reaberta, cancelada, acerto+reemissao, repetido, conclusao e
  -- reabertura fora de ordem.
  s_todos text[] := ARRAY['criada','ok','moedas','semregra','fora','semresp',
                          'reaberta','cancelada','R','D','Oconc','Oreab'];
  c_user constant uuid := '44444444-4444-4444-4444-444444444444';
  c_colab constant uuid := 'e0000000-0000-0000-0000-000000000001';
  c_sem constant uuid := 'e0000000-0000-0000-0000-000000000002';
  k int := 12;
  v_dono uuid;
  seq text[]; passos text[]; s text; tipo text; nome text;
  n int; len int; i int; x int;
  rodadas int := 0; puladas int := 0; violadas int := 0; literal int := 0;
  por_regra jsonb := '{}'; exemplos jsonb := '{}';
  erros text[]; tem_literal boolean; valida boolean;
  nv int; v int; m_v int; m_t text; m_user boolean; m_estornado boolean;
  ult_ids jsonb; ult_dados jsonb; ult_ev uuid; ult_tipo text;
  conc_v int; conc_ids jsonb;
  ev uuid; ids jsonb; dados jsonb; r jsonb;
  xp0 int; co0 int; xp1 int; co1 int; vivo0 int; vivo1 int;
  repetido boolean; velho boolean; resolve boolean; regra boolean; espera boolean; pagou boolean;
  ant_g uuid[]; ant_p uuid[]; ant_t uuid[]; ant_i uuid[]; e text;
BEGIN
  FOR len IN 1..4 LOOP
    RAISE NOTICE 'rodando sequencias de % aviso(s)', len;
    FOR n IN 0..(k ^ len)::int - 1 LOOP
      seq := ARRAY[]::text[]; x := n;
      FOR i IN 1..len LOOP seq := seq || s_todos[(x % k) + 1]; x := x / k; END LOOP;
      -- ao fim de toda sequencia com conclusao: acerta a regra e reemite 2x.
      passos := seq;
      IF seq && ARRAY['ok','moedas','semregra','fora','semresp'] THEN passos := seq || ARRAY['R','R']; END IF;
      erros := ARRAY[]::text[]; tem_literal := false; valida := true;
      nv := 0; m_v := NULL; m_t := NULL; m_user := false; m_estornado := false;
      ult_ev := NULL; conc_v := NULL;
      v_dono := gen_random_uuid();
      BEGIN
        FOREACH s IN ARRAY passos LOOP
          IF (s = 'R' AND conc_v IS NULL) OR (s IN ('D','Oconc','Oreab') AND ult_ev IS NULL) THEN
            valida := false; EXIT;
          END IF;
          UPDATE public.tarefa_pontuacao_config SET xp_padrao = 50, coins_padrao = 25 WHERE id;
          repetido := s = 'D';
          ids := jsonb_build_object('tarefa_dono_id', v_dono);
          ev := gen_random_uuid();
          IF s = 'D' THEN
            ids := ult_ids; dados := ult_dados; ev := ult_ev; tipo := ult_tipo;
            v := (dados ->> 'versao_dono')::int;
          ELSE
            IF s = 'R' THEN
              tipo := 'tarefa.concluida'; v := conc_v; ids := conc_ids;
              IF ids ->> 'dp_colaborador_id' = c_sem::text THEN
                INSERT INTO public.colaborador_vinculo (dp_colaborador_id, user_id, email, vinculado_por)
                VALUES (c_sem, c_user, 'seq2@promo.test', c_user) ON CONFLICT DO NOTHING;
              END IF;
            ELSIF s IN ('Oconc','Oreab') THEN
              tipo := CASE s WHEN 'Oconc' THEN 'tarefa.concluida' ELSE 'tarefa.reaberta' END;
              v := GREATEST(COALESCE(m_v, nv) - 1, 0);
              IF s = 'Oconc' THEN ids := ids || jsonb_build_object('dp_colaborador_id', c_colab); END IF;
            ELSE
              nv := nv + 1; v := nv;
              tipo := CASE s WHEN 'criada' THEN 'tarefa.criada' WHEN 'reaberta' THEN 'tarefa.reaberta'
                             WHEN 'cancelada' THEN 'tarefa.cancelada' ELSE 'tarefa.concluida' END;
              IF tipo IN ('tarefa.criada','tarefa.concluida') THEN
                ids := ids || jsonb_build_object('dp_colaborador_id',
                         CASE s WHEN 'semresp' THEN c_sem ELSE c_colab END);
              END IF;
              IF s = 'moedas' THEN UPDATE public.tarefa_pontuacao_config SET xp_padrao = 0 WHERE id; END IF;
              IF s = 'semregra' THEN UPDATE public.tarefa_pontuacao_config SET xp_padrao = 0, coins_padrao = 0 WHERE id; END IF;
              IF s = 'fora' THEN UPDATE public.tarefa_pontuacao_config SET xp_padrao = 10000 WHERE id; END IF;
              IF tipo = 'tarefa.concluida' THEN conc_v := v; conc_ids := ids; END IF;
            END IF;
            dados := jsonb_build_object('sistema_dono', 'promo-tarefas', 'versao_dono', v,
                                        'origem', 'regra', 'concluida_em', now());
          END IF;

          SELECT xp, coins INTO xp0, co0 FROM public.profiles WHERE id = c_user;
          SELECT count(*) INTO vivo0 FROM public.economy_grants g
           WHERE g.user_id = c_user AND g.revoked_at IS NULL AND g.amount > 0;
          SELECT array_agg(id) INTO ant_g FROM public.economy_grants WHERE user_id = c_user;
          SELECT array_agg(id) INTO ant_p FROM public.tarefa_pontuada WHERE tarefa_dono_id = v_dono;
          SELECT array_agg(id) INTO ant_t FROM public.external_tasks WHERE tarefa_dono_id = v_dono;
          SELECT array_agg(ei.evento_id) INTO ant_i FROM public.evento_inbox ei WHERE ei.ids ->> 'tarefa_dono_id' = v_dono::text;

          velho := NOT repetido AND m_v IS NOT NULL AND (v < m_v OR (tipo = 'tarefa.concluida' AND v <= m_v
                   AND m_t IN ('tarefa.concluida','tarefa.cancelada')));
          resolve := m_user OR ids ->> 'dp_colaborador_id' = c_colab::text
                     OR (s = 'R' AND ids ->> 'dp_colaborador_id' = c_sem::text)
                     OR EXISTS (SELECT 1 FROM public.colaborador_vinculo cv
                                 WHERE cv.dp_colaborador_id = NULLIF(ids ->> 'dp_colaborador_id', '')::uuid);
          SELECT xp_padrao BETWEEN 0 AND 9000 AND (xp_padrao > 0 OR coins_padrao > 0)
            INTO regra FROM public.tarefa_pontuacao_config WHERE id;
          espera := NOT repetido AND NOT velho AND tipo = 'tarefa.concluida' AND resolve AND regra AND vivo0 = 0;

          r := public.aplicar_evento_tarefa(ev, tipo, 'promo-tarefas', now(), ids, dados);

          ult_ids := ids; ult_dados := dados; ult_ev := ev; ult_tipo := tipo;
          IF NOT repetido AND NOT velho THEN
            IF tipo <> 'tarefa.concluida' THEN
              m_v := GREATEST(COALESCE(m_v, v), v); m_t := tipo;
              IF tipo IN ('tarefa.reaberta','tarefa.cancelada') THEN m_estornado := true; END IF;
            ELSE
              m_estornado := false;
              IF (resolve AND regra) OR vivo0 > 0 THEN m_v := GREATEST(COALESCE(m_v, v), v); m_t := tipo; END IF;
            END IF;
            IF tipo IN ('tarefa.criada','tarefa.concluida') AND resolve THEN m_user := true; END IF;
          END IF;

          SELECT xp, coins INTO xp1, co1 FROM public.profiles WHERE id = c_user;
          SELECT count(*) INTO vivo1 FROM public.economy_grants g
           WHERE g.user_id = c_user AND g.revoked_at IS NULL AND g.amount > 0;
          pagou := (xp1 + co1) > (xp0 + co0);

          IF xp1 <> (SELECT COALESCE(sum(amount), 0) FROM public.economy_grants
                      WHERE user_id = c_user AND credit = 'xp' AND revoked_at IS NULL)
             OR co1 <> (SELECT COALESCE(sum(amount), 0) FROM public.economy_grants
                         WHERE user_id = c_user AND credit = 'coins' AND revoked_at IS NULL) THEN
            erros := erros || 'saldo'::text;
          END IF;
          IF EXISTS (SELECT 1 FROM public.economy_grants WHERE user_id = c_user AND revoked_at IS NULL
                      AND amount > 0 GROUP BY credit HAVING count(*) > 1) THEN
            erros := erros || 'dois_creditos'::text;
          END IF;
          IF vivo1 = 0 AND EXISTS (SELECT 1 FROM public.tarefa_pontuada
                                    WHERE tarefa_dono_id = v_dono AND resultado = 'pontuado') THEN
            tem_literal := true;
            -- so vale como historico enquanto o ultimo fato e reabertura/cancelamento.
            IF NOT m_estornado THEN erros := erros || 'pontuado_sem_credito'::text; END IF;
          END IF;
          IF COALESCE((r ->> 'pontuou')::boolean, false) <> pagou THEN
            erros := erros || 'resposta_pontuou'::text;
          ELSIF pagou AND (COALESCE((r ->> 'xp_earned')::int, 0) <> xp1 - xp0
                           OR COALESCE((r ->> 'coins_earned')::int, 0) <> co1 - co0) THEN
            erros := erros || 'resposta_valores'::text;
          END IF;
          IF pagou <> espera THEN
            erros := erros || CASE WHEN espera THEN 'nao_pagou' ELSE 'pagou_indevido' END;
          END IF;
          IF (SELECT count(*) FROM public.economy_grants WHERE id = ANY (ant_g)) <> COALESCE(cardinality(ant_g), 0)
             OR (SELECT count(*) FROM public.tarefa_pontuada WHERE id = ANY (ant_p)) <> COALESCE(cardinality(ant_p), 0)
             OR (SELECT count(*) FROM public.external_tasks WHERE id = ANY (ant_t)) <> COALESCE(cardinality(ant_t), 0)
             OR (SELECT count(*) FROM public.evento_inbox WHERE evento_id = ANY (ant_i)) <> COALESCE(cardinality(ant_i), 0) THEN
            erros := erros || 'apagou'::text;
          END IF;
        END LOOP;
        RAISE EXCEPTION USING ERRCODE = 'E2890';
      EXCEPTION
        WHEN SQLSTATE 'E2890' THEN NULL;
        WHEN OTHERS THEN erros := erros || ('erro: ' || SQLERRM);
      END;
      IF NOT valida AND cardinality(erros) = 0 THEN puladas := puladas + 1; CONTINUE; END IF;
      rodadas := rodadas + 1;
      IF tem_literal THEN literal := literal + 1; END IF;
      IF cardinality(erros) > 0 THEN
        violadas := violadas + 1;
        FOR e IN SELECT DISTINCT u FROM unnest(erros) u LOOP
          por_regra := jsonb_set(por_regra, ARRAY[e], to_jsonb(COALESCE((por_regra ->> e)::int, 0) + 1));
          IF NOT exemplos ? e THEN exemplos := exemplos || jsonb_build_object(e, array_to_string(seq, '>')); END IF;
        END LOOP;
      END IF;
    END LOOP;
  END LOOP;
  RAISE NOTICE 'sequencias rodadas: % | puladas (sem aviso anterior): % | violadas: %', rodadas, puladas, violadas;
  RAISE NOTICE 'por invariante: %', por_regra;
  RAISE NOTICE 'primeiro exemplo: %', exemplos;
  RAISE NOTICE 'historico: sequencias com registro pontuado ja estornado por reabertura/cancelamento: %', literal;
  IF violadas > 0 THEN RAISE EXCEPTION 'E289 sequencias: % violadas', violadas; END IF;
END
$sequencias$;
ROLLBACK;
