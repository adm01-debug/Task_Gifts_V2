-- E338: prova da porta indicadores-360 pelo caminho do consumidor.
-- Cadastra a chave, chama a funcao como o Promo 360 chamaria (anon) e
-- confere: (1) chave errada e recusada; (2) chave certa aceita e marca
-- `ultimo_acesso_em`; (3) a tabela guarda o hash, nunca a chave em claro;
-- (4) a chave nao vaza na resposta; (5) sem chave nenhuma a porta fecha.
--
-- Antes este arquivo era uma migration: rodava no banco de producao e criava
-- usuario e papel de admin de verdade. Virou teste de banco descartavel
-- (devolutiva do coordenador, 30/12) e roda tudo dentro de BEGIN ... ROLLBACK.
--
-- As duas migrations rodam em ordem, como no ciclo real: a da porta cria a
-- tabela e a funcao; a de gestao acrescenta a marca de uso. Por isso o script
-- de teste leva o `rodar.sh` a aplicar um arquivo temporario que as concatena.
--   ver o bloco no fim do arquivo (aplicar as duas antes do teste).

BEGIN;

DO $prova$
DECLARE
  c_chave   constant text := 'gifts-360-prova-0000000000000000000000000000';
  v_id      uuid;
  v_json    jsonb;
  v_itens   int;
  v_hash    text;
  v_erro    text;
  v_acesso  timestamptz;
  v_uid     uuid := gen_random_uuid();
  v_quest   uuid;
  v_hoje    date := (now() AT TIME ZONE 'America/Sao_Paulo')::date;
BEGIN
  -- ---- (5) antes de existir chave, a porta recusa ----
  BEGIN
    PERFORM public.indicadores_360_gifts('chave-que-nao-existe-00000000000000000');
    RAISE EXCEPTION 'E338: a porta aceitou chamada sem nenhuma chave cadastrada';
  EXCEPTION WHEN insufficient_privilege THEN
    v_erro := SQLERRM;
  END;
  RAISE NOTICE 'E338 ok: porta fechada sem chave (%)', v_erro;

  -- ---- cadastro: so admin ----
  PERFORM set_config('request.jwt.claims',
    json_build_object('sub', v_uid, 'role', 'authenticated')::text, true);
  INSERT INTO public.user_roles (user_id, role) VALUES (v_uid, 'admin');

  v_id := public.indicadores_360_cadastrar_chave('Promo 360 (prova)', c_chave, 'promo');
  IF v_id IS NULL THEN
    RAISE EXCEPTION 'E338: nao cadastrou a chave';
  END IF;
  RAISE NOTICE 'E338 ok: admin cadastrou a chave';

  -- ---- (3) a tabela guarda o hash ----
  SELECT coalesce(string_agg(chave_hash, ','), '') INTO v_hash
    FROM public.indicadores_360_chaves WHERE id = v_id;
  IF v_hash = c_chave OR length(v_hash) <> 64 THEN
    RAISE EXCEPTION 'E338: a chave foi guardada em texto ou com tamanho errado (%)', v_hash;
  END IF;
  RAISE NOTICE 'E338 ok: a tabela guarda o hash sha256, nunca a chave';

  -- ---- (1) chave errada e recusada ----
  v_erro := NULL;
  BEGIN
    PERFORM public.indicadores_360_gifts('chave-que-nao-existe-00000000000000000');
  EXCEPTION WHEN insufficient_privilege THEN
    v_erro := SQLERRM;
  END;
  IF v_erro IS NULL THEN
    RAISE EXCEPTION 'E338: aceitou chave invalida';
  END IF;
  RAISE NOTICE 'E338 ok: chave errada recusada (%)', v_erro;

  -- dado de teste: uma tarefa concluida por essa pessoa
  INSERT INTO public.custom_quests (title, description, deadline_days, created_by)
  VALUES ('Prova E338', 'tarefa de prova da porta 360', 2, v_uid) RETURNING id INTO v_quest;
  INSERT INTO public.quest_assignments (quest_id, user_id, started_at, completed_at)
  VALUES (v_quest, v_uid, now() - interval '1 day', now());

  -- ---- (2) chave certa: aceita e marca o uso ----
  PERFORM set_config('request.jwt.claims', '', true);   -- como o gateway anon
  v_json := public.indicadores_360_gifts(c_chave);

  IF v_json->>'fonte' <> 'gifts' OR NOT (v_json ? 'itens') THEN
    RAISE EXCEPTION 'E338: resposta fora do contrato/modelo (%)', v_json;
  END IF;
  SELECT count(*) INTO v_itens FROM jsonb_array_elements(v_json->'itens');
  -- antes da estreia (2027-01-05) a porta responde vazia de proposito
  RAISE NOTICE 'E338 ok: chave aceita; itens devolvidos = % (vazio antes da estreia e esperado)', v_itens;

  SELECT ultimo_acesso_em INTO v_acesso FROM public.indicadores_360_chaves WHERE id = v_id;
  IF v_acesso IS NULL THEN
    RAISE EXCEPTION 'E338: a porta nao marcou ultimo_acesso_em - a tela nao teria como provar que o 360 le';
  END IF;
  RAISE NOTICE 'E338 ok: ultimo_acesso_em marcado em %', v_acesso;

  -- ---- (4) a chave nao aparece na resposta ----
  IF v_json::text LIKE '%' || c_chave || '%' THEN
    RAISE EXCEPTION 'E338: a chave apareceu na resposta';
  END IF;
  RAISE NOTICE 'E338 ok: a resposta nao devolve a chave';

  RAISE NOTICE 'E338: porta de numeros provada ponta a ponta';
END
$prova$;

ROLLBACK;

-- ---- como rodar (as duas migrations em ordem, num Postgres descartavel) ----
--   cat supabase/migrations/20261302110000_porta_indicadores_360_gifts.sql \
--       supabase/migrations/20261230140000_gestao_chaves_indicadores_360.sql > /tmp/porta-e-gestao.sql
--   scripts/db-tests/rodar.sh /tmp/porta-e-gestao.sql \
--       scripts/db-tests/porta-indicadores-360.sql esquema-porta-360.sql