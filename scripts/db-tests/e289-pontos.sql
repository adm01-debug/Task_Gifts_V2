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
  INSERT INTO public.tarefa_pontuacao_config (id) VALUES (true) ON CONFLICT (id) DO NOTHING;
  UPDATE public.tarefa_pontuacao_config
     SET xp_padrao = 50, coins_padrao = 25, xp_por_hora_util_atraso = 10,
         bonus_antecipacao_percent = 10, percentual_xp_em_atraso = 100,
         percentual_moedas_em_atraso = 50
   WHERE id;
END
$limpa$;

-- Na estrutura real `profiles.id` aponta para `auth.users` e o cadastro cria o
-- perfil sozinho: semeia o usuario antes e atualiza o perfil criado.
DO $usuarios$
BEGIN
  IF to_regclass('auth.users') IS NOT NULL THEN
    INSERT INTO auth.users (id, email) VALUES
      ('11111111-1111-1111-1111-111111111111', 'ana@promo.test'),
      ('22222222-2222-2222-2222-222222222222', 'bia@promo.test'),
      ('33333333-3333-3333-3333-333333333333', 'gestor@promo.test')
    ON CONFLICT (id) DO NOTHING;
  END IF;
END
$usuarios$;

INSERT INTO public.profiles (id, email, display_name) VALUES
  ('11111111-1111-1111-1111-111111111111', 'ana@promo.test', 'Ana'),
  ('22222222-2222-2222-2222-222222222222', 'bia@promo.test', 'Bia'),
  ('33333333-3333-3333-3333-333333333333', 'gestor@promo.test', 'Gestor')
ON CONFLICT (id) DO UPDATE SET email = EXCLUDED.email, display_name = EXCLUDED.display_name, xp = 0, coins = 0, quests_completed = 0;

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
-- 7) envelope invalido: sem tarefa_dono_id ou sem versao_dono -> 22023.
DO $invalido$
DECLARE
  v_ok1 boolean := false; v_ok2 boolean := false;
  v_r jsonb;
BEGIN
  BEGIN
    v_r := public.aplicar_evento_tarefa(
      'c0000007-0000-0000-0000-000000000001', 'tarefa.concluida', 'promo-tarefas', now(),
      jsonb_build_object('dp_colaborador_id', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'),
      jsonb_build_object('sistema_dono', 'promo-tarefas', 'versao_dono', 1, 'titulo', 'X', 'origem', 'regra'));
  EXCEPTION WHEN SQLSTATE '22023' THEN v_ok1 := true; END;
  IF NOT v_ok1 THEN RAISE EXCEPTION 'invalido: sem tarefa_dono_id deveria dar 22023'; END IF;
  IF EXISTS (SELECT 1 FROM public.evento_inbox WHERE evento_id = 'c0000007-0000-0000-0000-000000000001') THEN
    RAISE EXCEPTION 'invalido: inbox nao deveria guardar evento recusado por 22023';
  END IF;

  BEGIN
    v_r := public.aplicar_evento_tarefa(
      'c0000007-0000-0000-0000-000000000002', 'tarefa.concluida', 'promo-tarefas', now(),
      jsonb_build_object('tarefa_dono_id', 'd0000007-0000-0000-0000-000000000001'),
      jsonb_build_object('sistema_dono', 'promo-tarefas', 'titulo', 'X', 'origem', 'regra'));
  EXCEPTION WHEN SQLSTATE '22023' THEN v_ok2 := true; END;
  IF NOT v_ok2 THEN RAISE EXCEPTION 'invalido: sem versao_dono deveria dar 22023'; END IF;

  RAISE NOTICE 'CASO 7 envelope invalido OK: 22023 nos dois casos';
END
$invalido$;

-- 8) tarefa.criada: so registra a linha em aberto, nao pontua, nao cria registro de ponto.
DO $criada$
DECLARE
  v_ev uuid := 'c0000008-0000-0000-0000-000000000001';
  v_dono uuid := 'd0000008-0000-0000-0000-000000000001';
  v_r jsonb;
  v_et public.external_tasks%ROWTYPE;
BEGIN
  v_r := public.aplicar_evento_tarefa(
    v_ev, 'tarefa.criada', 'promo-tarefas', now(),
    jsonb_build_object('tarefa_dono_id', v_dono, 'dp_colaborador_id', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'),
    jsonb_build_object('sistema_dono', 'promo-tarefas', 'versao_dono', 1, 'titulo', 'Nova tarefa',
                       'tipo', 'regra', 'origem', 'regra', 'prazo', now() + interval '2 days'));
  IF (v_r ->> 'aplicado')::boolean IS NOT TRUE THEN RAISE EXCEPTION 'criada: %', v_r; END IF;
  IF (v_r ->> 'pontuou')::boolean IS NOT FALSE THEN RAISE EXCEPTION 'criada: nao deveria pontuar: %', v_r; END IF;
  SELECT * INTO v_et FROM public.external_tasks WHERE tarefa_dono_id = v_dono;
  IF NOT FOUND OR v_et.status <> 'pending' OR v_et.completed_at IS NOT NULL THEN
    RAISE EXCEPTION 'criada: linha errada: %', row_to_json(v_et);
  END IF;
  IF EXISTS (SELECT 1 FROM public.tarefa_pontuada WHERE tarefa_dono_id = v_dono) THEN
    RAISE EXCEPTION 'criada: nao deveria criar registro de ponto';
  END IF;
  IF (SELECT count(*) FROM public.economy_grants WHERE source_id = v_et.id::text) <> 0 THEN
    RAISE EXCEPTION 'criada: nao deveria creditar';
  END IF;
  IF (SELECT xp FROM public.profiles WHERE id = '11111111-1111-1111-1111-111111111111') <> 105 THEN
    RAISE EXCEPTION 'criada: saldo mudou';
  END IF;
  RAISE NOTICE 'CASO 8 tarefa.criada OK: pending, sem ponto e sem credito';
END
$criada$;

-- 9) Colaborador desconhecido: nao pontua, registra motivo, nao avanca estado nem marca inbox.
DO $semresp$
DECLARE
  v_ev uuid := 'c0000009-0000-0000-0000-000000000001';
  v_dono uuid := 'd0000009-0000-0000-0000-000000000001';
  v_r jsonb;
  v_tp public.tarefa_pontuada%ROWTYPE;
  v_et public.external_tasks%ROWTYPE;
BEGIN
  v_r := public.aplicar_evento_tarefa(
    v_ev, 'tarefa.concluida', 'promo-tarefas', now(),
    jsonb_build_object('tarefa_dono_id', v_dono, 'dp_colaborador_id', 'cccccccc-cccc-cccc-cccc-cccccccccccc'),
    jsonb_build_object('sistema_dono', 'promo-tarefas', 'versao_dono', 1, 'titulo', 'Sem vinculo',
                       'tipo', 'regra', 'origem', 'regra', 'concluida_em', now()));
  IF (v_r ->> 'aplicado')::boolean IS NOT FALSE THEN RAISE EXCEPTION 'sem_responsavel: deveria ser false: %', v_r; END IF;
  IF v_r ->> 'motivo' <> 'sem_responsavel' THEN RAISE EXCEPTION 'sem_responsavel: motivo %', v_r ->> 'motivo'; END IF;
  IF (v_r ->> 'pontuou')::boolean IS NOT FALSE THEN RAISE EXCEPTION 'sem_responsavel: pontuou'; END IF;
  SELECT * INTO v_tp FROM public.tarefa_pontuada WHERE evento_id = v_ev;
  IF v_tp.resultado <> 'nao_pontuado' OR v_tp.motivo <> 'sem_responsavel' OR v_tp.user_id IS NOT NULL THEN
    RAISE EXCEPTION 'sem_responsavel: registro %', row_to_json(v_tp);
  END IF;
  IF v_tp.xp <> 0 OR v_tp.coins <> 0 THEN RAISE EXCEPTION 'sem_responsavel: pontos deveriam ser 0'; END IF;
  IF EXISTS (SELECT 1 FROM public.tarefa_evento_estado WHERE tarefa_dono_id = v_dono) THEN
    RAISE EXCEPTION 'sem_responsavel: estado nao deveria avancar';
  END IF;
  IF (SELECT processado_em FROM public.evento_inbox WHERE evento_id = v_ev) IS NOT NULL THEN
    RAISE EXCEPTION 'sem_responsavel: inbox nao deveria ficar processado';
  END IF;
  SELECT * INTO v_et FROM public.external_tasks WHERE tarefa_dono_id = v_dono;
  IF v_et.status <> 'pending' OR v_et.user_id IS NOT NULL THEN
    RAISE EXCEPTION 'sem_responsavel: linha errada: %', row_to_json(v_et);
  END IF;
  RAISE NOTICE 'CASO 9 sem_responsavel OK: nao_pontuado/sem_responsavel, estado limpo, inbox pendente';
END
$semresp$;
-- 10) sem_regra: config sem valor positivo registra a conclusao como nao pontuada.
DO $semregra$
DECLARE
  v_ev uuid := 'c0000010-0000-0000-0000-000000000001';
  v_dono uuid := 'd0000010-0000-0000-0000-000000000001';
  v_r jsonb;
  v_tp public.tarefa_pontuada%ROWTYPE;
  v_xp_antes int;
BEGIN
  SELECT xp INTO v_xp_antes FROM public.profiles WHERE id = '11111111-1111-1111-1111-111111111111';
  UPDATE public.tarefa_pontuacao_config SET xp_padrao = 0, coins_padrao = 0 WHERE id;

  v_r := public.aplicar_evento_tarefa(
    v_ev, 'tarefa.concluida', 'promo-tarefas', now(),
    jsonb_build_object('tarefa_dono_id', v_dono, 'dp_colaborador_id', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'),
    jsonb_build_object('sistema_dono', 'promo-tarefas', 'versao_dono', 1, 'titulo', 'Sem regra',
                       'tipo', 'regra', 'origem', 'regra', 'concluida_em', now()));
  IF (v_r ->> 'aplicado')::boolean IS NOT FALSE THEN RAISE EXCEPTION 'sem_regra: deveria ser false: %', v_r; END IF;
  IF v_r ->> 'motivo' <> 'sem_regra' THEN RAISE EXCEPTION 'sem_regra: motivo %', v_r ->> 'motivo'; END IF;
  IF (v_r ->> 'pontuou')::boolean IS NOT FALSE THEN RAISE EXCEPTION 'sem_regra: pontuou'; END IF;
  SELECT * INTO v_tp FROM public.tarefa_pontuada WHERE evento_id = v_ev;
  IF v_tp.resultado <> 'nao_pontuado' OR v_tp.motivo <> 'sem_regra' OR v_tp.xp <> 0 OR v_tp.coins <> 0 THEN
    RAISE EXCEPTION 'sem_regra: registro %', row_to_json(v_tp);
  END IF;
  IF (SELECT xp FROM public.profiles WHERE id = '11111111-1111-1111-1111-111111111111') <> v_xp_antes THEN
    RAISE EXCEPTION 'sem_regra: saldo mudou';
  END IF;
  IF EXISTS (SELECT 1 FROM public.tarefa_evento_estado WHERE tarefa_dono_id = v_dono) THEN
    RAISE EXCEPTION 'sem_regra: estado nao deveria avancar';
  END IF;
  IF (SELECT processado_em FROM public.evento_inbox WHERE evento_id = v_ev) IS NOT NULL THEN
    RAISE EXCEPTION 'sem_regra: inbox nao deveria ficar processado';
  END IF;
  IF (SELECT status FROM public.external_tasks WHERE tarefa_dono_id = v_dono) <> 'done' THEN
    RAISE EXCEPTION 'sem_regra: a tarefa conclui mesmo sem ponto';
  END IF;

  -- Ponto 1: reemissao com evento novo depois do acerto da regra paga uma vez
  -- e o registro passa a pontuado.
  UPDATE public.tarefa_pontuacao_config SET xp_padrao = 50, coins_padrao = 25 WHERE id;
  v_r := public.aplicar_evento_tarefa(
    'c0000010-0000-0000-0000-000000000002', 'tarefa.concluida', 'promo-tarefas', now(),
    jsonb_build_object('tarefa_dono_id', v_dono, 'dp_colaborador_id', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'),
    jsonb_build_object('sistema_dono', 'promo-tarefas', 'versao_dono', 1, 'titulo', 'Sem regra',
                       'tipo', 'regra', 'origem', 'regra', 'concluida_em', now()));
  IF (v_r ->> 'aplicado')::boolean IS NOT TRUE OR (v_r ->> 'pontuou')::boolean IS NOT TRUE
     OR (v_r ->> 'pontuada_agora')::boolean IS NOT TRUE THEN
    RAISE EXCEPTION 'sem_regra: reemissao depois do acerto nao pagou: %', v_r;
  END IF;
  IF (SELECT xp FROM public.profiles WHERE id = '11111111-1111-1111-1111-111111111111') <> v_xp_antes + 55 THEN
    RAISE EXCEPTION 'sem_regra: saldo errado depois do acerto: %', v_r;
  END IF;
  SELECT * INTO v_tp FROM public.tarefa_pontuada WHERE tarefa_dono_id = v_dono;
  IF v_tp.resultado <> 'pontuado' OR v_tp.motivo IS NOT NULL OR v_tp.xp <> 55 OR v_tp.coins <> 25 THEN
    RAISE EXCEPTION 'sem_regra: registro depois do acerto %', row_to_json(v_tp);
  END IF;
  RAISE NOTICE 'CASO 10 sem_regra OK: sem credito e sem avancar estado; reemissao depois do acerto paga e registra';
END
$semregra$;
-- 11) fora_do_limite: a config recusa valor acima do teto; nada paga acima de 10000.
-- (a config tem check proprio em xp_padrao e coins_padrao; o bonus de antecipacao
--  ainda pode passar do teto - ver o caso 21)
DO $foralimite$
DECLARE
  v_ok int;
BEGIN
  SELECT count(*) INTO v_ok FROM pg_constraint WHERE conname = 'tarefa_pontuacao_config_xp_padrao_check';
  IF v_ok = 0 THEN RAISE EXCEPTION 'fora_do_limite: falta check de xp_padrao na config'; END IF;
  BEGIN
    UPDATE public.tarefa_pontuacao_config SET xp_padrao = 10001, coins_padrao = 25 WHERE id;
    RAISE EXCEPTION 'fora_do_limite: config aceitou 10001';
  EXCEPTION WHEN check_violation THEN NULL; END;
  UPDATE public.tarefa_pontuacao_config SET xp_padrao = 50, coins_padrao = 25 WHERE id;
  RAISE NOTICE 'CASO 11 fora_do_limite OK: teto de 10000 garantido por constraint na config';
END
$foralimite$;
-- 12) origem propria (do proprio sistema): nao pontua, so registra a conclusao.
DO $propria$
DECLARE
  v_ev uuid := 'c0000012-1000-0000-0000-000000000001';
  v_dono uuid := 'd0000012-1000-0000-0000-000000000001';
  v_r jsonb;
  v_tp public.tarefa_pontuada%ROWTYPE;
  v_xp_antes int;
BEGIN
  SELECT xp INTO v_xp_antes FROM public.profiles WHERE id = '11111111-1111-1111-1111-111111111111';
  v_r := public.aplicar_evento_tarefa(
    v_ev, 'tarefa.concluida', 'promo-tarefas', now(),
    jsonb_build_object('tarefa_dono_id', v_dono, 'dp_colaborador_id', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'),
    jsonb_build_object('sistema_dono', 'promo-tarefas', 'versao_dono', 1, 'titulo', 'Tarefa propria',
                       'tipo', 'propria', 'origem', 'propria', 'concluida_em', now()));
  IF (v_r ->> 'aplicado')::boolean IS NOT TRUE THEN RAISE EXCEPTION 'origem_propria: deveria aplicar: %', v_r; END IF;
  IF v_r ->> 'motivo' <> 'origem_propria' THEN RAISE EXCEPTION 'origem_propria: motivo %', v_r ->> 'motivo'; END IF;
  IF (v_r ->> 'pontuou')::boolean IS NOT FALSE THEN RAISE EXCEPTION 'origem_propria: pontuou'; END IF;
  SELECT * INTO v_tp FROM public.tarefa_pontuada WHERE evento_id = v_ev;
  IF v_tp.resultado <> 'nao_pontuado' OR v_tp.motivo <> 'origem_propria' THEN
    RAISE EXCEPTION 'origem_propria: registro %', row_to_json(v_tp);
  END IF;
  IF (SELECT xp FROM public.profiles WHERE id = '11111111-1111-1111-1111-111111111111') <> v_xp_antes THEN
    RAISE EXCEPTION 'origem_propria: saldo mudou';
  END IF;
  IF (SELECT status FROM public.external_tasks WHERE tarefa_dono_id = v_dono) <> 'done' THEN
    RAISE EXCEPTION 'origem_propria: a tarefa deveria concluir';
  END IF;
  IF (SELECT count(*) FROM public.economy_grants WHERE source_id = (SELECT id::text FROM public.external_tasks WHERE tarefa_dono_id = v_dono)) <> 0 THEN
    RAISE EXCEPTION 'origem_propria: nao deveria creditar';
  END IF;
  RAISE NOTICE 'CASO 12 origem_propria OK: nao_pontuado/origem_propria, sem credito';
END
$propria$;

-- 13) Permissoes: anon nao le nem executa; authenticated so le o proprio; gestor le o time; ninguem escreve.
DO $perm$
DECLARE
  v_n int;
  v_ok boolean;
  v_total_ana int;
  v_total_bia int;
  v_proprias int;
BEGIN
  IF has_function_privilege('anon', 'public.aplicar_evento_tarefa(uuid,text,text,timestamptz,jsonb,jsonb)', 'execute') THEN
    RAISE EXCEPTION 'perm: anon executa aplicar_evento_tarefa';
  END IF;
  IF has_function_privilege('authenticated', 'public.aplicar_evento_tarefa(uuid,text,text,timestamptz,jsonb,jsonb)', 'execute') THEN
    RAISE EXCEPTION 'perm: authenticated executa aplicar_evento_tarefa';
  END IF;
  IF NOT has_function_privilege('service_role', 'public.aplicar_evento_tarefa(uuid,text,text,timestamptz,jsonb,jsonb)', 'execute') THEN
    RAISE EXCEPTION 'perm: service_role nao executa aplicar_evento_tarefa';
  END IF;
  IF has_function_privilege('anon', 'public.minhas_tarefas_pontuadas(integer)', 'execute') THEN
    RAISE EXCEPTION 'perm: anon executa minhas_tarefas_pontuadas';
  END IF;
  IF NOT has_function_privilege('authenticated', 'public.minhas_tarefas_pontuadas(integer)', 'execute') THEN
    RAISE EXCEPTION 'perm: authenticated nao executa minhas_tarefas_pontuadas';
  END IF;
  IF has_function_privilege('anon', 'public.tarefas_pontuadas_do_time(integer)', 'execute') THEN
    RAISE EXCEPTION 'perm: anon executa tarefas_pontuadas_do_time';
  END IF;
  IF has_table_privilege('anon', 'public.tarefa_pontuada', 'select') THEN
    RAISE EXCEPTION 'perm: anon le tarefa_pontuada';
  END IF;
  IF has_table_privilege('authenticated', 'public.tarefa_pontuada', 'insert')
     OR has_table_privilege('authenticated', 'public.tarefa_pontuada', 'update')
     OR has_table_privilege('authenticated', 'public.tarefa_pontuada', 'delete') THEN
    RAISE EXCEPTION 'perm: authenticated escreve em tarefa_pontuada';
  END IF;
  IF NOT has_table_privilege('service_role', 'public.tarefa_pontuada', 'insert') THEN
    RAISE EXCEPTION 'perm: service_role nao escreve em tarefa_pontuada';
  END IF;
  IF (SELECT count(*) FROM pg_policies WHERE schemaname = 'public' AND tablename = 'tarefa_pontuada' AND cmd <> 'SELECT') > 0 THEN
    RAISE EXCEPTION 'perm: ha policy de escrita em tarefa_pontuada';
  END IF;
  IF (SELECT count(*) FROM pg_policies WHERE schemaname = 'public' AND tablename = 'tarefa_pontuada' AND cmd = 'SELECT') <> 2 THEN
    RAISE EXCEPTION 'perm: deveria haver 2 policies de leitura';
  END IF;

  SELECT count(*) FILTER (WHERE user_id = '11111111-1111-1111-1111-111111111111'),
         count(*) FILTER (WHERE user_id = '22222222-2222-2222-2222-222222222222')
    INTO v_total_ana, v_total_bia FROM public.tarefa_pontuada;

  -- Leitura como a Ana (colaboradora): so as proprias linhas.
  PERFORM set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  SELECT count(*) INTO v_n FROM public.minhas_tarefas_pontuadas(50);
  SELECT count(*) INTO v_proprias FROM public.tarefa_pontuada;
  IF v_n <> v_total_ana OR v_proprias <> v_total_ana THEN
    RAISE EXCEPTION 'perm: Ana deveria ver exatamente os proprios pontos (% / % vs %)', v_n, v_proprias, v_total_ana;
  END IF;
  IF v_total_bia = 0 THEN RAISE EXCEPTION 'perm: pre-condicao - Bia deveria ter registros'; END IF;
  IF EXISTS (SELECT 1 FROM public.tarefa_pontuada WHERE user_id IS DISTINCT FROM '11111111-1111-1111-1111-111111111111') THEN
    RAISE EXCEPTION 'perm: linha de outro colaborador apareceu para Ana';
  END IF;

  -- Gestor: le o time; colaboradora comum nao.
  EXECUTE 'RESET ROLE';
  PERFORM set_config('request.jwt.claim.sub', '33333333-3333-3333-3333-333333333333', true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  SELECT count(*) INTO v_n FROM public.tarefas_pontuadas_do_time(100);
  IF v_n < v_total_ana + v_total_bia THEN
    RAISE EXCEPTION 'perm: gestor deveria ver o time (% vs %)', v_n, v_total_ana + v_total_bia;
  END IF;
  EXECUTE 'RESET ROLE';
  PERFORM set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  BEGIN
    PERFORM count(*) FROM public.tarefas_pontuadas_do_time(100);
    v_ok := false;
  EXCEPTION WHEN SQLSTATE '42501' THEN v_ok := true; END;
  IF NOT v_ok THEN RAISE EXCEPTION 'perm: colaboradora comum nao deveria ver o time'; END IF;
  EXECUTE 'RESET ROLE';
  PERFORM set_config('request.jwt.claim.sub', '', true);
  RAISE NOTICE 'CASO 13 permissoes OK: anon sem acesso, leitura propria, gestor ve time, sem escrita pelo cliente';
END
$perm$;
-- 14) tarefa.reaberta: estorna por lancamento (grant revogado, amount mantido), nao apaga registro.
-- 15) tarefa.cancelada: idem, e a tarefa fica cancelled.
-- 16) limites das leituras: p_limite fora da faixa nao explode nem devolve mais que o teto.
DO $ciclo$
DECLARE
  v_dono uuid := 'd0000005-0000-0000-0000-000000000001';
  v_ev uuid := 'c0000014-0000-0000-0000-000000000001';
  v_r jsonb;
  v_xp_antes int;
  v_coins_antes int;
  v_grants jsonb;
  v_task uuid;
  v_tp public.tarefa_pontuada%ROWTYPE;
  v_n int;
BEGIN
  SELECT xp, coins INTO v_xp_antes, v_coins_antes FROM public.profiles WHERE id = '11111111-1111-1111-1111-111111111111';
  SELECT id INTO v_task FROM public.external_tasks WHERE tarefa_dono_id = v_dono;
  SELECT * INTO v_tp FROM public.tarefa_pontuada WHERE tarefa_dono_id = v_dono;
  IF v_tp.id IS NULL OR v_tp.resultado <> 'pontuado' THEN RAISE EXCEPTION 'reaberta: tarefa do caso 5 deveria estar pontuada'; END IF;

  v_r := public.aplicar_evento_tarefa(
    v_ev, 'tarefa.reaberta', 'promo-tarefas', now(),
    jsonb_build_object('tarefa_dono_id', v_dono),
    jsonb_build_object('sistema_dono', 'promo-tarefas', 'versao_dono', 2, 'titulo', 'Tarefa reaberta'));
  IF (v_r ->> 'aplicado')::boolean IS NOT TRUE THEN RAISE EXCEPTION 'reaberta: deveria aplicar: %', v_r; END IF;
  IF (v_r ->> 'desfez_pontuacao')::boolean IS NOT TRUE OR (v_r ->> 'xp_estornado')::int <> 50 OR (v_r ->> 'coins_estornados')::int <> 13 THEN
    RAISE EXCEPTION 'reaberta: estorno inesperado: %', v_r;
  END IF;
  IF (SELECT xp FROM public.profiles WHERE id = '11111111-1111-1111-1111-111111111111') <> v_xp_antes - 50
     OR (SELECT coins FROM public.profiles WHERE id = '11111111-1111-1111-1111-111111111111') <> v_coins_antes - 13 THEN
    RAISE EXCEPTION 'reaberta: saldo nao estornou (antes % / %, agora % / %)', v_xp_antes, v_coins_antes,
      (SELECT xp FROM public.profiles WHERE id = '11111111-1111-1111-1111-111111111111'), (SELECT coins FROM public.profiles WHERE id = '11111111-1111-1111-1111-111111111111');
  END IF;
  SELECT jsonb_agg(jsonb_build_object('credit', credit, 'amount', amount, 'revoked', revoked_at IS NOT NULL, 'reason', revoke_reason))
    INTO v_grants FROM public.economy_grants WHERE source_id = v_task::text;
  IF (SELECT count(*) FROM public.economy_grants WHERE source_id = v_task::text AND revoked_at IS NOT NULL) <> 2 THEN
    RAISE EXCEPTION 'reaberta: grants deveriam estar revogados: %', v_grants;
  END IF;
  IF (SELECT count(*) FROM public.economy_grants WHERE source_id = v_task::text AND amount > 0) <> 2 THEN
    RAISE EXCEPTION 'reaberta: amount deveria ser mantido';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.tarefa_pontuada WHERE id = v_tp.id AND resultado = 'pontuado') THEN
    RAISE EXCEPTION 'reaberta: registro do ponto nao pode ser apagado';
  END IF;
  IF (SELECT status FROM public.external_tasks WHERE id = v_task) <> 'pending' THEN
    RAISE EXCEPTION 'reaberta: tarefa deveria voltar a pending';
  END IF;
  IF (SELECT reopened_at FROM public.external_tasks WHERE id = v_task) IS NULL THEN
    RAISE EXCEPTION 'reaberta: reopened_at deveria estar preenchido';
  END IF;
  RAISE NOTICE 'CASO 14 reaberta OK: grant revogado com amount mantido, registro preservado, saldo estornado';

  -- cancelada: a mesma tarefa, versao 3, some do saldo o que tiver de credito ativo (nao ha mais)
  v_r := public.aplicar_evento_tarefa(
    'c0000015-0000-0000-0000-000000000001', 'tarefa.cancelada', 'promo-tarefas', now(),
    jsonb_build_object('tarefa_dono_id', v_dono),
    jsonb_build_object('sistema_dono', 'promo-tarefas', 'versao_dono', 3, 'titulo', 'Tarefa cancelada'));
  IF (v_r ->> 'aplicado')::boolean IS NOT TRUE THEN RAISE EXCEPTION 'cancelada: deveria aplicar: %', v_r; END IF;
  IF (SELECT status FROM public.external_tasks WHERE id = v_task) <> 'cancelled' THEN
    RAISE EXCEPTION 'cancelada: tarefa deveria ficar cancelled';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.tarefa_pontuada WHERE id = v_tp.id) THEN
    RAISE EXCEPTION 'cancelada: registro do ponto nao pode ser apagado';
  END IF;
  IF (SELECT xp FROM public.profiles WHERE id = '11111111-1111-1111-1111-111111111111') <> v_xp_antes - 50 THEN
    RAISE EXCEPTION 'cancelada: nao pode estornar duas vezes';
  END IF;
  RAISE NOTICE 'CASO 15 cancelada OK: cancelled, sem estorno duplo, registro preservado';

  -- 16) limites das leituras
  PERFORM set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  SELECT count(*) INTO v_n FROM public.minhas_tarefas_pontuadas(0);
  IF v_n > 200 THEN RAISE EXCEPTION 'limite: minhas deveria limitar a 200'; END IF;
  SELECT count(*) INTO v_n FROM public.minhas_tarefas_pontuadas(100000);
  IF v_n > 200 THEN RAISE EXCEPTION 'limite: minhas deveria limitar a 200 (alto)'; END IF;
  SELECT count(*) INTO v_n FROM public.minhas_tarefas_pontuadas(NULL);
  IF v_n < 1 THEN RAISE EXCEPTION 'limite: minhas(NULL) deveria usar o padrao'; END IF;
  EXECUTE 'RESET ROLE';
  PERFORM set_config('request.jwt.claim.sub', '33333333-3333-3333-3333-333333333333', true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  SELECT count(*) INTO v_n FROM public.tarefas_pontuadas_do_time(0);
  IF v_n < 1 THEN RAISE EXCEPTION 'limite: time(0) deveria colocar no minimo 1'; END IF;
  SELECT count(*) INTO v_n FROM public.tarefas_pontuadas_do_time(100000);
  IF v_n > 500 THEN RAISE EXCEPTION 'limite: time deveria limitar a 500'; END IF;
  EXECUTE 'RESET ROLE';
  PERFORM set_config('request.jwt.claim.sub', '', true);

  -- 17) chamada sem sessao: minhas devolve vazio, time nega
  BEGIN
    PERFORM count(*) FROM public.tarefas_pontuadas_do_time(100);
    RAISE EXCEPTION 'limite: sem sessao o time deveria negar';
  EXCEPTION WHEN SQLSTATE '42501' THEN NULL; END;
  RAISE NOTICE 'CASO 16 limites OK: 1..200 e 1..500, NULL usa padrao, sem sessao nega o time';
END
$ciclo$;
-- 17) conclusao sem vinculo: depois de vincular o colaborador, a reemissao paga
-- uma vez; a reemissao seguinte nao paga de novo.
DO $vinculo_depois$
DECLARE
  v_dono uuid := 'd0000017-0000-0000-0000-000000000001';
  v_ids jsonb := jsonb_build_object('tarefa_dono_id', v_dono, 'dp_colaborador_id', 'cccccccc-cccc-cccc-cccc-cccccccccccc');
  v_dados jsonb := jsonb_build_object('sistema_dono', 'promo-tarefas', 'versao_dono', 1,
                                      'origem', 'regra', 'concluida_em', now());
  v_r jsonb;
  v_tp public.tarefa_pontuada%ROWTYPE;
  v_antes int;
  v_depois int;
BEGIN
  v_r := public.aplicar_evento_tarefa('c0000017-0000-0000-0000-000000000001', 'tarefa.concluida',
                                      'promo-tarefas', now(), v_ids, v_dados);
  IF v_r ->> 'motivo' <> 'sem_responsavel' THEN RAISE EXCEPTION 'vinculo depois: preparo %', v_r; END IF;

  INSERT INTO public.colaborador_vinculo (dp_colaborador_id, user_id, email, vinculado_por)
  VALUES ('cccccccc-cccc-cccc-cccc-cccccccccccc', '22222222-2222-2222-2222-222222222222',
          'bia@promo.test', '33333333-3333-3333-3333-333333333333')
  ON CONFLICT DO NOTHING;
  DELETE FROM public.colaborador_vinculo
   WHERE user_id = '22222222-2222-2222-2222-222222222222'
     AND dp_colaborador_id <> 'cccccccc-cccc-cccc-cccc-cccccccccccc';
  INSERT INTO public.colaborador_vinculo (dp_colaborador_id, user_id, email, vinculado_por)
  VALUES ('cccccccc-cccc-cccc-cccc-cccccccccccc', '22222222-2222-2222-2222-222222222222',
          'bia@promo.test', '33333333-3333-3333-3333-333333333333')
  ON CONFLICT DO NOTHING;

  SELECT xp INTO v_antes FROM public.profiles WHERE id = '22222222-2222-2222-2222-222222222222';
  v_r := public.aplicar_evento_tarefa('c0000017-0000-0000-0000-000000000002', 'tarefa.concluida',
                                      'promo-tarefas', now(), v_ids, v_dados);
  SELECT xp INTO v_depois FROM public.profiles WHERE id = '22222222-2222-2222-2222-222222222222';
  IF v_depois - v_antes <> 55 THEN
    RAISE EXCEPTION 'vinculo depois: deveria pagar 55, xp %->% resposta %', v_antes, v_depois, v_r;
  END IF;
  SELECT * INTO v_tp FROM public.tarefa_pontuada WHERE tarefa_dono_id = v_dono;
  IF v_tp.resultado <> 'pontuado' OR v_tp.motivo IS NOT NULL OR v_tp.xp <> 55
     OR v_tp.user_id <> '22222222-2222-2222-2222-222222222222' THEN
    RAISE EXCEPTION 'vinculo depois: registro %', row_to_json(v_tp);
  END IF;
  PERFORM public.aplicar_evento_tarefa('c0000017-0000-0000-0000-000000000003', 'tarefa.concluida',
                                       'promo-tarefas', now(), v_ids, v_dados);
  IF (SELECT xp FROM public.profiles WHERE id = '22222222-2222-2222-2222-222222222222') <> v_depois
     OR (SELECT count(*) FROM public.tarefa_pontuada WHERE tarefa_dono_id = v_dono) <> 1 THEN
    RAISE EXCEPTION 'vinculo depois: pagou ou registrou duas vezes';
  END IF;
  RAISE NOTICE 'CASO 17 vinculo depois OK: Bia xp %->%, um registro, terceira reemissao nao paga', v_antes, v_depois;
END
$vinculo_depois$;

-- 18) o conteudo da tarefa nao fica guardado, mesmo que o aviso o traga.
DO $sem_conteudo$
DECLARE
  v_dono uuid := 'd0000018-0000-0000-0000-000000000001';
  v_ev uuid := 'c0000018-0000-0000-0000-000000000001';
  v_achado int;
BEGIN
  PERFORM public.aplicar_evento_tarefa(v_ev, 'tarefa.concluida', 'promo-tarefas', now(),
    jsonb_build_object('tarefa_dono_id', v_dono, 'dp_colaborador_id', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'),
    jsonb_build_object('sistema_dono', 'promo-tarefas', 'versao_dono', 1, 'origem', 'regra',
                       'titulo', 'CONTEUDO-TITULO', 'descricao', 'CONTEUDO-DESCRICAO',
                       'prazo', now() + interval '1 day', 'concluida_em', now()));
  SELECT count(*) INTO v_achado FROM (
    SELECT to_jsonb(t)::text AS linha FROM public.external_tasks t WHERE t.tarefa_dono_id = v_dono
    UNION ALL SELECT to_jsonb(i)::text FROM public.evento_inbox i WHERE i.evento_id = v_ev
    UNION ALL SELECT to_jsonb(p)::text FROM public.tarefa_pontuada p WHERE p.tarefa_dono_id = v_dono
  ) x WHERE x.linha LIKE '%CONTEUDO-%';
  IF v_achado <> 0 THEN RAISE EXCEPTION 'sem conteudo: % linha(s) guardaram titulo ou descricao', v_achado; END IF;
  IF (SELECT deadline_at FROM public.external_tasks WHERE tarefa_dono_id = v_dono) IS NOT NULL THEN
    RAISE EXCEPTION 'sem conteudo: prazo guardado';
  END IF;
  RAISE NOTICE 'CASO 18 sem conteudo OK: titulo, descricao e prazo nao ficam no banco';
END
$sem_conteudo$;

-- 19) ponto estornado (tarefa reaberta) aparece como estornado na leitura.
DO $estornada$
DECLARE
  v_dono uuid := 'd0000019-0000-0000-0000-000000000001';
  v_ids jsonb := jsonb_build_object('tarefa_dono_id', v_dono, 'dp_colaborador_id', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');
  v_antes boolean;
  v_depois boolean;
BEGIN
  PERFORM public.aplicar_evento_tarefa('c0000019-0000-0000-0000-000000000001', 'tarefa.concluida',
    'promo-tarefas', now(), v_ids,
    jsonb_build_object('sistema_dono', 'promo-tarefas', 'versao_dono', 1, 'origem', 'regra'));
  PERFORM set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
  PERFORM set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
  SELECT estornada INTO v_antes FROM public.minhas_tarefas_pontuadas(200) WHERE tarefa_dono_id = v_dono;
  PERFORM public.aplicar_evento_tarefa('c0000019-0000-0000-0000-000000000002', 'tarefa.reaberta',
    'promo-tarefas', now(), v_ids,
    jsonb_build_object('sistema_dono', 'promo-tarefas', 'versao_dono', 2, 'origem', 'regra'));
  SELECT estornada INTO v_depois FROM public.minhas_tarefas_pontuadas(200) WHERE tarefa_dono_id = v_dono;
  IF v_antes IS NOT FALSE OR v_depois IS NOT TRUE THEN
    RAISE EXCEPTION 'estornada: antes=% depois=%', v_antes, v_depois;
  END IF;
  RAISE NOTICE 'CASO 19 estornada OK: antes=% depois=%', v_antes, v_depois;
END
$estornada$;

-- 20) tarefa reaberta e concluida de novo: o ponto volta a valer uma vez so.
DO $refeita$
DECLARE
  v_dono uuid := 'd0000020-0000-0000-0000-000000000001';
  v_ids jsonb := jsonb_build_object('tarefa_dono_id', v_dono, 'dp_colaborador_id', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');
  v_tipo text[] := ARRAY['tarefa.concluida', 'tarefa.reaberta', 'tarefa.concluida', 'tarefa.concluida'];
  v_versao int[] := ARRAY[1, 2, 3, 3];
  v_xp int[] := ARRAY[]::int[];
  v_base int;
  i int;
BEGIN
  SELECT xp INTO v_base FROM public.profiles WHERE id = '11111111-1111-1111-1111-111111111111';
  FOR i IN 1..4 LOOP
    PERFORM public.aplicar_evento_tarefa(('c0000020-0000-0000-0000-00000000000' || i)::uuid,
      v_tipo[i], 'promo-tarefas', now(), v_ids,
      jsonb_build_object('sistema_dono', 'promo-tarefas', 'versao_dono', v_versao[i], 'origem', 'regra'));
    v_xp := v_xp || (SELECT xp - v_base FROM public.profiles WHERE id = '11111111-1111-1111-1111-111111111111');
  END LOOP;
  IF v_xp <> ARRAY[55, 0, 55, 55] THEN RAISE EXCEPTION 'refeita: saldo apos cada evento %', v_xp; END IF;
  IF (SELECT count(*) FROM public.tarefa_pontuada WHERE tarefa_dono_id = v_dono AND resultado = 'pontuado' AND xp = 55) <> 1 THEN
    RAISE EXCEPTION 'refeita: registro errado';
  END IF;
  RAISE NOTICE 'CASO 20 refeita OK: saldo apos concluida/reaberta/concluida/repetida = %', v_xp;
END
$refeita$;

-- 21) Ponto 1, fora_do_limite (teto de 10000 mais o bonus): nao avanca estado e
-- a reemissao da mesma versao, depois do acerto, paga.
DO $acimadoteto$
DECLARE
  v_dono uuid := 'd0000021-0000-0000-0000-000000000001';
  v_ids jsonb := jsonb_build_object('tarefa_dono_id', v_dono, 'dp_colaborador_id', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');
  v_dados jsonb := jsonb_build_object('sistema_dono', 'promo-tarefas', 'versao_dono', 1, 'origem', 'regra');
  v_r jsonb;
  v_base int;
BEGIN
  SELECT xp INTO v_base FROM public.profiles WHERE id = '11111111-1111-1111-1111-111111111111';
  UPDATE public.tarefa_pontuacao_config SET xp_padrao = 10000 WHERE id;
  v_r := public.aplicar_evento_tarefa('c0000021-0000-0000-0000-000000000001', 'tarefa.concluida',
    'promo-tarefas', now(), v_ids, v_dados);
  IF (v_r ->> 'aplicado')::boolean IS NOT FALSE OR v_r ->> 'motivo' <> 'fora_do_limite' THEN
    RAISE EXCEPTION 'acima do teto: %', v_r;
  END IF;
  IF EXISTS (SELECT 1 FROM public.tarefa_evento_estado WHERE tarefa_dono_id = v_dono) THEN
    RAISE EXCEPTION 'acima do teto: estado nao deveria avancar';
  END IF;
  UPDATE public.tarefa_pontuacao_config SET xp_padrao = 50 WHERE id;
  v_r := public.aplicar_evento_tarefa('c0000021-0000-0000-0000-000000000002', 'tarefa.concluida',
    'promo-tarefas', now(), v_ids, v_dados);
  IF (v_r ->> 'pontuou')::boolean IS NOT TRUE OR v_r ->> 'resultado' <> 'pontuado' THEN
    RAISE EXCEPTION 'acima do teto: reemissao nao pagou: %', v_r;
  END IF;
  IF (SELECT xp FROM public.profiles WHERE id = '11111111-1111-1111-1111-111111111111') <> v_base + 55 THEN
    RAISE EXCEPTION 'acima do teto: saldo errado: %', v_r;
  END IF;
  RAISE NOTICE 'CASO 21 fora_do_limite OK: sem estado; reemissao depois do acerto paga 55';
END
$acimadoteto$;

-- 22) Ponto 2: registro nao_pontuado/origem_propria e trocado quando a tarefa e
-- reaberta e concluida com origem que pontua.
DO $trocaorigem$
DECLARE
  v_dono uuid := 'd0000022-0000-0000-0000-000000000001';
  v_ids jsonb := jsonb_build_object('tarefa_dono_id', v_dono, 'dp_colaborador_id', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');
  v_r jsonb;
BEGIN
  PERFORM public.aplicar_evento_tarefa('c0000022-0000-0000-0000-000000000001', 'tarefa.concluida',
    'promo-tarefas', now(), v_ids, jsonb_build_object('sistema_dono', 'promo-tarefas', 'versao_dono', 1));
  IF (SELECT motivo FROM public.tarefa_pontuada WHERE tarefa_dono_id = v_dono) IS DISTINCT FROM 'origem_propria' THEN
    RAISE EXCEPTION 'troca origem: registro inicial errado';
  END IF;
  PERFORM public.aplicar_evento_tarefa('c0000022-0000-0000-0000-000000000002', 'tarefa.reaberta',
    'promo-tarefas', now(), v_ids, jsonb_build_object('sistema_dono', 'promo-tarefas', 'versao_dono', 2));
  v_r := public.aplicar_evento_tarefa('c0000022-0000-0000-0000-000000000003', 'tarefa.concluida',
    'promo-tarefas', now(), v_ids,
    jsonb_build_object('sistema_dono', 'promo-tarefas', 'versao_dono', 3, 'origem', 'regra'));
  IF (v_r ->> 'pontuou')::boolean IS NOT TRUE OR (v_r ->> 'pontuada_agora')::boolean IS NOT TRUE THEN
    RAISE EXCEPTION 'troca origem: resposta %', v_r;
  END IF;
  IF (SELECT count(*) FROM public.tarefa_pontuada
       WHERE tarefa_dono_id = v_dono AND resultado = 'pontuado' AND motivo IS NULL AND xp = 55 AND coins = 25) <> 1 THEN
    RAISE EXCEPTION 'troca origem: registro continua nao pontuado';
  END IF;
  RAISE NOTICE 'CASO 22 troca de registro OK: origem_propria -> pontuado 55/25';
END
$trocaorigem$;

-- 23) Ponto 3: tarefa.criada em linha que ja existe nao apaga o titulo.
DO $titulo$
DECLARE
  v_dono uuid := 'd0000023-0000-0000-0000-000000000001';
  v_ids jsonb := jsonb_build_object('tarefa_dono_id', v_dono, 'dp_colaborador_id', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');
BEGIN
  PERFORM public.aplicar_evento_tarefa('c0000023-0000-0000-0000-000000000001', 'tarefa.criada',
    'promo-tarefas', now(), v_ids, jsonb_build_object('sistema_dono', 'promo-tarefas', 'versao_dono', 1));
  UPDATE public.external_tasks SET title = 'Titulo real' WHERE tarefa_dono_id = v_dono;
  PERFORM public.aplicar_evento_tarefa('c0000023-0000-0000-0000-000000000002', 'tarefa.criada',
    'promo-tarefas', now(), v_ids, jsonb_build_object('sistema_dono', 'promo-tarefas', 'versao_dono', 2));
  IF (SELECT title FROM public.external_tasks WHERE tarefa_dono_id = v_dono) <> 'Titulo real' THEN
    RAISE EXCEPTION 'titulo: tarefa.criada apagou o titulo';
  END IF;
  RAISE NOTICE 'CASO 23 titulo preservado OK';
END
$titulo$;

-- 25) Ponto ja estornado e nova conclusao recusada: responde sem_regra, nao diz
-- que pontuou, e a reemissao depois do acerto paga. Aviso antigo segue recusado.
DO $estornada_recusada$
DECLARE
  v_dono uuid := 'd0000025-0000-0000-0000-000000000001';
  v_ids jsonb := jsonb_build_object('tarefa_dono_id', v_dono, 'dp_colaborador_id', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');
  v_dados jsonb := jsonb_build_object('sistema_dono', 'promo-tarefas', 'origem', 'regra');
  v_r jsonb;
  v_base int;
BEGIN
  SELECT xp INTO v_base FROM public.profiles WHERE id = '11111111-1111-1111-1111-111111111111';
  PERFORM public.aplicar_evento_tarefa('c0000025-0000-0000-0000-000000000001', 'tarefa.concluida',
    'promo-tarefas', now(), v_ids, v_dados || '{"versao_dono":1}');
  PERFORM public.aplicar_evento_tarefa('c0000025-0000-0000-0000-000000000002', 'tarefa.reaberta',
    'promo-tarefas', now(), v_ids, v_dados || '{"versao_dono":2}');
  UPDATE public.tarefa_pontuacao_config SET xp_padrao = 0, coins_padrao = 0 WHERE id;
  v_r := public.aplicar_evento_tarefa('c0000025-0000-0000-0000-000000000003', 'tarefa.concluida',
    'promo-tarefas', now(), v_ids, v_dados || '{"versao_dono":3}');
  IF (v_r ->> 'aplicado')::boolean IS NOT FALSE OR v_r ->> 'motivo' <> 'sem_regra'
     OR (v_r ->> 'pontuou')::boolean IS NOT FALSE THEN
    RAISE EXCEPTION 'estornada e recusada: %', v_r;
  END IF;
  IF (SELECT count(*) FROM public.tarefa_pontuada
       WHERE tarefa_dono_id = v_dono AND resultado = 'nao_pontuado' AND motivo = 'sem_regra') <> 1 THEN
    RAISE EXCEPTION 'estornada e recusada: registro continua pontuado';
  END IF;
  UPDATE public.tarefa_pontuacao_config SET xp_padrao = 50, coins_padrao = 25 WHERE id;
  v_r := public.aplicar_evento_tarefa('c0000025-0000-0000-0000-000000000004', 'tarefa.concluida',
    'promo-tarefas', now(), v_ids, v_dados || '{"versao_dono":1}');
  IF v_r ->> 'motivo' <> 'fora_de_ordem' THEN
    RAISE EXCEPTION 'estornada e recusada: aviso antigo aceito: %', v_r;
  END IF;
  v_r := public.aplicar_evento_tarefa('c0000025-0000-0000-0000-000000000005', 'tarefa.concluida',
    'promo-tarefas', now(), v_ids, v_dados || '{"versao_dono":3}');
  IF (v_r ->> 'pontuou')::boolean IS NOT TRUE OR (v_r ->> 'xp_earned')::int <> 55
     OR (SELECT xp FROM public.profiles WHERE id = '11111111-1111-1111-1111-111111111111') <> v_base + 55 THEN
    RAISE EXCEPTION 'estornada e recusada: reemissao nao pagou: %', v_r;
  END IF;
  RAISE NOTICE 'CASO 25 estornada e recusada OK: sem_regra, aviso antigo recusado, reemissao paga 55';
END
$estornada_recusada$;

-- 26) Atraso com percentuais zerados nao paga: nao pode ficar como pontuado.
DO $atraso_zerado$
DECLARE
  v_dono uuid := 'd0000026-0000-0000-0000-000000000001';
  v_r jsonb;
BEGIN
  UPDATE public.tarefa_pontuacao_config
     SET percentual_xp_em_atraso = 0, percentual_moedas_em_atraso = 0 WHERE id;
  v_r := public.aplicar_evento_tarefa('c0000026-0000-0000-0000-000000000001', 'tarefa.concluida',
    'promo-tarefas', now(),
    jsonb_build_object('tarefa_dono_id', v_dono, 'dp_colaborador_id', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'),
    jsonb_build_object('sistema_dono', 'promo-tarefas', 'origem', 'regra', 'versao_dono', 1,
                       'atraso_horas_uteis', 3));
  UPDATE public.tarefa_pontuacao_config
     SET percentual_xp_em_atraso = 100, percentual_moedas_em_atraso = 50 WHERE id;
  IF v_r ->> 'motivo' <> 'sem_regra' OR (v_r ->> 'pontuou')::boolean IS NOT FALSE
     OR EXISTS (SELECT 1 FROM public.tarefa_pontuada WHERE tarefa_dono_id = v_dono AND resultado = 'pontuado') THEN
    RAISE EXCEPTION 'atraso zerado: %', v_r;
  END IF;
  RAISE NOTICE 'CASO 26 atraso zerado OK: nao_pontuado/sem_regra';
END
$atraso_zerado$;

-- 24) Ponto 4: o desfazer aborta com registro so nao_pontuado e sem lancamento.
-- Tudo dentro de uma transacao que volta atras.
BEGIN;
DELETE FROM public.economy_grants WHERE kind = 'external_task';
DELETE FROM public.tarefa_pontuada WHERE resultado = 'pontuado';
SELECT count(*) > 0 AS ha_registro FROM public.tarefa_pontuada \gset
SAVEPOINT antes_do_desfazer;
\set ON_ERROR_STOP off
\ir ../../supabase/rollbacks/20261307000000_e289_tarefa_pontuada.down.sql
\set desfazer_abortou :ERROR
ROLLBACK TO SAVEPOINT antes_do_desfazer;
ROLLBACK;
\set ON_ERROR_STOP on
\if :ha_registro
\else
  DO $$ BEGIN RAISE EXCEPTION 'desfazer: sem registro nao_pontuado para provar a guarda'; END $$;
\endif
\if :desfazer_abortou
  \echo 'CASO 24 desfazer OK: abortou e preservou os registros nao pontuados'
\else
  DO $$ BEGIN RAISE EXCEPTION 'desfazer: apagou registros nao pontuados'; END $$;
\endif
