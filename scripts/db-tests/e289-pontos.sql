-- E289 teste de comportamento.
\set QUIET on
\set ON_ERROR_STOP on
DO $limpa$
BEGIN
  DELETE FROM public.tarefa_pontuada;
  DELETE FROM public.tarefa_evento_estado;
  DELETE FROM public.evento_inbox;
  DELETE FROM public.tarefa_penalidade_aplicada;
  DELETE FROM public.economy_grants;
  DELETE FROM public.task_penalties;
  DELETE FROM public.external_tasks;
  DELETE FROM public.user_roles;
  DELETE FROM public.colaborador_vinculo;
  DELETE FROM public.user_combos;
  DELETE FROM public.user_power_ups;
  DELETE FROM public.profiles;
  UPDATE public.tarefa_pontuacao_config
     SET xp_padrao = 50, coins_padrao = 25, xp_por_hora_util_atraso = 10,
         bonus_antecipacao_percent = 10, percentual_xp_em_atraso = 100,
         percentual_moedas_em_atraso = 50
   WHERE id;
END
$limpa$;

INSERT INTO public.profiles (id, email, display_name) VALUES
  ('11111111-1111-1111-1111-111111111111', 'ana@promo.test', 'Ana'),
  ('22222222-2222-2222-2222-222222222222', 'bia@promo.test', 'Bia'),
  ('33333333-3333-3333-3333-333333333333', 'gestor@promo.test', 'Gestor');

INSERT INTO public.user_roles (user_id, role) VALUES
  ('33333333-3333-3333-3333-333333333333', 'manager');

INSERT INTO public.colaborador_vinculo (dp_colaborador_id, user_id, email, vinculado_por) VALUES
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111', 'ana@promo.test', '33333333-3333-3333-3333-333333333333'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '22222222-2222-2222-2222-222222222222', 'bia@promo.test', '33333333-3333-3333-3333-333333333333');

-- 1) Normal: conclusao no prazo pontua e registra uma vez.
DO $normal$
DECLARE
  v_ev uuid := 'c0000001-0000-0000-0000-000000000001';
  v_dono uuid := 'd0000001-0000-0000-0000-000000000001';
  v_r jsonb;
  v_xp_antes int; v_coins_antes int; v_xp_depois int; v_coins_depois int;
  v_tp public.tarefa_pontuada%ROWTYPE;
  v_et public.external_tasks%ROWTYPE;
BEGIN
  SELECT xp, coins INTO v_xp_antes, v_coins_antes FROM public.profiles WHERE id = '11111111-1111-1111-1111-111111111111';

  v_r := public.aplicar_evento_tarefa(
    v_ev, 'tarefa.concluida', 'promo-tarefas', now() - interval '1 minute',
    jsonb_build_object('tarefa_dono_id', v_dono, 'dp_colaborador_id', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'),
    jsonb_build_object('sistema_dono', 'promo-tarefas', 'versao_dono', 1, 'titulo', 'Relatorio',
                       'tipo', 'regra', 'origem', 'regra', 'concluida_em', now() - interval '2 minutes'));

  IF (v_r ->> 'aplicado')::boolean IS NOT TRUE THEN RAISE EXCEPTION 'normal: nao aplicou: %', v_r; END IF;
  IF v_r ->> 'motivo' <> 'aplicado' THEN RAISE EXCEPTION 'normal: motivo % (esperado aplicado)', v_r ->> 'motivo'; END IF;
  IF (v_r ->> 'pontuou')::boolean IS NOT TRUE THEN RAISE EXCEPTION 'normal: nao pontuou: %', v_r; END IF;
  IF (v_r ->> 'pontuada_agora')::boolean IS NOT TRUE THEN RAISE EXCEPTION 'normal: pontuada_agora deveria ser true: %', v_r; END IF;
  IF (v_r ->> 'xp_earned')::int <> 55 THEN RAISE EXCEPTION 'normal: xp_earned % (esperado 55)', v_r ->> 'xp_earned'; END IF;
  IF (v_r ->> 'coins_earned')::int <> 25 THEN RAISE EXCEPTION 'normal: coins_earned % (esperado 25)', v_r ->> 'coins_earned'; END IF;

  SELECT xp, coins INTO v_xp_depois, v_coins_depois FROM public.profiles WHERE id = '11111111-1111-1111-1111-111111111111';
  IF v_xp_depois <> v_xp_antes + 55 OR v_coins_depois <> v_coins_antes + 25 THEN
    RAISE EXCEPTION 'normal: saldo errado (xp %->%, coins %->%)', v_xp_antes, v_xp_depois, v_coins_antes, v_coins_depois;
  END IF;

  SELECT * INTO v_tp FROM public.tarefa_pontuada WHERE evento_id = v_ev;
  IF NOT FOUND THEN RAISE EXCEPTION 'normal: registro em tarefa_pontuada ausente'; END IF;
  IF v_tp.resultado <> 'pontuado' OR v_tp.motivo IS NOT NULL THEN
    RAISE EXCEPTION 'normal: resultado/motivo errados (%/%)', v_tp.resultado, v_tp.motivo;
  END IF;
  IF v_tp.origem <> 'promo-tarefas' OR v_tp.tarefa_dono_id <> v_dono THEN
    RAISE EXCEPTION 'normal: origem/tarefa errados (%/%)', v_tp.origem, v_tp.tarefa_dono_id;
  END IF;
  IF v_tp.user_id <> '11111111-1111-1111-1111-111111111111' THEN RAISE EXCEPTION 'normal: colaborador errado %', v_tp.user_id; END IF;
  IF v_tp.xp <> 55 OR v_tp.coins <> 25 THEN RAISE EXCEPTION 'normal: pontos registrados errados (%/%)', v_tp.xp, v_tp.coins; END IF;
  IF v_tp.concluida_em IS NULL THEN RAISE EXCEPTION 'normal: data da conclusao ausente'; END IF;

  IF EXISTS (SELECT 1 FROM information_schema.columns
              WHERE table_name = 'tarefa_pontuada'
                AND column_name IN ('titulo', 'titulo_tarefa', 'descricao', 'descricao_tarefa', 'prazo', 'deadline_at', 'deadline')) THEN
    RAISE EXCEPTION 'normal: tarefa_pontuada guarda conteudo da tarefa';
  END IF;

  SELECT * INTO v_et FROM public.external_tasks WHERE tarefa_dono_id = v_dono;
  IF NOT FOUND OR v_et.status <> 'done' OR v_et.completed_at IS NULL THEN
    RAISE EXCEPTION 'normal: external_tasks nao ficou done/completed: %', row_to_json(v_et);
  END IF;
  IF v_et.id::text IS DISTINCT FROM v_tp.external_task_id::text THEN
    RAISE EXCEPTION 'normal: external_task_id do registro difere da linha';
  END IF;

  RAISE NOTICE 'CASO 1 normal OK: xp %->%, coins %->%, registro xp=% coins=%', v_xp_antes, v_xp_depois, v_coins_antes, v_coins_depois, v_tp.xp, v_tp.coins;
END
$normal$;

-- 2) Repetido: mesmo evento de novo nao paga duas vezes.
DO $repetido$
DECLARE
  v_ev uuid := 'c0000001-0000-0000-0000-000000000001';
  v_dono uuid := 'd0000001-0000-0000-0000-000000000001';
  v_r jsonb;
  v_n_antes int; v_n_depois int;
BEGIN
  SELECT count(*) INTO v_n_antes FROM public.tarefa_pontuada WHERE tarefa_dono_id = v_dono;
  v_r := public.aplicar_evento_tarefa(
    v_ev, 'tarefa.concluida', 'promo-tarefas', now(),
    jsonb_build_object('tarefa_dono_id', v_dono, 'dp_colaborador_id', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'),
    jsonb_build_object('sistema_dono', 'promo-tarefas', 'versao_dono', 1, 'titulo', 'Relatorio',
                       'tipo', 'regra', 'origem', 'regra', 'concluida_em', now() - interval '2 minutes'));
  IF (v_r ->> 'aplicado')::boolean IS NOT FALSE THEN RAISE EXCEPTION 'repetido: aplicado deveria ser false: %', v_r; END IF;
  IF v_r ->> 'motivo' <> 'repetido' THEN RAISE EXCEPTION 'repetido: motivo %', v_r ->> 'motivo'; END IF;
  SELECT count(*) INTO v_n_depois FROM public.tarefa_pontuada WHERE tarefa_dono_id = v_dono;
  IF v_n_depois <> v_n_antes THEN RAISE EXCEPTION 'repetido: registrou de novo (%->%)', v_n_antes, v_n_depois; END IF;
  IF (SELECT count(*) FROM public.economy_grants WHERE user_id = '11111111-1111-1111-1111-111111111111') <> 2 THEN
    RAISE EXCEPTION 'repetido: pagou de novo';
  END IF;
  IF (SELECT xp FROM public.profiles WHERE id = '11111111-1111-1111-1111-111111111111') <> 55 THEN
    RAISE EXCEPTION 'repetido: saldo mudou';
  END IF;
  RAISE NOTICE 'CASO 2 repetido OK: motivo=% registros=%', v_r ->> 'motivo', v_n_depois;
END
$repetido$;

-- 3) Reemissao com evento novo e mesma versao: fora de ordem, nao paga.
DO $foraordem$
DECLARE
  v_r jsonb;
  v_dono uuid := 'd0000001-0000-0000-0000-000000000001';
BEGIN
  v_r := public.aplicar_evento_tarefa(
    'c0000002-0000-0000-0000-000000000001', 'tarefa.concluida', 'promo-tarefas', now(),
    jsonb_build_object('tarefa_dono_id', v_dono, 'dp_colaborador_id', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'),
    jsonb_build_object('sistema_dono', 'promo-tarefas', 'versao_dono', 1, 'titulo', 'Relatorio',
                       'tipo', 'regra', 'origem', 'regra', 'concluida_em', now()));
  IF (v_r ->> 'aplicado')::boolean IS NOT FALSE THEN RAISE EXCEPTION 'fora_de_ordem: aplicado deveria ser false: %', v_r; END IF;
  IF v_r ->> 'motivo' <> 'fora_de_ordem' THEN RAISE EXCEPTION 'fora_de_ordem: motivo %', v_r ->> 'motivo'; END IF;
  IF v_r ->> 'aviso' IS NULL THEN RAISE EXCEPTION 'fora_de_ordem: aviso ausente: %', v_r; END IF;
  IF (SELECT count(*) FROM public.tarefa_pontuada WHERE tarefa_dono_id = v_dono) <> 1 THEN
    RAISE EXCEPTION 'fora_de_ordem: criou registro';
  END IF;
  IF (SELECT xp FROM public.profiles WHERE id = '11111111-1111-1111-1111-111111111111') <> 55 THEN
    RAISE EXCEPTION 'fora_de_ordem: pagou';
  END IF;
  RAISE NOTICE 'CASO 3 fora_de_ordem OK: motivo=% aviso=%', v_r ->> 'motivo', left(v_r ->> 'aviso', 40);
END
$foraordem$;

-- 4) Mesmo numero de tarefa em outro sistema dono: outro lancamento independente.
DO $outraorigem$
DECLARE
  v_ev uuid := 'c0000003-0000-0000-0000-000000000001';
  v_dono uuid := 'd0000001-0000-0000-0000-000000000002';
  v_r jsonb;
  v_n int;
BEGIN
  v_r := public.aplicar_evento_tarefa(
    v_ev, 'tarefa.concluida', 'outro-sistema', now(),
    jsonb_build_object('tarefa_dono_id', v_dono, 'dp_colaborador_id', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'),
    jsonb_build_object('sistema_dono', 'outro-sistema', 'versao_dono', 1, 'titulo', 'Mesma tarefa em outro sistema',
                       'tipo', 'regra', 'origem', 'regra', 'concluida_em', now()));
  IF (v_r ->> 'aplicado')::boolean IS NOT TRUE THEN RAISE EXCEPTION 'outra origem: nao aplicou: %', v_r; END IF;
  IF v_r ->> 'motivo' <> 'aplicado' OR (v_r ->> 'pontuou')::boolean IS NOT TRUE THEN
    RAISE EXCEPTION 'outra origem: deveria pontuar: %', v_r;
  END IF;
  SELECT count(*) INTO v_n FROM public.tarefa_pontuada WHERE tarefa_dono_id = v_dono;
  IF v_n <> 1 THEN RAISE EXCEPTION 'outra origem: deveria ter 1 lancamento, tem %', v_n; END IF;
  IF (SELECT count(*) FROM public.tarefa_pontuada tp JOIN public.external_tasks et ON et.tarefa_dono_id = v_dono AND tp.tarefa_id = et.id::text) <> 1 THEN
    RAISE EXCEPTION 'outra origem: tarefa_id deveria ser o id da tarefa';
  END IF;
  IF (SELECT xp FROM public.profiles WHERE id = '22222222-2222-2222-2222-222222222222') <> 55 THEN
    RAISE EXCEPTION 'outra origem: saldo do colaborador B errado: %', (SELECT xp FROM public.profiles WHERE id = '22222222-2222-2222-2222-222222222222');
  END IF;
  IF (SELECT count(*) FROM public.tarefa_pontuada WHERE evento_id = v_ev AND origem = 'outro-sistema') <> 1 THEN
    RAISE EXCEPTION 'outra origem: registro por evento ausente';
  END IF;
  RAISE NOTICE 'CASO 4 outra origem OK: sistema dono diferente gera lancamento proprio';
END
$outraorigem$;
-- 5) Atraso de 2h uteis: paga percentual de atraso (xp 50, coins 13) e registra.
DO $atraso$
DECLARE
  v_ev uuid := 'c0000005-0000-0000-0000-000000000001';
  v_dono uuid := 'd0000005-0000-0000-0000-000000000001';
  v_r jsonb;
  v_tp public.tarefa_pontuada%ROWTYPE;
  v_xp_antes int; v_coins_antes int;
BEGIN
  SELECT xp, coins INTO v_xp_antes, v_coins_antes FROM public.profiles WHERE id = '11111111-1111-1111-1111-111111111111';
  v_r := public.aplicar_evento_tarefa(
    v_ev, 'tarefa.concluida', 'promo-tarefas', now(),
    jsonb_build_object('tarefa_dono_id', v_dono, 'dp_colaborador_id', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'),
    jsonb_build_object('sistema_dono', 'promo-tarefas', 'versao_dono', 1, 'titulo', 'Atrasada',
                       'tipo', 'regra', 'origem', 'regra', 'atraso_horas_uteis', 2, 'concluida_em', now()));
  IF (v_r ->> 'aplicado')::boolean IS NOT TRUE OR v_r ->> 'motivo' <> 'aplicado' THEN RAISE EXCEPTION 'atraso: %', v_r; END IF;
  IF (v_r ->> 'xp_earned')::int <> 50 THEN RAISE EXCEPTION 'atraso: xp_earned % (esperado 50)', v_r ->> 'xp_earned'; END IF;
  IF (v_r ->> 'coins_earned')::int <> 13 THEN RAISE EXCEPTION 'atraso: coins_earned % (esperado 13)', v_r ->> 'coins_earned'; END IF;
  IF (v_r ->> 'early_bonus')::int <> 0 THEN RAISE EXCEPTION 'atraso: nao deveria ter bonus de antecipacao'; END IF;
  SELECT * INTO v_tp FROM public.tarefa_pontuada WHERE evento_id = v_ev;
  IF v_tp.resultado <> 'pontuado' OR v_tp.xp <> 50 OR v_tp.coins <> 13 THEN
    RAISE EXCEPTION 'atraso: registro %', row_to_json(v_tp);
  END IF;
  IF (SELECT xp FROM public.profiles WHERE id = '11111111-1111-1111-1111-111111111111') <> v_xp_antes + 50
     OR (SELECT coins FROM public.profiles WHERE id = '11111111-1111-1111-1111-111111111111') <> v_coins_antes + 13 THEN
    RAISE EXCEPTION 'atraso: saldo errado';
  END IF;
  RAISE NOTICE 'CASO 5 atraso OK: xp=50 coins=13, saldo %->%', v_xp_antes, v_xp_antes + 50;
END
$atraso$;

-- 6) Erro no meio (trigger que falha no UPDATE de profiles): nada pela metade; reenvio paga.
DO $meio$
DECLARE
  v_ev uuid := 'c0000006-0000-0000-0000-000000000001';
  v_dono uuid := 'd0000006-0000-0000-0000-000000000001';
  v_r jsonb;
  v_falhou boolean := false;
BEGIN
  EXECUTE 'CREATE OR REPLACE FUNCTION public._e289_falha() RETURNS trigger LANGUAGE plpgsql AS $f$ BEGIN IF NEW.id = ''22222222-2222-2222-2222-222222222222'' THEN RAISE EXCEPTION ''falha forcada no meio''; END IF; RETURN NEW; END $f$';
  EXECUTE 'CREATE TRIGGER _e289_falha BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public._e289_falha()';
  BEGIN
    v_r := public.aplicar_evento_tarefa(
      v_ev, 'tarefa.concluida', 'promo-tarefas', now(),
      jsonb_build_object('tarefa_dono_id', v_dono, 'dp_colaborador_id', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'),
      jsonb_build_object('sistema_dono', 'promo-tarefas', 'versao_dono', 1, 'titulo', 'Falha no meio',
                         'tipo', 'regra', 'origem', 'regra', 'concluida_em', now()));
    v_falhou := false;
  EXCEPTION WHEN OTHERS THEN
    v_falhou := true;
  END;
  EXECUTE 'DROP TRIGGER _e289_falha ON public.profiles';
  EXECUTE 'DROP FUNCTION public._e289_falha()';
  IF NOT v_falhou THEN RAISE EXCEPTION 'meio: o erro forcado deveria ter derrubado a transacao: %', v_r; END IF;
  IF EXISTS (SELECT 1 FROM public.evento_inbox WHERE evento_id = v_ev) THEN RAISE EXCEPTION 'meio: inbox ficou pela metade'; END IF;
  IF EXISTS (SELECT 1 FROM public.tarefa_pontuada WHERE evento_id = v_ev) THEN RAISE EXCEPTION 'meio: registro ficou pela metade'; END IF;
  IF EXISTS (SELECT 1 FROM public.external_tasks WHERE tarefa_dono_id = v_dono) THEN RAISE EXCEPTION 'meio: external_tasks ficou pela metade'; END IF;
  IF EXISTS (SELECT 1 FROM public.tarefa_evento_estado WHERE tarefa_dono_id = v_dono) THEN RAISE EXCEPTION 'meio: estado ficou pela metade'; END IF;
  IF EXISTS (SELECT 1 FROM public.economy_grants WHERE source_id IN (SELECT id::text FROM public.external_tasks WHERE tarefa_dono_id = v_dono))
     OR (SELECT xp FROM public.profiles WHERE id = '22222222-2222-2222-2222-222222222222') <> 55 THEN
    RAISE EXCEPTION 'meio: saldo ou credito ficou pela metade';
  END IF;

  v_r := public.aplicar_evento_tarefa(
    v_ev, 'tarefa.concluida', 'promo-tarefas', now(),
    jsonb_build_object('tarefa_dono_id', v_dono, 'dp_colaborador_id', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'),
    jsonb_build_object('sistema_dono', 'promo-tarefas', 'versao_dono', 1, 'titulo', 'Falha no meio',
                       'tipo', 'regra', 'origem', 'regra', 'concluida_em', now()));
  IF (v_r ->> 'aplicado')::boolean IS NOT TRUE OR (v_r ->> 'pontuou')::boolean IS NOT TRUE THEN
    RAISE EXCEPTION 'meio: reenvio nao pagou: %', v_r;
  END IF;
  IF (SELECT xp FROM public.profiles WHERE id = '22222222-2222-2222-2222-222222222222') <> 55 + 55 THEN
    RAISE EXCEPTION 'meio: saldo depois do reenvio errado';
  END IF;
  IF (SELECT count(*) FROM public.tarefa_pontuada WHERE evento_id = v_ev) <> 1 THEN
    RAISE EXCEPTION 'meio: registro unico depois do reenvio';
  END IF;
  RAISE NOTICE 'CASO 6 erro no meio OK: nada pela metade; reenvio pagou 1x';
END
$meio$;