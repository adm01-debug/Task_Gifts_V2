-- E338: prova da porta indicadores-360 pelo caminho do consumidor.
--
-- Lugar de prova e aqui, em supabase/tests, e nunca em supabase/migrations: arquivo
-- de migrations vai direto para a producao e nao leva teste nem dado de exemplo.
-- Roda em Postgres descartavel (scripts/db-tests/rodar.sh), nunca em producao:
--
--   cd scripts/db-tests
--   bash rodar.sh ../../supabase/migrations/20261302110000_porta_indicadores_360_gifts.sql \
--                 ../../supabase/tests/porta-indicadores-360.sql esquema-porta-360.sql
--
-- Prova o caminho do consumidor: cadastra a chave, chama a funcao como o Promo 360
-- chamaria e confere (1) chave errada recusada, (2) chave certa devolvendo os itens do
-- codigo combinado, (3) a chave nao guardada em texto nem devolvida, (4) chave vencida
-- recusada. Tudo numa transacao que desfaz no fim.

BEGIN;

DO $prova$
DECLARE
  c_chave   constant text := 'gifts-360-prova-0000000000000000000000000000';
  c_velha   constant text := 'gifts-360-vencida-00000000000000000000000000';
  v_id      uuid;
  v_json    jsonb;
  v_itens   int;
  v_hash    text;
  v_err     text;
  v_valor   numeric;
  v_uid     uuid := gen_random_uuid();
  v_quest   uuid;
  v_estreia date;
BEGIN
  -- o gatilho de perfil da loja exige o usuario em auth.users antes do papel
  v_uid := public.prova_cria_usuario(v_uid);
  -- depois do usuario: o set_config vale para o resto da transacao
  PERFORM set_config('request.jwt.claim.sub', v_uid::text, true);
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'E338: nao criou o usuario da prova';
  END IF;
  INSERT INTO public.user_roles (user_id, role) VALUES (v_uid, 'admin')
  ON CONFLICT (user_id, role) DO NOTHING;
  -- a chave e cadastrada por quem e admin de verdade: se a role nao pegar, a
  -- prova tem de falhar aqui e nao passar por engano
  IF NOT public.has_role(v_uid, 'admin') THEN
    RAISE EXCEPTION 'E338: o usuario da prova nao ficou admin';
  END IF;

  v_id := public.indicadores_360_cadastrar_chave('Promo 360 (prova)', c_chave, 'promo');
  IF v_id IS NULL THEN
    RAISE EXCEPTION 'E338: nao cadastrou a chave';
  END IF;
  RAISE NOTICE 'E338 ok: chave cadastrada para um consumidor';

  SELECT chave_hash INTO v_hash FROM public.indicadores_360_chaves WHERE id = v_id;
  IF v_hash = c_chave OR length(v_hash) <> 64 THEN
    RAISE EXCEPTION 'E338: a chave foi guardada em texto ou com tamanho errado (%)', v_hash;
  END IF;
  RAISE NOTICE 'E338 ok: a tabela guarda o hash (sha256), nao a chave';

  -- tarefa concluida por essa pessoa, datada depois da estreia da fonte
  SELECT (public.indicadores_360_gifts(c_chave)->>'data_de_estreia')::date INTO v_estreia;
  INSERT INTO public.custom_quests (title, description, deadline_days, created_by)
  VALUES ('Prova E338', 'tarefa de prova da porta 360', 2, v_uid) RETURNING id INTO v_quest;
  INSERT INTO public.quest_assignments (quest_id, user_id, started_at, completed_at)
  VALUES (v_quest, v_uid,
          (v_estreia + 1)::timestamptz,
          (v_estreia + 1)::timestamptz + interval '2 hours');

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

  -- (2) chave certa: envelope do contrato e o item de tarefas concluidas
  v_json := public.indicadores_360_gifts(c_chave);
  IF v_json->>'fonte' <> 'gifts' OR v_json->>'contrato_versao' <> '1'
     OR jsonb_typeof(v_json->'itens') <> 'array' THEN
    RAISE EXCEPTION 'E338: resposta fora do modelo (%)', left(v_json::text, 200);
  END IF;
  SELECT count(*) INTO v_itens FROM jsonb_array_elements(v_json->'itens');
  IF v_itens = 0 THEN
    RAISE NOTICE 'E338 ok: chave aceita; hoje a porta nao tem dado no mes (itens=0)';
  ELSE
    RAISE NOTICE 'E338 ok: chave aceita, % item(ns) devolvido(s)', v_itens;
  END IF;
  -- a tarefa gravada acima so aparece se o mes corrente ja passou da estreia
  SELECT (i->>'valor')::numeric INTO v_valor
    FROM jsonb_array_elements(v_json->'itens') i
   WHERE i->>'codigo' = 'P10.F5.I01'
     AND i#>>'{recorte,pessoa}' = v_uid::text
   LIMIT 1;
  IF v_estreia < date_trunc('month', (now() AT TIME ZONE 'America/Sao_Paulo')::date)::date THEN
    IF v_valor IS DISTINCT FROM 1 THEN
      RAISE EXCEPTION 'E338: tarefa concluida nao entrou na conta (valor=%)', v_valor;
    END IF;
    RAISE NOTICE 'E338 ok: tarefa concluida entrou na conta com valor 1';
  END IF;

  -- (3) a chave nao aparece na resposta
  IF v_json::text LIKE '%' || c_chave || '%' THEN
    RAISE EXCEPTION 'E338: a chave apareceu na resposta';
  END IF;
  RAISE NOTICE 'E338 ok: a resposta nao devolve a chave';

  -- (4) chave vencida e recusada
  PERFORM public.indicadores_360_cadastrar_chave('Promo 360 (vencida)', c_velha, 'promo',
                                                  now() - interval '1 day');
  v_err := NULL;
  BEGIN
    PERFORM public.indicadores_360_gifts(c_velha);
  EXCEPTION WHEN insufficient_privilege THEN
    v_err := SQLERRM;
  END;
  IF v_err IS NULL THEN
    RAISE EXCEPTION 'E338: aceitou chave vencida';
  END IF;
  RAISE NOTICE 'E338 ok: chave vencida recusada';

  RAISE NOTICE 'E338: porta de numeros provada ponta a ponta';
END
$prova$;

ROLLBACK;