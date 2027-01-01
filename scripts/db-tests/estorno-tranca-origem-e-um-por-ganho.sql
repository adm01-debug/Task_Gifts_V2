-- E456 (2.7): prova do estorno com a origem trancada e um so estorno por ganho.
-- Conferencia do #1272 (itens 3, 4 e 5). Repositorio publico: so os resultados.
-- Banco descartavel (scripts/db-tests/rodar.sh), nunca producao. Sai por RAISE
-- NOTICE e nao muda dado nenhum fora do banco de ensaio.
-- Uso: scripts/db-tests/rodar.sh scripts/db-tests/estorno-tranca-origem-e-um-por-ganho.sql
-- A cadeia e as migrations vem do scripts/db-tests/sugestao.yml.

-- 0) A cerca unica esta no lugar (indice parcial em estorna_id).
DO $confere_indice$
DECLARE v_def text;
BEGIN
  SELECT indexdef INTO v_def FROM pg_indexes
   WHERE schemaname = 'public' AND indexname = 'extrato_pontos_um_estorno_por_origem';
  IF v_def IS NULL OR v_def NOT LIKE 'CREATE UNIQUE INDEX%' OR v_def NOT LIKE '%estorna_id%' OR v_def NOT LIKE '%WHERE%' THEN
    RAISE EXCEPTION 'indice unico em estorna_id ausente ou sem o WHERE (parcial): %', coalesce(v_def, 'sumiu');
  END IF;
  RAISE NOTICE 'cerca unica ok: %', v_def;
END
$confere_indice$;

-- Usuario de ensaio e admin que executa o estorno (auth.uid() = admin por
-- request.jwt.claim.sub, o GUC que o esquema do ensaio le).
CREATE TEMP TABLE IF NOT EXISTS estorno_ensaio_user (id uuid);
TRUNCATE estorno_ensaio_user;
INSERT INTO estorno_ensaio_user VALUES (gen_random_uuid());
INSERT INTO public.profiles (id) VALUES ((SELECT id FROM estorno_ensaio_user));

-- 1) Chamadas em sequencia: o 1o estorno leva o ganho mais recente; o 2o leva o
--    outro ganho (o estornado nao e' tocado de novo); o 3o devolve estornado=false.
DO $sequencia$
DECLARE
  v_uid uuid := (SELECT id FROM estorno_ensaio_user);
  v_admin uuid := gen_random_uuid();
  v_a jsonb; v_b jsonb; v_c jsonb;
  v_n integer;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', v_admin::text, true);
  INSERT INTO public.extrato_pontos (user_id, tipo, pontos, explicacao, criado_em)
  VALUES
    (v_uid, 'teste_rev', 30, 'tarefa de 30', now() - interval '2 hours'),
    (v_uid, 'teste_rev', 50, 'tarefa de 50', now() - interval '1 hour');

  v_a := public.estornar_ganho_da_tarefa(v_uid, 'teste_rev', 'tarefa de 50 reabriu');
  IF NOT (v_a ->> 'estornado')::boolean OR (v_a ->> 'pontos')::integer <> -50 THEN
    RAISE EXCEPTION '1o estorno devia levar o ganho de 50: %', v_a;
  END IF;
  v_b := public.estornar_ganho_da_tarefa(v_uid, 'teste_rev', 'tarefa de 30 reabriu');
  IF NOT (v_b ->> 'estornado')::boolean OR (v_b ->> 'pontos')::integer <> -30 THEN
    RAISE EXCEPTION '2o estorno devia levar o ganho de 30: %', v_b;
  END IF;
  v_c := public.estornar_ganho_da_tarefa(v_uid, 'teste_rev', 'repetido');
  IF (v_c ->> 'estornado')::boolean THEN
    RAISE EXCEPTION '3o estorno devia devolver estornado=false: %', v_c;
  END IF;

  SELECT count(*) INTO v_n FROM public.extrato_pontos
   WHERE user_id = v_uid AND tipo = 'estorno_ganho';
  IF v_n <> 2 THEN
    RAISE EXCEPTION 'sequencia: % estorno(s) gravado(s) (esperado 2)', v_n;
  END IF;
  SELECT count(*) INTO v_n
    FROM public.extrato_pontos e
    JOIN public.extrato_pontos o ON o.id = e.estorna_id
   WHERE e.user_id = v_uid AND e.pontos = -o.pontos;
  IF v_n <> 2 THEN
    RAISE EXCEPTION 'sequencia: % par(es) origem/estorno com valores opostos (esperado 2)', v_n;
  END IF;
  RAISE NOTICE 'sequencia ok: (30,50)->estorna 50->estorna 30->false; 2 estornos, cada um na sua origem';
END
$sequencia$;

-- 2) Item 4: o estorno copia o vale_de_verdade do ganho de origem.
DO $vale$
DECLARE
  v_uid uuid := gen_random_uuid();
  v_r jsonb;
  v_origem_vale boolean;
  v_estorno_vale boolean;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', (SELECT id::text FROM estorno_ensaio_user), true);
  INSERT INTO public.profiles (id) VALUES (v_uid);
  INSERT INTO public.extrato_pontos (user_id, tipo, pontos, vale_de_verdade, explicacao)
  VALUES (v_uid, 'teste_rev', 50, true, 'ganho real');
  v_r := public.estornar_ganho_da_tarefa(v_uid, 'teste_rev', 'reabriu');
  IF NOT (v_r ->> 'estornado')::boolean THEN
    RAISE EXCEPTION 'estorno do ganho real nao estornou: %', v_r;
  END IF;
  SELECT o.vale_de_verdade, e.vale_de_verdade INTO v_origem_vale, v_estorno_vale
    FROM public.extrato_pontos o
    JOIN public.extrato_pontos e ON e.estorna_id = o.id
   WHERE o.user_id = v_uid AND o.tipo = 'teste_rev';
  IF v_origem_vale IS DISTINCT FROM v_estorno_vale THEN
    RAISE EXCEPTION 'vale do estorno (%) diferente do vale da origem (%)', v_estorno_vale, v_origem_vale;
  END IF;
  RAISE NOTICE 'vale ok: origem_vale=% estorno_vale=%', v_origem_vale, v_estorno_vale;
END
$vale$;

-- 3) Cerca estrutural: o banco nao aceita um segundo estorno do mesmo ganho.
DO $cerca$
DECLARE
  v_uid uuid := gen_random_uuid();
  v_origem uuid;
  v_dev text;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', (SELECT id::text FROM estorno_ensaio_user), true);
  INSERT INTO public.profiles (id) VALUES (v_uid);
  INSERT INTO public.extrato_pontos (user_id, tipo, pontos, explicacao)
  VALUES (v_uid, 'teste_rev', 40, 'ganho com estorno')
  RETURNING id INTO v_origem;
  INSERT INTO public.extrato_pontos (user_id, tipo, pontos, estorna_id, explicacao)
  VALUES (v_uid, 'estorno_ganho', -40, v_origem, 'estorno 1');
  BEGIN
    INSERT INTO public.extrato_pontos (user_id, tipo, pontos, estorna_id, explicacao)
    VALUES (v_uid, 'estorno_ganho', -40, v_origem, 'estorno 2');
    RAISE EXCEPTION 'cerca: o banco aceitou 2 estornos do mesmo ganho';
  EXCEPTION WHEN unique_violation THEN
    GET STACKED DIAGNOSTICS v_dev = CONSTRAINT_NAME;
    RAISE NOTICE 'cerca ok: 2o estorno do mesmo ganho recusado por %', v_dev;
  END;
END
$cerca$;

-- 4) Simultaneo: a janela A tranca a origem, espera e grava o estorno; a janela B
--    comeca no meio, espera a A e devolve estornado=false. Sai um so estorno de -50.
--    As janelas sao sessoes psql filhas no mesmo socket do ensaio (PGHOST/PGPORT).
SELECT id AS ensaio_uid, id AS ensaio_admin FROM estorno_ensaio_user \gset
INSERT INTO public.extrato_pontos (user_id, tipo, pontos, explicacao, criado_em)
VALUES (:'ensaio_uid', 'teste_sim', 50, 'ganho para simultaneo', now() - interval '10 minutes');
\setenv EN_UID :ensaio_uid
\setenv EN_ADMIN :ensaio_admin
-- As janelas rodam no mesmo cluster desta sessao: o ensaio descobre o socket e a
-- porta pela propria conexao (inet_server_addr, inet_server_port, unix_socket_directories).
\setenv EN_JANELA /var/tmp/estorno-ensaio-janela.sql
\! printf '%s\n' "select set_config('request.jwt.claim.sub', :'a', false);" "begin;" "select public.estornar_ganho_da_tarefa(:'u', 'teste_sim', :'m');" "select pg_sleep(2);" "commit;" > "$EN_JANELA"
\! bash -c 'rm -f /var/tmp/estorno-ensaio-comum.txt'
SELECT set_config('ensaio.sock', coalesce(nullif(current_setting('unix_socket_directories', true), ''), '/var/tmp'), false) AS sock \gset
SELECT set_config('ensaio.porta', current_setting('port'), false) AS porta \gset
\setenv PGHOST :sock
\setenv PGPORT :porta
\! bash -c 'export PGUSER=postgres PGHOST="$PGHOST" PGPORT="$PGPORT"; psql -qAt -v a="$EN_ADMIN" -v u="$EN_UID" -v m="janela A" -f "$EN_JANELA" | grep estornado > /var/tmp/estorno-ensaio-comum.txt & sleep 0.7; echo "--- janela B ---" >> /var/tmp/estorno-ensaio-comum.txt; psql -qAt -v a="$EN_ADMIN" -v u="$EN_UID" -v m="janela B" -f "$EN_JANELA" | grep estornado >> /var/tmp/estorno-ensaio-comum.txt; wait'
CREATE TEMP TABLE IF NOT EXISTS estorno_ensaio_sim (j int, saida text);
TRUNCATE estorno_ensaio_sim;
INSERT INTO estorno_ensaio_sim (j, saida)
SELECT row_number() OVER (), btrim(linha) FROM regexp_split_to_table(pg_read_file('/var/tmp/estorno-ensaio-comum.txt'), E'\n') AS linha
 WHERE btrim(linha) <> '--- janela B ---' AND btrim(linha) <> '';
DO $confere_sim$
DECLARE
  v_a text; v_b text;
  v_n integer; v_soma integer; v_origem uuid;
BEGIN
  SELECT a.saida, b.saida INTO v_a, v_b FROM estorno_ensaio_sim a, estorno_ensaio_sim b WHERE a.j=1 AND b.j=2;
  IF v_a IS NULL OR v_b IS NULL THEN
    RAISE EXCEPTION 'simultaneo: faltou resposta de janela (A=%, B=%)', coalesce(v_a,'nula'), coalesce(v_b,'nula');
  END IF;
  IF (v_a::jsonb ->> 'estornado')::boolean IS NOT TRUE THEN
    RAISE EXCEPTION 'simultaneo: a janela A devia estornar: %', v_a;
  END IF;
  IF (v_b::jsonb ->> 'estornado')::boolean IS NOT FALSE THEN
    RAISE EXCEPTION 'simultaneo: a janela B devia devolver estornado=false: %', v_b;
  END IF;
  SELECT count(*), coalesce(sum(pontos),0)::integer, min(estorna_id::text)::uuid INTO v_n, v_soma, v_origem
    FROM public.extrato_pontos WHERE user_id = (SELECT id FROM estorno_ensaio_user) AND tipo = 'estorno_ganho' AND estorna_id = (v_a::jsonb ->> 'origem_id')::uuid;
  IF v_n <> 1 OR v_soma <> -50 THEN
    RAISE EXCEPTION 'simultaneo: % estorno(s), soma % (esperado 1 e -50)', v_n, v_soma;
  END IF;
  RAISE NOTICE 'simultaneo ok: janela A estornou -50 (origem %), janela B esperou e devolveu estornado=false; 1 estorno no extrato', v_origem;
END
$confere_sim$;
