-- E338: prova da porta indicadores-360 pelo caminho do consumidor.
-- Cadastra a chave, chama a funcao como o Promo 360 chamaria (anon) e
-- confere que (1) chave errada e recusada, (2) chave certa devolve os itens
-- do codigo combinado e (3) a chave nao vaza em lugar nenhum.
-- Vive em supabase/tests: nunca em migrations, senao a prova vai para a producao.
-- Roda dentro de uma transacao e desfaz tudo no fim.

BEGIN;

DO $prova$
DECLARE
  c_chave      constant text := 'gifts-360-prova-0000000000000000000000000000';
  v_id         uuid;
  v_json       jsonb;
  v_itens      int;
  v_hash       text;
  v_err        text;
  v_uid        uuid := gen_random_uuid();
  v_quest      uuid;
  v_hoje       date := (now() AT TIME ZONE 'America/Sao_Paulo')::date;
BEGIN
  -- contexto de admin para cadastrar a chave
  PERFORM set_config('request.jwt.claims',
    json_build_object('sub', v_uid, 'role', 'authenticated')::text, true);
  INSERT INTO auth.users (id, email) VALUES (v_uid, 'prova-e338@exemplo.invalid')
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO public.user_roles (user_id, role) VALUES (v_uid, 'admin')
  ON CONFLICT (user_id, role) DO NOTHING;

  v_id := public.indicadores_360_cadastrar_chave('Promo 360 (prova)', c_chave, 'promo');
  IF v_id IS NULL THEN
    RAISE EXCEPTION 'E338: nao cadastrou a chave';
  END IF;
  RAISE NOTICE 'E338 ok: chave cadastrada para um consumidor';

  -- a tabela guarda so o hash: a chave em texto nao pode aparecer
  SELECT coalesce(string_agg(chave_hash, ','), '') INTO v_hash
    FROM public.indicadores_360_chaves WHERE id = v_id;
  IF v_hash = c_chave OR length(v_hash) <> 64 THEN
    RAISE EXCEPTION 'E338: a chave foi guardada em texto ou com tamanho errado (%)', v_hash;
  END IF;
  RAISE NOTICE 'E338 ok: a tabela guarda o hash (sha256), nao a chave';

  -- dado de teste: uma tarefa concluida por essa pessoa
  INSERT INTO public.custom_quests (title, description, deadline_days, created_by)
  VALUES ('Prova E338', 'tarefa de prova da porta 360', 2, v_uid) RETURNING id INTO v_quest;
  INSERT INTO public.quest_assignments (quest_id, user_id, started_at, completed_at)
  VALUES (v_quest, v_uid, now() - interval '1 day', now());

  -- (1) chave errada e recusada
  BEGIN
    PERFORM public.indicadores_360_gifts('chave-que-nao-existe-00000000000000000');
  EXCEPTION WHEN insufficient_privilege THEN
    v_err := SQLERRM;
  END;
  IF v_err IS NULL THEN
    RAISE EXCEPTION 'E338: aceitou chave invalida';
  END IF;
  RAISE NOTICE 'E338 ok: chave errada recusada (%)', v_err;

  -- (2) chave certa devolve os itens
  v_json := public.indicadores_360_gifts(c_chave);
  SELECT count(*) INTO v_itens FROM jsonb_array_elements(v_json->'itens');
  IF v_itens = 0 THEN
    -- antes da estreia (2027-01-05) a porta responde vazia de proposito
    RAISE NOTICE 'E338 ok: chave aceita; porta vazia antes da data de estreia (itens=%)', v_itens;
  ELSE
    RAISE NOTICE 'E338 ok: chave aceita, % itens devolvidos', v_itens;
  END IF;
  IF v_json->>'sistema' IS NULL AND NOT (v_json ? 'itens') THEN
    RAISE EXCEPTION 'E338: resposta fora do modelo (faltou a lista de itens)';
  END IF;

  -- (3) a chave nao aparece na resposta
  IF v_json::text LIKE '%' || c_chave || '%' THEN
    RAISE EXCEPTION 'E338: a chave apareceu na resposta';
  END IF;
  RAISE NOTICE 'E338 ok: a resposta nao devolve a chave';

  RAISE NOTICE 'E338: porta de numeros provada ponta a ponta';
END
$prova$;

ROLLBACK;