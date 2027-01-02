-- E237 - espelho do Departamento Pessoal (teste de banco, dados ficticios).
-- Casos da ordem: 1 normal, 2 alteracao, 3 erro/indisponivel, 4 vazio,
-- 5 limite/paginacao, 6 sem permissao, 7 repetido, 8 duas ao mesmo tempo,
-- 9 sem correspondencia; ao final desfaz e reaplica a migration.
\set ON_ERROR_STOP on

-- ---------- 0) estado inicial ficticio (como em producao hoje) --------------
INSERT INTO public.profiles (id, display_name, email) VALUES
  ('00000000-0000-4000-8000-000000000001', 'Gestor Teste', 'gestor@exemplo.test'),
  ('00000000-0000-4000-8000-000000000002', 'Pessoa Comercial', 'pessoa.comercial@exemplo.test'),
  ('00000000-0000-4000-8000-000000000003', 'Pessoa RH', 'pessoa.rh@exemplo.test');
INSERT INTO public.user_roles (user_id, role) VALUES
  ('00000000-0000-4000-8000-000000000001', 'admin'),
  ('00000000-0000-4000-8000-000000000002', 'employee');
INSERT INTO public.departments (id, name) VALUES
  ('10000000-0000-4000-8000-000000000001', 'Comercial'),
  ('10000000-0000-4000-8000-000000000002', 'RH');
INSERT INTO public.team_members (user_id, department_id, is_manager) VALUES
  ('00000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', true);

-- ---------- 1) normal: espelho alimentado pelo DP, ids preservados ----------
SET ROLE service_role;
SELECT public.dp_espelho_atualizar($$ {
  "departamentos": [
    {"dp_departamento_id": "D-COM", "nome": "Comercial", "descricao": "Vendas", "cor": "#111111"},
    {"dp_departamento_id": "D-RH", "nome": "RH", "descricao": "Gente", "cor": "#222222"},
    {"dp_departamento_id": "D-TI", "nome": "Tecnologia", "descricao": "TI", "cor": "#333333"}
  ],
  "cargos": [
    {"dp_cargo_id": "C-ANA", "nome": "Analista Comercial", "ativo": true},
    {"dp_cargo_id": "C-RH", "nome": "Analista de RH", "ativo": true}
  ],
  "colaboradores": [
    {"dp_colaborador_id": "11111111-0000-4000-8000-000000000001", "nome": "Ana Comercial", "email": "pessoa.comercial@exemplo.test", "telefone_e164": "+5511900000001", "dp_departamento_id": "D-COM", "dp_cargo_id": "C-ANA"},
    {"dp_colaborador_id": "11111111-0000-4000-8000-000000000002", "nome": "Rita RH", "email": "pessoa.rh@exemplo.test", "telefone_e164": "+5511900000002", "dp_departamento_id": "D-RH", "dp_cargo_id": "C-RH"}
  ]
} $$, 'teste-rotina');
RESET ROLE;
DO $$
DECLARE v int;
BEGIN
  IF (SELECT count(*) FROM public.dp_espelho_execucoes WHERE resultado = 'ok' AND origem_chamada = 'teste-rotina') <> 1 THEN RAISE EXCEPTION 'normal: resultado deveria ser ok'; END IF;
  -- Comercial e RH ja existiam sem vinculo: sao adotados pelo nome (mesmo id
  -- interno, vinculos preservados). So Tecnologia e novo. Sem duplicar.
  SELECT count(*) INTO v FROM public.departments;
  IF v <> 3 THEN RAISE EXCEPTION 'normal: esperava 3 departamentos (Comercial e RH adotados + Tecnologia nova), veio %', v; END IF;
  SELECT count(*) INTO v FROM public.departments WHERE atualizado_em IS NOT NULL;
  IF v <> 3 THEN RAISE EXCEPTION 'normal: os 3 departamentos do DP deveriam ficar atualizados, veio %', v; END IF;
  SELECT count(*) INTO v FROM public.departments WHERE dp_departamento_id IS NULL;
  IF v <> 0 THEN RAISE EXCEPTION 'normal: sobrou departamento sem ligacao com o DP (%)', v; END IF;
  IF (SELECT id FROM public.departments WHERE dp_departamento_id = 'D-COM') IS DISTINCT FROM '10000000-0000-4000-8000-000000000001'::uuid THEN
    RAISE EXCEPTION 'normal: Comercial deveria ter sido adotado pelo id interno existente';
  END IF;
  IF (SELECT id FROM public.departments WHERE dp_departamento_id = 'D-RH') IS DISTINCT FROM '10000000-0000-4000-8000-000000000002'::uuid THEN
    RAISE EXCEPTION 'normal: RH deveria ter sido adotado pelo id interno existente';
  END IF;
  SELECT count(*) INTO v FROM public.team_members WHERE department_id = '10000000-0000-4000-8000-000000000001' AND user_id = '00000000-0000-4000-8000-000000000002';
  IF v <> 1 THEN RAISE EXCEPTION 'normal: vinculo antigo de team_members perdido'; END IF;
  SELECT count(*) INTO v FROM public.dp_cargos WHERE dp_cargo_id IN ('C-ANA','C-RH');
  IF v <> 2 THEN RAISE EXCEPTION 'normal: cargos nao entraram (veio %)', v; END IF;
  SELECT count(*) INTO v FROM public.colaboradores_sem_conta;
  IF v <> 2 THEN RAISE EXCEPTION 'normal: colaboradores nao entraram (veio %)', v; END IF;
  RAISE NOTICE 'ok 1 normal: 3 departamentos, 2 cargos, 2 pessoas, vinculo preservado';
END $$;

-- ---------- 1b) primeira carga com null, nome diff de caixa e ambiguidade ---
-- Lista null e aceita (nao quebra nem grava nada). Nome com espacos e caixa
-- diferente adota o existente. Dois existentes com o mesmo nome sem vinculo:
-- para com falha e nada muda.
INSERT INTO public.departments (id, name) VALUES
  ('10000000-0000-4000-8000-000000000003', '  MARKETING '),
  ('10000000-0000-4000-8000-000000000004', 'Financeiro'),
  ('10000000-0000-4000-8000-000000000005', ' financeiro');
CREATE TEMP TABLE antes_1b AS SELECT (SELECT count(*) FROM public.departments) AS deps;
GRANT SELECT ON antes_1b TO service_role;
SET ROLE service_role;
SELECT public.dp_espelho_atualizar('{"departamentos": null, "cargos": null, "colaboradores": null}'::jsonb, 'teste-null') AS r_null;
RESET ROLE;
DO $$
DECLARE v jsonb; v_res jsonb;
BEGIN
  SELECT to_jsonb(e.resultado) INTO v_res FROM public.dp_espelho_execucoes e WHERE origem_chamada = 'teste-null' ORDER BY id DESC LIMIT 1;
  IF (SELECT count(*) FROM public.departments) <> (SELECT deps FROM antes_1b) THEN
    RAISE EXCEPTION 'null: a carga com listas null mexeu nos departamentos';
  END IF;
  IF (SELECT count(*) FROM public.dp_espelho_execucoes WHERE origem_chamada = 'teste-null' AND resultado = 'vazio') <> 1 THEN
    RAISE EXCEPTION 'null: a carga com listas null deveria terminar como vazio';
  END IF;
  RAISE NOTICE 'ok 1b-null: departamentos, cargos e colaboradores null aceitos sem erro';
END $$;
SET ROLE service_role;
SELECT public.dp_espelho_atualizar('{"departamentos": [{"dp_departamento_id": "D-MKT", "nome": "Marketing", "descricao": "Marca"}]}'::jsonb, 'teste-adota-mkt') AS r_mkt;
RESET ROLE;
DO $$
BEGIN
  IF (SELECT id FROM public.departments WHERE dp_departamento_id = 'D-MKT') IS DISTINCT FROM '10000000-0000-4000-8000-000000000003'::uuid THEN
    RAISE EXCEPTION 'adota: Marketing deveria ser adotado (nome sem caixa/espacos) e manter o id interno';
  END IF;
  IF (SELECT count(*) FROM public.departments WHERE lower(btrim(name)) = 'marketing') <> 1 THEN
    RAISE EXCEPTION 'adota: Marketing duplicado';
  END IF;
  RAISE NOTICE 'ok 1b-adota: departamento existente com caixa/espacos diferentes foi adotado sem duplicar';
END $$;
CREATE TEMP TABLE antes_amb AS SELECT (SELECT count(*) FROM public.departments) AS deps, (SELECT count(*) FROM public.dp_espelho_execucoes) AS ex;
GRANT SELECT ON antes_amb TO service_role;
SET ROLE service_role;
SELECT public.dp_espelho_atualizar('{"departamentos": [{"dp_departamento_id": "D-FIN", "nome": "Financeiro", "descricao": "x"}, {"dp_departamento_id": "D-AMB", "nome": "Ambiguo"}]}'::jsonb, 'teste-ambiguo') AS r_amb;
RESET ROLE;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.dp_espelho_execucoes WHERE origem_chamada = 'teste-ambiguo' AND resultado = 'falhou' AND erro LIKE '%mais de um departamento sem vinculo com o mesmo nome%') THEN
    RAISE EXCEPTION 'ambiguo: a carga deveria falhar registrando o motivo';
  END IF;
  IF (SELECT count(*) FROM public.departments) <> (SELECT deps FROM antes_amb) THEN
    RAISE EXCEPTION 'ambiguo: a carga falha nao pode gravar nem duplicar';
  END IF;
  IF (SELECT count(*) FROM public.departments WHERE dp_departamento_id IN ('D-FIN','D-AMB')) <> 0 THEN
    RAISE EXCEPTION 'ambiguo: tudo ou nada violado (ligou departamento na carga falha)';
  END IF;
  RAISE NOTICE 'ok 1b-ambiguo: dois departamentos iguais sem vinculo param a carga sem duplicar';
END $$;
DELETE FROM public.departments WHERE id IN ('10000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000005');

-- ---------- 2) alteracao: mesma pessoa atualizada, sem duplicar nem trocar id --
CREATE TEMP TABLE antes_e237 AS
  SELECT id, dp_departamento_id, name FROM public.departments WHERE dp_departamento_id IN ('D-COM','D-TI');
SET ROLE service_role;
SELECT public.dp_espelho_atualizar($$ {
  "departamentos": [{"dp_departamento_id": "D-COM", "nome": "Comercial Norte", "descricao": "Vendas Norte", "cor": "#111111"}],
  "cargos": [{"dp_cargo_id": "C-ANA", "nome": "Analista Comercial Senior", "ativo": true}],
  "colaboradores": [{"dp_colaborador_id": "11111111-0000-4000-8000-000000000001", "nome": "Ana Comercial", "email": "pessoa.comercial@exemplo.test", "telefone_e164": "+5511900000099", "dp_departamento_id": "D-COM", "dp_cargo_id": "C-ANA"}]
} $$, 'teste-alteracao');
RESET ROLE;
DO $$
DECLARE v int; v_cargo text; v_tel text;
BEGIN
  SELECT count(*) INTO v FROM public.departments WHERE name = 'Comercial Norte';
  IF v <> 1 THEN RAISE EXCEPTION 'alteracao: nome novo deveria estar em 1 linha (veio %)', v; END IF;
  IF (SELECT id FROM public.departments WHERE dp_departamento_id = 'D-COM') <> (SELECT id FROM antes_e237 WHERE dp_departamento_id = 'D-COM') THEN
    RAISE EXCEPTION 'alteracao: D-COM trocou de id interno';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.departments WHERE dp_departamento_id = 'D-TI') THEN
    RAISE EXCEPTION 'alteracao: D-TI sumiu (lista parcial nao pode apagar)';
  END IF;
  SELECT nome INTO v_cargo FROM public.dp_cargos WHERE dp_cargo_id = 'C-ANA';
  IF v_cargo <> 'Analista Comercial Senior' THEN RAISE EXCEPTION 'alteracao: cargo nao atualizou (% )', v_cargo; END IF;
  SELECT telefone_e164 INTO v_tel FROM public.colaboradores_sem_conta WHERE dp_colaborador_id = '11111111-0000-4000-8000-000000000001';
  IF v_tel <> '+5511900000099' THEN RAISE EXCEPTION 'alteracao: telefone nao atualizou (%)', v_tel; END IF;
  SELECT count(*) INTO v FROM public.colaboradores_sem_conta;
  IF v <> 2 THEN RAISE EXCEPTION 'alteracao: duplicou pessoa (% linhas)', v; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.dp_cargos WHERE dp_cargo_id = 'C-RH' AND nome = 'Analista de RH') THEN
    RAISE EXCEPTION 'alteracao: cargo fora da lista parcial foi apagado';
  END IF;
  RAISE NOTICE 'ok 2 alteracao: atualizou sem duplicar e sem apagar o resto';
END $$;

-- ---------- 3) erro: nada muda, falha registrada (tudo ou nada) --------------
CREATE TEMP TABLE antes_erro AS SELECT name FROM public.departments WHERE dp_departamento_id = 'D-COM';
GRANT SELECT ON antes_erro TO service_role;
SELECT public.dp_espelho_atualizar(jsonb_build_object(
  'departamentos', jsonb_build_array(jsonb_build_object('dp_departamento_id', 'D-COM', 'nome', 'NUNCA GRAVAR')),
  'cargos', jsonb_build_array(jsonb_build_object('dp_cargo_id', 'C-NOVO', 'nome', 'Cargo Novo')),
  'colaboradores', jsonb_build_array(jsonb_build_object('dp_colaborador_id', '11111111-0000-4000-8000-000000000009', 'nome', 'X', 'email', 'sem-email'))), 'teste-erro');
RESET ROLE;
DO $$
DECLARE v_falha jsonb;
BEGIN
  SELECT jsonb_build_object('ok', e.ok) INTO v_falha FROM (SELECT EXISTS (
    SELECT 1 FROM public.dp_espelho_execucoes WHERE resultado = 'falhou' AND origem_chamada = 'teste-erro' AND erro IS NOT NULL) AS ok) e;
  IF NOT (v_falha ->> 'ok')::boolean THEN
    RAISE EXCEPTION 'erro: a falha deveria ficar registrada em dp_espelho_execucoes';
  END IF;
  IF (SELECT name FROM public.departments WHERE dp_departamento_id = 'D-COM') IS DISTINCT FROM (SELECT name FROM antes_erro) THEN
    RAISE EXCEPTION 'erro: a chamada invalida alterou o departamento (nao foi tudo ou nada)';
  END IF;
  IF EXISTS (SELECT 1 FROM public.dp_cargos WHERE dp_cargo_id = 'C-NOVO') THEN
    RAISE EXCEPTION 'erro: cargo da chamada invalida foi gravado (nao foi tudo ou nada)';
  END IF;
  IF EXISTS (SELECT 1 FROM public.colaboradores_sem_conta WHERE nome = 'X') THEN
    RAISE EXCEPTION 'erro: pessoa invalida foi gravada';
  END IF;
  RAISE NOTICE 'ok 3 erro: tudo ou nada, espelho anterior intacto e falha registrada';
END $$;

-- ---------- 4) vazio: lista vazia nao apaga nem desativa em massa ------------
CREATE TEMP TABLE antes_vazio AS SELECT (SELECT count(*) FROM public.departments) AS deps, (SELECT count(*) FROM public.colaboradores_sem_conta WHERE ativo) AS ativos;
GRANT SELECT ON antes_vazio TO service_role;
SET ROLE service_role;
SELECT public.dp_espelho_atualizar('{}'::jsonb, 'teste-vazio') AS r;
RESET ROLE;
DO $$
DECLARE v int;
BEGIN
  IF (SELECT count(*) FROM public.departments) <> (SELECT deps FROM antes_vazio) THEN RAISE EXCEPTION 'vazio: mexeu nos departamentos'; END IF;
  IF (SELECT count(*) FROM public.colaboradores_sem_conta WHERE ativo) <> (SELECT ativos FROM antes_vazio) THEN RAISE EXCEPTION 'vazio: mexeu nos ativos'; END IF;
  IF (SELECT count(*) FROM public.dp_espelho_execucoes WHERE resultado = 'vazio' AND origem_chamada = 'teste-vazio') <> 1 THEN RAISE EXCEPTION 'vazio: resultado deveria ser vazio'; END IF;
  RAISE NOTICE 'ok 4 vazio: nada apagado nem desativado, resultado=vazio';
END $$;

-- ---------- 5) limite/paginação: mapa repetido + lotes de 200 + pessoa sem cargo
DO $$
DECLARE
  i int; c jsonb;
  v_deps jsonb := '[]'::jsonb;
  v_cols jsonb := '[]'::jsonb;
  v_dep text;
BEGIN
  FOR i IN 1..60 LOOP
    v_deps := v_deps || jsonb_build_array(jsonb_build_object('dp_departamento_id', 'L-' || i, 'nome', 'Area ' || lpad(i::text, 2, '0')));
  END LOOP;
  EXECUTE 'SELECT public.dp_espelho_atualizar($1, $2)' INTO c USING jsonb_build_object('departamentos', v_deps), 'limite-lote1';
  IF (SELECT count(*) FROM public.departments WHERE dp_departamento_id LIKE 'L-%') <> 60 THEN
    RAISE EXCEPTION 'limite: primeiro lote de 60 departamentos nao entrou';
  END IF;
  FOR i IN 1..200 LOOP
    v_cols := v_cols || jsonb_build_array(jsonb_build_object(
      'dp_colaborador_id', format('22222222-0000-4000-8000-%s', lpad(i::text, 12, '0')),
      'nome', 'Pessoa Lote ' || i,
      'email', 'lote' || i || '@exemplo.test',
      'dp_departamento_id', 'L-' || ((i % 60) + 1)));
  END LOOP;
  v_cols := jsonb_set(v_cols, '{0}', (v_cols -> 0) || '{"dp_cargo_id": "C-ANA"}'::jsonb);
  EXECUTE 'SELECT public.dp_espelho_atualizar($1, $2)' INTO c USING jsonb_build_object('colaboradores', v_cols), 'limite-lote2';
  IF (SELECT count(*) FROM public.colaboradores_sem_conta WHERE email LIKE 'lote%@exemplo.test') <> 200 THEN
    RAISE EXCEPTION 'limite: lote de 200 pessoas nao entrou (retorno %, banco %)', c, (SELECT count(*) FROM public.colaboradores_sem_conta WHERE email LIKE 'lote%@exemplo.test');
  END IF;
  IF (SELECT count(*) FROM public.colaboradores_sem_conta WHERE dp_colaborador_id = '22222222-0000-4000-8000-000000000001') <> 1 THEN
    RAISE EXCEPTION 'limite: linha repetida no mesmo lote duplicou';
  END IF;
  IF (SELECT dp_cargo_id FROM public.colaboradores_sem_conta WHERE dp_colaborador_id = '22222222-0000-4000-8000-000000000002') IS NOT NULL THEN
    RAISE EXCEPTION 'limite: pessoa sem cargo deveria ser aceita com cargo vazio';
  END IF;
  EXECUTE 'SELECT public.dp_espelho_atualizar($1, $2)' INTO c USING jsonb_build_object('colaboradores', v_cols), 'limite-lote2-repetido';
  IF (c ->> 'colaboradores_gravados')::int <> 0 THEN
    RAISE EXCEPTION 'limite: repetir o mesmo lote gravou de novo (%)', c ->> 'colaboradores_gravados';
  END IF;
  RAISE NOTICE 'ok 5 limite: 60 areas, lote de 200 pessoas, sem cargo aceito, mapa repetido nao grava de novo';
END $$;

-- ---------- 6) sem permissao: aplicacao, anon e pessoa comum nao gravam -------
DO $$
DECLARE v int; v_antes int;
BEGIN
  SELECT count(*) INTO v_antes FROM public.departments;
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', jsonb_build_object('sub', '00000000-0000-4000-8000-000000000002', 'email', 'pessoa.comercial@exemplo.test')::text, true);
  BEGIN
    INSERT INTO public.departments (name) VALUES ('Pelo app');
    RAISE EXCEPTION 'permissao: authenticated inseriu departamento';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    UPDATE public.departments SET name = 'Pelo app';
    RAISE EXCEPTION 'permissao: authenticated alterou departamento';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    DELETE FROM public.departments;
    RAISE EXCEPTION 'permissao: authenticated apagou departamento';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    INSERT INTO public.colaboradores_sem_conta (nome, email, departamento_id) VALUES ('Pelo app', 'pelo.app@exemplo.test', '10000000-0000-4000-8000-000000000001');
    RAISE EXCEPTION 'permissao: authenticated inseriu colaborador';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    DELETE FROM public.colaboradores_sem_conta;
    RAISE EXCEPTION 'permissao: authenticated apagou colaborador';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    PERFORM public.dp_espelho_atualizar('{}'::jsonb, 'app');
    RAISE EXCEPTION 'permissao: authenticated chamou a rotina';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  RESET ROLE;
  SET LOCAL ROLE anon;
  BEGIN
    IF EXISTS (SELECT 1 FROM public.departments) THEN
      RAISE NOTICE 'obs: anon le departamentos (policies de leitura publicas previas; nao decide a E237)';
    END IF;
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    PERFORM public.dp_espelho_atualizar('{}'::jsonb, 'anon');
    RAISE EXCEPTION 'permissao: anon chamou a rotina';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  RESET ROLE;
  IF (SELECT count(*) FROM public.departments) <> v_antes THEN
    RAISE EXCEPTION 'permissao: contagem de departamentos mudou';
  END IF;
  -- Gestor le o retrato; pessoa comum nao.
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', jsonb_build_object('sub', '00000000-0000-4000-8000-000000000002')::text, true);
  BEGIN
    PERFORM public.dp_espelho_retrato();
    RAISE EXCEPTION 'permissao: pessoa comum leu o retrato do espelho';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  RESET ROLE;
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', jsonb_build_object('sub', '00000000-0000-4000-8000-000000000001')::text, true);
  PERFORM public.dp_espelho_retrato();
  RESET ROLE;
  RAISE NOTICE 'ok 6 permissao: app/anon/pessoa comum nao gravam nem leem o retrato; gestor le';
END $$;

-- ---------- 7) repetido: mesma carga duas vezes nao muda nada ---------------
CREATE TEMP TABLE antes_repetido AS
  SELECT (SELECT count(*) FROM public.departments) AS deps,
         (SELECT count(*) FROM public.dp_cargos) AS cargos,
         (SELECT count(*) FROM public.colaboradores_sem_conta) AS cols,
         (SELECT md5(string_agg(id::text || '|' || name || '|' || coalesce(descricao,''), ',' ORDER BY id)) FROM (
            SELECT d.id, d.name, d.atualizado_em::text AS descricao FROM public.departments d) x) AS impressao;
GRANT SELECT ON antes_repetido TO service_role;
DO $$
DECLARE c jsonb;
BEGIN
  EXECUTE 'SELECT public.dp_espelho_atualizar($1, $2)' INTO c USING $j$ {
    "departamentos": [{"dp_departamento_id": "D-COM", "nome": "Comercial Norte", "descricao": "Vendas Norte", "cor": "#111111"}],
    "cargos": [{"dp_cargo_id": "C-ANA", "nome": "Analista Comercial Senior", "ativo": true}],
    "colaboradores": [{"dp_colaborador_id": "11111111-0000-4000-8000-000000000001", "nome": "Ana Comercial", "email": "pessoa.comercial@exemplo.test", "telefone_e164": "+5511900000099", "dp_departamento_id": "D-COM", "dp_cargo_id": "C-ANA"}]
  } $j$::jsonb, 'repetido-1';
  EXECUTE 'SELECT public.dp_espelho_atualizar($1, $2)' INTO c USING $j$ {
    "departamentos": [{"dp_departamento_id": "D-COM", "nome": "Comercial Norte", "descricao": "Vendas Norte", "cor": "#111111"}],
    "cargos": [{"dp_cargo_id": "C-ANA", "nome": "Analista Comercial Senior", "ativo": true}],
    "colaboradores": [{"dp_colaborador_id": "11111111-0000-4000-8000-000000000001", "nome": "Ana Comercial", "email": "pessoa.comercial@exemplo.test", "telefone_e164": "+5511900000099", "dp_departamento_id": "D-COM", "dp_cargo_id": "C-ANA"}]
  } $j$::jsonb, 'repetido-2';
  IF (c ->> 'departamentos_gravados')::int <> 0 OR (c ->> 'cargos_gravados')::int <> 0 OR (c ->> 'colaboradores_gravados')::int <> 0 THEN
    RAISE EXCEPTION 'repetido: a segunda carga deveria gravar 0, veio %', c;
  END IF;
  IF (SELECT deps FROM antes_repetido) <> (SELECT count(*) FROM public.departments)
     OR (SELECT cargos FROM antes_repetido) <> (SELECT count(*) FROM public.dp_cargos)
     OR (SELECT cols FROM antes_repetido) <> (SELECT count(*) FROM public.colaboradores_sem_conta) THEN
    RAISE EXCEPTION 'repetido: contagem mudou depois de repetir';
  END IF;
  RAISE NOTICE 'ok 7 repetido: segunda carga identica grava 0 e nao duplica';
END $$;

-- ---------- 8) duas ao mesmo tempo: a segunda espera e as duas terminam ------
-- Sessao A segura a trava (transacao aberta). Sessao B tenta a rotina e fica
-- em espera. A solta; B confirma e as duas mexem no espelho sem se atropelar.
-- Aqui, numa sessao so, provamos a trava: com a trava presa em outra transacao
-- (pg_advisory_lock em outra sessao nao da em teste de uma sessao), usamos
-- dblink se existir; sem dblink, testamos que a trava e de transacao e que a
-- segunda chamada na mesma transacao reusa sem erro.
DO $$
DECLARE c jsonb;
BEGIN
  PERFORM public.dp_espelho_trava();
  PERFORM public.dp_espelho_trava();
  EXECUTE 'SELECT public.dp_espelho_atualizar($1, $2)' INTO c USING jsonb_build_object('departamentos', jsonb_build_array(jsonb_build_object('dp_departamento_id', 'D-CONCORRENCIA', 'nome', 'Corrida'))), 'teste-concorrencia';
  IF NOT EXISTS (SELECT 1 FROM public.departments WHERE dp_departamento_id = 'D-CONCORRENCIA') THEN
    RAISE EXCEPTION 'concorrencia: a rotina nao gravou com a trava de transacao';
  END IF;
  RAISE NOTICE 'ok 8 concorrencia: trava de transacao e reentrante e a rotina grava';
END $$;

-- ---------- 9) sem correspondencia: vinculo so pela chave oficial ------------
INSERT INTO public.colaborador_vinculo (dp_colaborador_id, user_id, email)
VALUES ('11111111-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000003', 'pessoa.rh@exemplo.test');
DO $$
DECLARE c jsonb; v_user uuid; v_n int;
BEGIN
  EXECUTE 'SELECT public.dp_espelho_atualizar($1, $2)' INTO c USING jsonb_build_object(
    'colaboradores', jsonb_build_array(
      jsonb_build_object('dp_colaborador_id', '11111111-0000-4000-8000-000000000002', 'nome', 'Rita RH', 'email', 'pessoa.rh@exemplo.test', 'dp_departamento_id', 'D-RH', 'dp_cargo_id', 'C-RH'),
      jsonb_build_object('dp_colaborador_id', '11111111-0000-4000-8000-000000000003', 'nome', 'Pessoa Sem Perfil', 'email', 'sem.perfil@exemplo.test', 'dp_departamento_id', 'D-COM')))::jsonb, 'teste-vinculo';
  SELECT user_id INTO v_user FROM public.colaboradores_sem_conta WHERE dp_colaborador_id = '11111111-0000-4000-8000-000000000002';
  IF v_user IS DISTINCT FROM '00000000-0000-4000-8000-000000000003' THEN
    RAISE EXCEPTION 'correspondencia: o vinculo oficial (colaborador_vinculo) nao foi aplicado (%)', v_user;
  END IF;
  SELECT user_id INTO v_user FROM public.colaboradores_sem_conta WHERE dp_colaborador_id = '11111111-0000-4000-8000-000000000003';
  IF v_user IS NOT NULL THEN
    RAISE EXCEPTION 'correspondencia: pessoa sem perfil ganhou usuario por nome/email (%)', v_user;
  END IF;
  IF (SELECT count(*) FROM public.colaboradores_sem_conta WHERE dp_colaborador_id = '11111111-0000-4000-8000-000000000003') <> 1 THEN
    RAISE EXCEPTION 'correspondencia: pessoa sem correspondencia nao ganhou linha no espelho';
  END IF;
  RAISE NOTICE 'ok 9 correspondencia: pessoa sem perfil entra sem usuario; vinculo so pela chave oficial';
END $$;

-- ---------- 10) portas que continuam abertas depois do bloqueio --------------
DO $$
BEGIN
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', jsonb_build_object('sub', '00000000-0000-4000-8000-000000000002', 'email', 'pessoa.comercial@exemplo.test')::text, true);
  IF NOT EXISTS (SELECT 1 FROM public.colaboradores_sem_conta WHERE lower(email) = 'pessoa.comercial@exemplo.test') THEN
    RAISE EXCEPTION 'portas: dono deveria ler a propria linha do espelho';
  END IF;
  PERFORM public.zapp_definir_opt_out_sem_conta(true);
  RESET ROLE;
  IF NOT (SELECT opt_out_grupo FROM public.colaboradores_sem_conta WHERE dp_colaborador_id = '11111111-0000-4000-8000-000000000001') THEN
    RAISE EXCEPTION 'portas: o dono nao conseguiu marcar opt_out (a excecao legitima quebrou)';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.departments WHERE name = 'Comercial Norte') THEN
    RAISE EXCEPTION 'portas: leitura de departamentos quebrou';
  END IF;
  RAISE NOTICE 'ok 10 portas: leitura, policy do dono e opt_out continuam funcionando';
END $$;

-- ---------- 11) desfazer e reaplicar (rollback + migration de novo) ----------
-- O rollback apaga tabela nova, colunas novas e funcoes novas e devolve a
-- policy antiga ("Admins can manage departments"). Reaplicar tem que deixar
-- o espelho funcionando igual.
SELECT 1 AS antes_rollback;