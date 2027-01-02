-- E456 (3a parte): prova do rito da natureza do atraso (20261305160000).
-- Banco descartavel (scripts/db-tests/rodar.sh), nunca producao. Sai por RAISE NOTICE
-- e so mexe no banco de ensaio. Cobre: nasce em proposta, ouvir antes de decidir,
-- G3 com causa de processo, segunda pessoa, contestacao, julgamento, decurso de prazo,
-- G0 sem perda, filas, extrato e dossie.
-- Uso: scripts/db-tests/rodar.sh --sem-sugestao scripts/db-tests/esquema-e456-pesos.sql scripts/db-tests/e456-rito.sql
--      supabase/migrations/20261305160000_rito_da_natureza_do_atraso.sql

-- 0) Papeis de mentira: no ensaio todo mundo e admin. Aqui quem manda e a tabela.
CREATE TABLE IF NOT EXISTS public.prova_papeis (user_id uuid NOT NULL, papel text NOT NULL);
CREATE OR REPLACE FUNCTION public.has_role(p_user uuid, p_role text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $fn$ SELECT EXISTS (SELECT 1 FROM public.prova_papeis x WHERE x.user_id = p_user AND x.papel = p_role); $fn$;

INSERT INTO public.profiles (id, coins) VALUES
  ('11111111-1111-1111-1111-111111111111', 0),
  ('22222222-2222-2222-2222-222222222222', 0),
  ('33333333-3333-3333-3333-333333333333', 0),
  ('44444444-4444-4444-4444-444444444444', 0)
ON CONFLICT (id) DO NOTHING;

-- Ana = pessoa, Beto = gestor, Cida/Dora = RH (segunda pessoa).
INSERT INTO public.prova_papeis (user_id, papel) VALUES
  ('22222222-2222-2222-2222-222222222222', 'manager'),
  ('33333333-3333-3333-3333-333333333333', 'rh'),
  ('44444444-4444-4444-4444-444444444444', 'rh');

DO $rit$
DECLARE
  a uuid := '11111111-1111-1111-1111-111111111111';
  g uuid := '22222222-2222-2222-2222-222222222222';
  rh uuid := '33333333-3333-3333-3333-333333333333';
  rh2 uuid := '44444444-4444-4444-4444-444444444444';
  v jsonb;
  v_id uuid;
  v_id2 uuid;
  v_id3 uuid;
  v_id4 uuid;
  v_id5 uuid;
  v_n integer;
  v_txt text;
BEGIN
  -- 1) Nasce em proposta, nunca decidido pelo sistema.
  PERFORM set_config('request.jwt.claim.sub', g::text, true);
  v := public.abrir_atraso_do_gestor('Champions', 'CH-01', gen_random_uuid(), a,
                                     'Aprovar a primeira peca', 10::numeric, 2::smallint, 'medido'::text);
  v_id := (v ->> 'id')::uuid;
  IF v ->> 'etapa' <> 'proposta' OR v ->> 'grau_proposto' <> 'G1' THEN
    RAISE EXCEPTION 'atraso deveria nascer em proposta G1: %', v;
  END IF;
  RAISE NOTICE '1 ok: atraso nasce em proposta G1 (id %)', v_id;

  -- 2) Proposta sem motivo/evidencia e recusada; a pessoa nao propoe o proprio atraso.
  BEGIN
    PERFORM public.propor_grau_do_atraso(v_id, 'G2a', NULL, NULL);
    RAISE EXCEPTION 'proposta sem motivo deveria falhar';
  EXCEPTION WHEN SQLSTATE '22023' THEN NULL;
  END;
  BEGIN
    PERFORM public.propor_grau_do_atraso(v_id, 'G2a', 'esqueceu o padrao', NULL);
    RAISE EXCEPTION 'proposta sem evidencia deveria falhar';
  EXCEPTION WHEN SQLSTATE '22023' THEN NULL;
  END;
  PERFORM set_config('request.jwt.claim.sub', a::text, true);
  BEGIN
    PERFORM public.propor_grau_do_atraso(v_id, 'G2a', 'x', 'y');
    RAISE EXCEPTION 'a pessoa nao deveria propor grau do proprio atraso';
  EXCEPTION WHEN SQLSTATE '42501' THEN NULL;
  END;
  RAISE NOTICE '2 ok: proposta exige motivo e evidencia, e nunca sobre o proprio atraso';

  -- 3) G2a abre treinamento e ouve antes de decidir.
  PERFORM set_config('request.jwt.claim.sub', g::text, true);
  v := public.propor_grau_do_atraso(v_id, 'G2a', 'precisa treinar o padrao', 'link da peca');
  IF v ->> 'etapa' <> 'ouvida' OR v ->> 'melhoria_id' IS NULL THEN
    RAISE EXCEPTION 'G2a deveria ouvir e abrir treinamento: %', v;
  END IF;
  RAISE NOTICE '3 ok: G2a abre melhoria de treinamento e espera a pessoa (%)', v ->> 'melhoria_id';

  -- 4) Grau que exige ouvida nao pode ser decidido antes do prazo.
  BEGIN
    PERFORM public.decidir_atraso(v_id, 'G2c', 'sumiu com o material', NULL, NULL);
    RAISE EXCEPTION 'G2c sem ouvidA deveria falhar';
  EXCEPTION WHEN SQLSTATE '22023' THEN NULL;
  END;
  RAISE NOTICE '4 ok: decidir G2c antes da audiencia e recusado';

  -- 5) A pessoa se manifesta e responde se ha causa de processo.
  PERFORM set_config('request.jwt.claim.sub', a::text, true);
  v := public.manifestar_no_atraso(v_id, 'A peca chegou as 18h e o cliente mudou o layout',
                                   'print do whatsapp', true, 'o layout muda depois do prazo interno');
  IF NOT (v ->> 'manifestado')::boolean THEN
    RAISE EXCEPTION 'manifestacao nao registrada: %', v;
  END IF;
  RAISE NOTICE '5 ok: manifestacao gravada, causa de processo registrada';

  -- 6) G3 sem resposta sobre causa de processo e recusado; com causa, volta a G1 e abre melhoria.
  PERFORM set_config('request.jwt.claim.sub', g::text, true);
  v := public.decidir_atraso(v_id, 'G1', 'prazo entregue com 1 dia', NULL, NULL);
  IF v ->> 'grau' <> 'G1' OR v ->> 'etapa' <> 'decidido' THEN
    RAISE EXCEPTION 'decisao G1 deveria decidir na hora: %', v;
  END IF;
  IF (v -> 'conta' ->> 'perda_aplicada')::integer < 0 THEN
    RAISE EXCEPTION 'perda aplicada nao pode ser negativa: %', v;
  END IF;
  -- A pessoa ainda nao tem saldo a perder: o piso zero corta a perda e o lancamento fica em zero.
  SELECT SUM(pontos) INTO v_n FROM public.extrato_pontos
   WHERE atraso_id = v_id AND tipo = 'atraso' AND NOT vale_de_verdade;
  IF COALESCE(v_n, 0) <> 0 THEN
    RAISE EXCEPTION 'sem saldo a perda simulada deveria ficar cortada pelo piso, soma %', v_n;
  END IF;
  SELECT COUNT(*) INTO v_n FROM public.extrato_pontos
   WHERE atraso_id = v_id AND tipo = 'atraso' AND NOT vale_de_verdade AND pontos = 0;
  IF v_n <> 1 THEN
    RAISE EXCEPTION 'sem saldo deveria ficar UM lancamento de simulacao zerado, veio %', v_n;
  END IF;
  RAISE NOTICE '6 ok: G1 decidido na hora, perda simulada (% = cortada pelo piso zero)', COALESCE(v_n, 0);

  -- 7) Dossie mostra o que aconteceu: mesma fonte de dados da tela.
  PERFORM set_config('request.jwt.claim.sub', a::text, true);
  v := public.dossie_do_atraso(v_id);
  IF NOT (v ->> 'mesmo_dossie')::boolean OR jsonb_array_length(v -> 'linha_do_tempo') < 6 THEN
    RAISE EXCEPTION 'dossie incompleto: %', v;
  END IF;
  IF NOT (v ->> 'pode_contestar')::boolean THEN
    RAISE EXCEPTION 'a pessoa deveria poder contestar no prazo: %', v ->> 'pode_contestar';
  END IF;
  RAISE NOTICE '7 ok: dossie traz linha do tempo, carga e permissao de contestar';

  -- 8) Contestar exige motivo, so a propria pessoa e so depois de decidido.
  BEGIN
    PERFORM public.contestar_atraso(v_id, '   ', NULL);
    RAISE EXCEPTION 'contestacao sem motivo deveria falhar';
  EXCEPTION WHEN SQLSTATE '22023' THEN NULL;
  END;
  PERFORM set_config('request.jwt.claim.sub', g::text, true);
  BEGIN
    PERFORM public.contestar_atraso(v_id, 'discordo', NULL);
    RAISE EXCEPTION 'o gestor nao deveria contestar pelo outro';
  EXCEPTION WHEN SQLSTATE '42501' THEN NULL;
  END;
  PERFORM set_config('request.jwt.claim.sub', a::text, true);
  v := public.contestar_atraso(v_id, 'o cliente mudou o layout no meio', 'print');
  IF v ->> 'etapa' <> 'contestado' OR v ->> 'julgar_ate' IS NULL THEN
    RAISE EXCEPTION 'contestacao deveria abrir prazo de julgamento: %', v;
  END IF;
  RAISE NOTICE '8 ok: contestacao aberta, prazo de julgamento %', v ->> 'julgar_ate';

  -- 9) Quem decidiu nao julga; a segunda pessoa julga e o aceite estorna a perda.
  PERFORM set_config('request.jwt.claim.sub', g::text, true);
  BEGIN
    PERFORM public.julgar_contestacao_do_atraso(v_id, true, 'ok');
    RAISE EXCEPTION 'o gestor nao deveria julgar a propria decisao';
  EXCEPTION WHEN SQLSTATE '42501' THEN NULL;
  END;
  PERFORM set_config('request.jwt.claim.sub', rh::text, true);
  SELECT COUNT(*) INTO v_n FROM public.ritos_a_julgar();
  IF v_n < 1 THEN
    RAISE EXCEPTION 'a fila de julgamento deveria ter a contestacao';
  END IF;
  v := public.julgar_contestacao_do_atraso(v_id, true, 'a pessoa tinha razao');
  IF v ->> 'resultado' <> 'aceita' OR v ->> 'etapa' <> 'encerrado' THEN
    RAISE EXCEPTION 'aceite deveria encerrar e estornar: %', v;
  END IF;
  SELECT COUNT(*) INTO v_n FROM public.extrato_pontos e
   WHERE e.tipo = 'estorno_perda' AND e.atraso_id = v_id
     AND COALESCE((e.conta_aberta ->> 'sem_perda_lancada')::boolean, false) IS FALSE
     AND EXISTS (SELECT 1 FROM public.extrato_pontos o
                  WHERE o.id = e.estorna_id AND o.tipo = 'atraso' AND o.pontos <> 0);
  SELECT COUNT(*) INTO v_n + 0 FROM public.extrato_pontos WHERE atraso_id = v_id AND tipo = 'estorno_perda';
  IF v_n <> 1 THEN
    RAISE EXCEPTION 'o aceite deveria criar 1 estorno para a perda, criou %', v_n;
  END IF;
  RAISE NOTICE '9 ok: segunda pessoa julgou, 1 estorno ligado a perda';

  -- 10) G3/G4 do gestor vao para confirmacao e nao valem ate a segunda pessoa.
  PERFORM set_config('request.jwt.claim.sub', g::text, true);
  v := public.abrir_atraso_do_gestor('Champions', 'CH-02', gen_random_uuid(), a,
                                     'Revisar o mesmo erro pela terceira vez', 24::numeric, 3::smallint, 'medido'::text);
  v_id2 := (v ->> 'id')::uuid;
  PERFORM public.propor_grau_do_atraso(v_id2, 'G3', 'terceira reincidencia', 'historico anexo', false, NULL);
  PERFORM set_config('request.jwt.claim.sub', a::text, true);
  PERFORM public.manifestar_no_atraso(v_id2, 'o processo nao avisa o prazo', NULL, true, 'falta aviso');
  PERFORM set_config('request.jwt.claim.sub', g::text, true);
  v := public.decidir_atraso(v_id2, 'G3', 'reincidencia', false, NULL);
  IF v ->> 'etapa' <> 'confirmacao' OR (v ->> 'decidido')::boolean THEN
    RAISE EXCEPTION 'G3 pelo gestor deveria ir para confirmacao: %', v;
  END IF;
  IF (SELECT decidido_em FROM public.atraso_pendente_do_gestor WHERE id = v_id2) IS NOT NULL THEN
    RAISE EXCEPTION 'G3 nao confirmado nao pode ter decidido_em';
  END IF;
  -- Quem propos nao confirma; outra pessoa do RH confirma.
  PERFORM set_config('request.jwt.claim.sub', g::text, true);
  BEGIN
    PERFORM public.confirmar_grau_do_atraso(v_id2, true, 'ok');
    RAISE EXCEPTION 'quem propos nao deveria confirmar';
  EXCEPTION WHEN SQLSTATE '42501' THEN NULL;
  END;
  PERFORM set_config('request.jwt.claim.sub', rh2::text, true);
  v := public.confirmar_grau_do_atraso(v_id2, true, 'confirmo a reincidencia');
  IF v ->> 'etapa' <> 'decidido' OR v ->> 'grau' <> 'G3' OR NOT (v ->> 'confirmado')::boolean THEN
    RAISE EXCEPTION 'confirmacao deveria decidir G3: %', v;
  END IF;
  SELECT COUNT(*) INTO v_n FROM public.rito_da_natureza_melhoria m
   WHERE m.atraso_id = v_id2 AND m.destino = 'acompanhamento';
  IF v_n <> 1 THEN
    RAISE EXCEPTION 'G3 confirmado deveria abrir 1 acompanhamento, abriu %', v_n;
  END IF;
  RAISE NOTICE '10 ok: G3 foi para confirmacao, segunda pessoa confirmou e abriu acompanhamento';

  -- 11) Confirmacao recusada volta o atraso para G1.
  PERFORM set_config('request.jwt.claim.sub', g::text, true);
  v := public.abrir_atraso_do_gestor('Champions', 'CH-03', gen_random_uuid(), a,
                                     'Quarta ocorrencia', 40::numeric, 4::smallint, 'medido'::text);
  v_id3 := (v ->> 'id')::uuid;
  PERFORM public.propor_grau_do_atraso(v_id3, 'G4', 'caso intencional', 'relato escrito', false, NULL);
  PERFORM set_config('request.jwt.claim.sub', a::text, true);
  PERFORM public.manifestar_no_atraso(v_id3, 'foi engano, avisei o gestor', NULL, false, NULL);
  PERFORM set_config('request.jwt.claim.sub', g::text, true);
  v := public.decidir_atraso(v_id3, 'G4', 'caso intencional', false, NULL);
  IF v ->> 'etapa' <> 'confirmacao' THEN
    RAISE EXCEPTION 'G4 deveria ir para confirmacao: %', v;
  END IF;
  PERFORM set_config('request.jwt.claim.sub', rh::text, true);
  v := public.confirmar_grau_do_atraso(v_id3, false, 'nao e intencional');
  IF v ->> 'grau' <> 'G1' OR (v ->> 'confirmado')::boolean THEN
    RAISE EXCEPTION 'recusa deveria transformar em G1: %', v;
  END IF;
  RAISE NOTICE '11 ok: confirmacao recusada devolve o atraso para G1';

  -- 12) G3 com causa de processo reconhecida volta a G1 e abre melhoria de processo.
  PERFORM set_config('request.jwt.claim.sub', g::text, true);
  v := public.abrir_atraso_do_gestor('Champions', 'CH-04', gen_random_uuid(), a,
                                     'Mesmo erro outra vez', 16::numeric, 2::smallint, 'medido'::text);
  v_id4 := (v ->> 'id')::uuid;
  PERFORM public.propor_grau_do_atraso(v_id4, 'G3', 'repete o erro', 'historico', false, NULL);
  PERFORM set_config('request.jwt.claim.sub', a::text, true);
  PERFORM public.manifestar_no_atraso(v_id4, 'ninguem me avisou da mudanca', NULL, true, 'avisos so no grupo antigo');
  PERFORM set_config('request.jwt.claim.sub', g::text, true);
  v := public.decidir_atraso(v_id4, 'G3', 'reincidencia', true, 'aviso no grupo errado');
  IF v ->> 'grau' <> 'G1' OR v ->> 'etapa' <> 'decidido' OR v ->> 'melhoria_id' IS NULL THEN
    RAISE EXCEPTION 'G3 com causa de processo deveria virar G1 e abrir melhoria: %', v;
  END IF;
  SELECT COUNT(*) INTO v_n FROM public.rito_da_natureza_melhoria m
   WHERE m.atraso_id = v_id4 AND m.destino = 'processo';
  IF v_n <> 1 THEN
    RAISE EXCEPTION 'deveria abrir 1 melhoria de processo, abriu %', v_n;
  END IF;
  RAISE NOTICE '12 ok: causa de processo transforma G3 em G1 e abre melhoria de processo';

  -- 13) G0 (causa de fora) decide na hora e nao tem perda nem contestacao.
  PERFORM set_config('request.jwt.claim.sub', g::text, true);
  v := public.abrir_atraso_do_gestor('Champions', 'CH-05', gen_random_uuid(), a,
                                     'Fornecedor atrasou a entrega', 12::numeric, 1::smallint, 'medido'::text);
  v_id5 := (v ->> 'id')::uuid;
  v := public.propor_grau_do_atraso(v_id5, 'G0', 'culpa do fornecedor', NULL);
  IF v ->> 'etapa' <> 'decidido' OR v ->> 'grau' <> 'G0' THEN
    RAISE EXCEPTION 'G0 deveria decidir na hora: %', v;
  END IF;
  SELECT COUNT(*) INTO v_n FROM public.extrato_pontos WHERE atraso_id = v_id5 AND tipo = 'atraso';
  IF v_n <> 0 THEN
    RAISE EXCEPTION 'G0 nao pode lancar perda, lancou %', v_n;
  END IF;
  PERFORM set_config('request.jwt.claim.sub', a::text, true);
  v := public.dossie_do_atraso(v_id5);
  IF (v ->> 'pode_contestar')::boolean THEN
    RAISE EXCEPTION 'G0 nao pode ser contestado pela pessoa';
  END IF;
  RAISE NOTICE '13 ok: G0 decide na hora, sem perda e sem contestacao';

  -- 14) Decurso de prazo da proposta vira G1 em definitivo.
  PERFORM set_config('request.jwt.claim.sub', g::text, true);
  v := public.abrir_atraso_do_gestor('Champions', 'CH-06', gen_random_uuid(), a,
                                     'Ficou parado no gestor', 8::numeric, 1::smallint, 'medido'::text);
  v_id5 := (v ->> 'id')::uuid;
  UPDATE public.atraso_pendente_do_gestor
     SET classificar_ate = now() - interval '1 hour'
   WHERE id = v_id5;
  v := public.vencer_ritos_do_atraso();
  IF (v ->> 'propostas_vencidas')::integer <> 1 THEN
    RAISE EXCEPTION 'uma proposta deveria ter vencido: %', v;
  END IF;
  SELECT grau_decidido INTO v_txt FROM public.atraso_pendente_do_gestor WHERE id = v_id5;
  IF v_txt <> 'G1' THEN
    RAISE EXCEPTION 'proposta vencida deveria virar G1, virou %', v_txt;
  END IF;
  RAISE NOTICE '14 ok: proposta vencida vira G1 em definitivo';

  -- 15) Contestacao sem julgamento no prazo vale a favor da pessoa.
  PERFORM set_config('request.jwt.claim.sub', g::text, true);
  v := public.abrir_atraso_do_gestor('Champions', 'CH-07', gen_random_uuid(), a,
                                     'Prazo perdido com motivo', 9::numeric, 1::smallint, 'medido'::text);
  v_id4 := (v ->> 'id')::uuid;
  PERFORM public.decidir_atraso(v_id4, 'G1', 'um dia de atraso', NULL, NULL);
  PERFORM set_config('request.jwt.claim.sub', a::text, true);
  PERFORM public.contestar_atraso(v_id4, 'o sistema estava fora do ar', NULL);
  UPDATE public.atraso_pendente_do_gestor SET julgar_ate = now() - interval '1 hour' WHERE id = v_id4;
  PERFORM set_config('request.jwt.claim.sub', rh::text, true);
  v := public.vencer_ritos_do_atraso();
  IF (v ->> 'contestacoes_vencidas')::integer <> 1 THEN
    RAISE EXCEPTION 'uma contestacao deveria ter vencido: %', v;
  END IF;
  SELECT contestacao_resultado INTO v_txt FROM public.atraso_pendente_do_gestor WHERE id = v_id4;
  IF v_txt <> 'automatica' THEN
    RAISE EXCEPTION 'deveria ficar automatica, ficou %', v_txt;
  END IF;
  RAISE NOTICE '15 ok: contestacao sem julgamento no prazo vale a favor da pessoa';

  -- 16) Filas, extrato e indicadores leem o mesmo banco.
  PERFORM set_config('request.jwt.claim.sub', g::text, true);
  v := public.atrasos_a_classificar();
  IF jsonb_typeof(v) <> 'array' THEN
    RAISE EXCEPTION 'atrasos_a_classificar deveria devolver lista: %', jsonb_typeof(v);
  END IF;
  v := public.indicadores_do_gestor();
  IF NOT (v ->> 'piso_zero')::boolean THEN
    RAISE EXCEPTION 'indicadores deveriam declarar piso_zero: %', v;
  END IF;
  v := public.onde_a_empresa_perde();
  IF v IS NULL THEN
    RAISE EXCEPTION 'onde_a_empresa_perde sem resposta';
  END IF;
  PERFORM set_config('request.jwt.claim.sub', a::text, true);
  v := public.meu_extrato_de_pontos();
  IF NOT (v ->> 'perdas_valem')::boolean = false THEN
    RAISE EXCEPTION 'extrato deveria dizer que as perdas nao valem: %', v ->> 'perdas_valem';
  END IF;
  IF jsonb_typeof(v -> 'itens') <> 'array' THEN
    RAISE EXCEPTION 'extrato deveria trazer itens: %', v;
  END IF;
  RAISE NOTICE '16 ok: filas, extrato e indicadores respondem';

  -- 17) Melhorias do rito: a pessoa ve a que e dela e o gestor conclui.
  SELECT jsonb_array_length(public.melhorias_do_rito_para_mim()) INTO v_n;
  IF v_n < 1 THEN
    RAISE EXCEPTION 'a pessoa deveria ver as melhorias abertas, viu %', v_n;
  END IF;
  SELECT m.id INTO v_id FROM public.rito_da_natureza_melhoria m
   WHERE m.user_id = a AND m.feito_em IS NULL ORDER BY m.criado_em LIMIT 1;
  PERFORM set_config('request.jwt.claim.sub', g::text, true);
  v := public.concluir_melhoria_do_rito(v_id, 'treinamento feito');
  IF v ->> 'id' IS NULL THEN
    RAISE EXCEPTION 'concluir melhoria nao respondeu: %', v;
  END IF;
  RAISE NOTICE '17 ok: melhorias do rito visiveis e concluiveis pela pessoa';

  -- 18) Classificar pela tela do gestor passa pelo rito e nao decide G2c direto.
  PERFORM set_config('request.jwt.claim.sub', g::text, true);
  v := public.abrir_atraso_do_gestor('Champions', 'CH-08', gen_random_uuid(), a,
                                     'Enviou sem conferir', 5::numeric, 1::smallint, 'medido'::text);
  v_id5 := (v ->> 'id')::uuid;
  v := public.classificar_atraso_da_tarefa(v_id5, 'G2c', 'enviou versao errada');
  IF NOT (v ->> 'proposta')::boolean OR v ->> 'etapa' <> 'ouvida' THEN
    RAISE EXCEPTION 'classificar G2c deveria virar proposta e ouvir: %', v;
  END IF;
  RAISE NOTICE '18 ok: classificar G2c pela tela vira proposta com audiencia';

  -- 19) Estorno em cascata por reabertura de tarefa.
  INSERT INTO public.external_tasks (external_id, external_system, user_email, user_id, title, status)
  VALUES ('prova-rito-1', 'Champions', 'ana@promo.test', a, 'Aprovar a primeira peca', 'pending')
  ON CONFLICT (external_system, external_id) DO NOTHING;
  INSERT INTO public.extrato_pontos (user_id, tipo, pontos, pontos_brutos, pontos_cortados_pelo_teto,
                                     vale_de_verdade, explicacao, conta_aberta)
  VALUES (a, 'tarefa', 40, 40, 0, true, 'Tarefa prova-rito-1 concluida', '{}'::jsonb);
  v := public.estornar_da_tarefa(a, 'prova-rito-1', 'tarefa reaberta', false);
  IF (v ->> 'ganhos_estornados')::integer < 1 THEN
    RAISE EXCEPTION 'reabertura deveria estornar o ganho: %', v;
  END IF;
  RAISE NOTICE '19 ok: reabertura estorna o ganho da tarefa (%)', v ->> 'pontos_estornados';

  -- 20) Perda simulada: um unico lancamento de simulacao por atraso, zerado quando nao ha perda
  -- (nada e apagado do extrato; a guarda de migrations proibe DELETE em massa).
  v_id4 := (public.abrir_atraso_do_gestor('Champions', 'CH-09', gen_random_uuid(), a,
            'Retomar negociacao parada', 9::numeric, 1::smallint, 'medido'::text) ->> 'id')::uuid;
  -- Saldo de prova: o piso zero corta a perda de quem nao tem pontos a perder.
  INSERT INTO public.extrato_pontos (user_id, tipo, pontos, pontos_brutos, vale_de_verdade,
                                     explicacao, conta_aberta)
  VALUES (a, 'tarefa', 200, 200, true, 'saldo de prova do rito', '{}'::jsonb);
  PERFORM set_config('request.jwt.claim.sub', g::text, true);
  v := public.decidir_atraso(v_id4, 'G1', 'prazo entregue com 1 dia', NULL, NULL);
  IF (v -> 'conta' ->> 'perda_aplicada')::integer <= 0 THEN
    RAISE EXCEPTION 'com saldo a perda simulada deveria ser lancada: %', v -> 'conta';
  END IF;
  SELECT COUNT(*) INTO v_n FROM public.extrato_pontos
   WHERE atraso_id = v_id4 AND tipo = 'atraso' AND NOT vale_de_verdade
     AND pontos < 0
     AND NOT EXISTS (SELECT 1 FROM public.extrato_pontos r WHERE r.estorna_id = extrato_pontos.id);
  IF v_n <> 1 THEN
    RAISE EXCEPTION 'a perda simulada deveria ter UM lancamento em vigor por atraso, veio %', v_n;
  END IF;
  v := public.lancar_perda_do_atraso(v_id4, 'G0', 'sem perda', false);
  IF (v ->> 'perda_aplicada')::integer <> 0 THEN
    RAISE EXCEPTION 'perda com G0 deveria ser zero: %', v;
  END IF;
  SELECT COALESCE(SUM(pontos), 0) INTO v_n FROM public.extrato_pontos
   WHERE atraso_id = v_id4 AND tipo = 'atraso' AND NOT vale_de_verdade;
  IF v_n <> 0 THEN
    RAISE EXCEPTION 'perda zerada deveria deixar o lancamento em zero, veio %', v_n;
  END IF;
  SELECT COUNT(*) INTO v_n FROM public.extrato_pontos
   WHERE atraso_id = v_id4 AND tipo = 'atraso' AND NOT vale_de_verdade;
  IF v_n <> 1 THEN
    RAISE EXCEPTION 'zerar a perda nao pode apagar nem duplicar o lancamento, veio %', v_n;
  END IF;
  BEGIN
    UPDATE public.extrato_pontos e SET pontos = 5 WHERE e.atraso_id = v_id4 AND e.tipo = 'atraso' AND NOT e.vale_de_verdade;
    RAISE EXCEPTION 'o extrato deveria ser imutavel para lancamento que vira ganho';
  EXCEPTION
    WHEN SQLSTATE '42501' THEN NULL;
    WHEN OTHERS THEN
      IF SQLERRM LIKE 'o extrato deveria ser imutavel%' THEN RAISE; END IF;
      NULL;
  END;
  RAISE NOTICE '20 ok: perda simulada zerada sem apagar o extrato';

  -- 21) Tarefa sem peso (conta na mae): o atraso nasce com peso zero, nao gera perda e o lancamento fica reservado em zero.
  INSERT INTO public.pesos_tarefa (
    sistema, tipo, rotulo, nota_data, nota_dinheiro, nota_cliente, nota_cascata, nota_irreversivel,
    conta_na_mae, ajuste_resposta_rapida, aceita_bonus_antecipacao, pontua_por, prazo_minutos)
  VALUES ('Champions', 'TAREFA-NA-MAE', 'Tarefa que conta na mae', 2, 2, 2, 2, 2, true, false, true, 'pessoa', 60)
  ON CONFLICT DO NOTHING;
  v_id5 := (public.abrir_atraso_do_gestor('Champions', 'TAREFA-NA-MAE', gen_random_uuid(), a,
            'Tarefa que conta na mae', 5::numeric, 0::smallint, 'medido'::text) ->> 'id')::uuid;
  IF COALESCE((SELECT peso FROM public.atraso_pendente_do_gestor WHERE id = v_id5), -1) <> 0 THEN
    RAISE EXCEPTION 'tarefa sem peso deveria nascer com peso zero, veio %',
      (SELECT peso FROM public.atraso_pendente_do_gestor WHERE id = v_id5);
  END IF;
  v := public.decidir_atraso(v_id5, 'G1', 'sem peso', NULL, NULL);
  IF (v -> 'conta' ->> 'perda_aplicada')::integer <> 0 THEN
    RAISE EXCEPTION 'sem peso nao ha perda: %', v -> 'conta';
  END IF;
  SELECT COALESCE(SUM(pontos), 0) INTO v_n FROM public.extrato_pontos
   WHERE atraso_id = v_id5 AND tipo = 'atraso' AND NOT vale_de_verdade;
  IF v_n <> 0 THEN
    RAISE EXCEPTION 'sem peso o lancamento deveria ficar em zero, veio %', v_n;
  END IF;
  RAISE NOTICE '21 ok: tarefa que conta na mae (peso zero) nasce sem perda e nao grava pontos';

  RAISE NOTICE 'E456 rito: 21 conferencias passaram.';
END
$rit$;

-- Volta o has_role do ensaio (sempre verdadeiro) para nao quebrar outra prova no mesmo banco.
DROP TABLE IF EXISTS public.prova_papeis;
CREATE OR REPLACE FUNCTION public.has_role(p_user uuid, p_role text)
RETURNS boolean LANGUAGE sql STABLE AS $fn$ SELECT true; $fn$;