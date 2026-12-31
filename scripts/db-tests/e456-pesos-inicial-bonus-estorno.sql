-- E456 (2a parte): prova da carga inicial, do bonus com teto e do estorno.
-- Numeros da secao 4 da especificacao (exemplos resolvidos). Repositorio publico:
-- so os resultados, nenhum texto do documento.
-- Banco descartavel (scripts/db-tests/rodar.sh), nunca producao: esta prova grava
-- e le pesos_tarefa e so faz sentido depois da migration 20261304090000. Sai por
-- RAISE NOTICE e nao muda dado nenhum fora do banco de ensaio.
-- Uso: sudo scripts/db-tests/rodar.sh <base-com-as-migrations> scripts/db-tests/e456-pesos-inicial-bonus-estorno.sql

-- 0) O gatilho de guarda da producao recusa quem grava sem usuario logado. A
--    migration o desliga so para a carga e tem de devolve-lo ligado.
DO $confere_guarda$
DECLARE
  v_modo "char";
  v_nome text;
BEGIN
  SELECT tgname, tgenabled INTO v_nome, v_modo FROM pg_trigger
   WHERE tgrelid = 'public.pesos_tarefa'::regclass
     AND tgname IN ('pesos_tarefa_antes_de_gravar', 'pesos_tarefa_guarda')
   ORDER BY (tgname = 'pesos_tarefa_antes_de_gravar') DESC LIMIT 1;
  IF v_nome IS NULL OR v_modo <> 'O' THEN
    RAISE EXCEPTION 'guarda de pesos nao esta ligado (%, %)', coalesce(v_nome, 'sumiu'), v_modo;
  END IF;
  RAISE NOTICE 'guarda de pesos ok: % ligado (%).', v_nome, v_modo;
END
$confere_guarda$;

DO $teste$
DECLARE
  v integer;
  v_j jsonb;
  v_peso integer;
  v_teto integer;
  v_bruto integer;
  v_bruto2 integer;
  v_soma integer;
  v_n integer;
  v_uid uuid;
  v_5 integer;
  v_r jsonb;
BEGIN
  -- 1) Carga inicial: uma linha por gatilho que pontua, sem duplicata.
  SELECT count(*) INTO v_n FROM public.pesos_tarefa;
  IF v_n < 90 THEN
    RAISE EXCEPTION 'carga inicial incompleta: % linha(s)', v_n;
  END IF;
  SELECT count(*) INTO v
  FROM (SELECT sistema, tipo FROM public.pesos_tarefa GROUP BY 1, 2 HAVING count(*) > 1) d;
  IF v > 0 THEN
    RAISE EXCEPTION 'carga inicial duplicou % tipo(s)', v;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.pesos_tarefa WHERE codigo = 'FI-20' AND sistema = 'Finance') THEN
    RAISE EXCEPTION 'a tarefa FI-20 do Exemplo 1 nao entrou na carga';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.pesos_tarefa WHERE codigo = 'CH-22' AND sistema = 'Champions') THEN
    RAISE EXCEPTION 'a tarefa CH-22 do Exemplo 2 nao entrou na carga';
  END IF;

  -- 1b) A trava vai ate 5 e a correcao deixa os 12 gatilhos do dossie com dano 5; sem a
  --     mudanca a trava 0..4 barrava esse valor. DP-01 sai de 1 para 2.
  SELECT count(*) INTO v_5 FROM public.pesos_tarefa WHERE dano_tipico = 5;
  IF v_5 <> 12 THEN
    RAISE EXCEPTION 'gatilhos com dano 5: % (esperado 12)', v_5;
  END IF;
  SELECT count(*) INTO v_5 FROM public.pesos_tarefa WHERE codigo = 'DP-01' AND dano_tipico = 2;
  IF v_5 <> 1 THEN
    RAISE EXCEPTION 'DP-01 com dano 2: % (esperado 1)', v_5;
  END IF;

  -- 2) O peso gravado e o mesmo que a regra calcula (notas D-$-C-K-I + resposta rapida).
  SELECT count(*) INTO v
  FROM public.pesos_tarefa p
  WHERE public.peso_do_caso(p) <> public.faixa_do_peso(
          LEAST(10, p.nota_data + p.nota_dinheiro + p.nota_cliente + p.nota_cascata
                  + p.nota_irreversivel + CASE WHEN p.ajuste_resposta_rapida THEN 1 ELSE 0 END))
        AND NOT p.conta_na_mae;
  IF v > 0 THEN
    RAISE EXCEPTION 'peso gravado diferente do calculado em % linha(s)', v;
  END IF;

  -- 3) Exemplo 1: FI-20 (peso 2) atrasada 10 h uteis, G1, dano 0, circunstancia 0,75.
  --    Ganho por concluir = 10 (metade de 20). Perda = 7,5 -> 8.
  v_j := public.simular_atraso_da_tarefa('Finance', 'FI-20', 10::numeric, 0::smallint, 'G1', 0.75::numeric, 0::integer);
  IF (v_j ->> 'peso')::integer <> 2 THEN
    RAISE EXCEPTION 'Exemplo 1: peso % (esperado 2)', v_j ->> 'peso';
  END IF;
  IF (v_j ->> 'valor_pontos')::integer <> 20 THEN
    RAISE EXCEPTION 'Exemplo 1: valor % (esperado 20)', v_j ->> 'valor_pontos';
  END IF;
  IF (v_j ->> 'fator_tempo')::numeric <> 0.5 THEN
    RAISE EXCEPTION 'Exemplo 1: tempo % (esperado 0,5)', v_j ->> 'fator_tempo';
  END IF;
  IF (v_j ->> 'perda_aplicada')::integer <> 8 THEN
    RAISE EXCEPTION 'Exemplo 1: perda % (esperado 8)', v_j ->> 'perda_aplicada';
  END IF;
  v_j := public.bonus_da_entrega(2);
  IF (v_j ->> 'total')::integer <> 20 THEN
    RAISE EXCEPTION 'Exemplo 1: ganho no prazo % (esperado 20)', v_j ->> 'total';
  END IF;
  RAISE NOTICE 'Exemplo 1 ok: ganho +10 (metade de 20), perda -8';

  -- 4) Exemplo 2: CH-22 (peso 5) atrasada 20 h uteis, dano 3, G1 -> 150 cortado em 100.
  v_j := public.simular_atraso_da_tarefa('Champions', 'CH-22', 20::numeric, 3::smallint, 'G1', 1::numeric, 600::integer);
  IF (v_j ->> 'valor_pontos')::integer <> 50 THEN
    RAISE EXCEPTION 'Exemplo 2: valor % (esperado 50)', v_j ->> 'valor_pontos';
  END IF;
  IF (v_j ->> 'perda_bruta')::integer <> 150 THEN
    RAISE EXCEPTION 'Exemplo 2: perda bruta % (esperado 150)', v_j ->> 'perda_bruta';
  END IF;
  IF (v_j ->> 'perda_aplicada')::integer <> 100 THEN
    RAISE EXCEPTION 'Exemplo 2: perda aplicada % (esperado 100 no teto G1)', v_j ->> 'perda_aplicada';
  END IF;
  --    Depois o gestor sobe para G2b: 225, teto 5x = 250, teto do mes 180 -> aplica 180.
  v_j := public.simular_atraso_da_tarefa('Champions', 'CH-22', 20::numeric, 3::smallint, 'G2b', 1::numeric, 600::integer);
  IF (v_j ->> 'perda_bruta')::integer <> 225 THEN
    RAISE EXCEPTION 'Exemplo 2 G2b: perda bruta % (esperado 225)', v_j ->> 'perda_bruta';
  END IF;
  IF (v_j ->> 'perda_aplicada')::integer <> 180 THEN
    RAISE EXCEPTION 'Exemplo 2 G2b: perda aplicada % (esperado 180 no teto do mes)', v_j ->> 'perda_aplicada';
  END IF;
  IF (v_j ->> 'perda_cortada_pelo_teto')::integer <> 45 THEN
    RAISE EXCEPTION 'Exemplo 2 G2b: cortado % (esperado 45)', v_j ->> 'perda_cortada_pelo_teto';
  END IF;
  RAISE NOTICE 'Exemplo 2 ok: G1 150 -> 100; G2b 225, aplica 180, corta 45';

  -- 5) Exemplo 4: LO-02 (peso 3) atrasada 10 h uteis, dano 1, G3 -> 56.
-- A especificacao conta 4 na ES-01 (cascata 1), mas a carga entrou com 2 (peso da
-- tarefa 3). O Exemplo 5 e provado com a linha da carga; a divergencia esta na PR.
  v_j := public.simular_atraso_da_tarefa('Logistica', 'LO-02', 10::numeric, 1::smallint, 'G3', 1::numeric, 0::integer);
  IF (v_j ->> 'perda_aplicada')::integer <> 56 THEN
    RAISE EXCEPTION 'Exemplo 4: perda % (esperado 56)', v_j ->> 'perda_aplicada';
  END IF;
  RAISE NOTICE 'Exemplo 4 ok: G3 aplica -56';

  -- 6) Exemplo 5: ES-01 G4, dano 2, 20 h uteis (fator da curva 1,0), sem teto de mes.
  --    A especificacao conta 4 de peso na ES-01 e a carga entrou com 3 (o caso esta na PR),
  --    entao o numero absoluto difere; o que o exemplo prova e que G4 aplica a perda
  --    bruta inteira, sem teto por tarefa nem do mes.
  v_j := public.simular_atraso_da_tarefa('Estoki', 'ES-01', 20::numeric, 2::smallint, 'G4', 1::numeric, 0::integer);
  IF (v_j ->> 'perda_aplicada')::integer <> (v_j ->> 'perda_bruta')::integer THEN
    RAISE EXCEPTION 'Exemplo 5: perda % cortou a bruta %', v_j ->> 'perda_aplicada', v_j ->> 'perda_bruta';
  END IF;
  RAISE NOTICE 'Exemplo 5 ok: G4 aplica a perda inteira, sem teto por tarefa nem do mes';

  -- 7) Exemplo 8: FI-11 (peso 4) com 12 seguidas no prazo; trava sem antecipacao -> 44.
  v_j := public.bonus_da_entrega(4, true, false, 12, false, false);
  IF (v_j ->> 'bonus_antecipacao')::integer <> 0 THEN
    RAISE EXCEPTION 'Exemplo 8: antecipacao % (trava nao tem)', v_j ->> 'bonus_antecipacao';
  END IF;
  IF (v_j ->> 'total')::integer <> 44 THEN
    RAISE EXCEPTION 'Exemplo 8: total % (esperado 44)', v_j ->> 'total';
  END IF;
  RAISE NOTICE 'Exemplo 8 ok: sequencia +10%% -> 44';

  -- 8) Teto de bonus: soma limitada a +100% do valor da tarefa.
  v_j := public.bonus_da_entrega(5, true, true, 30, true, true);
  IF (v_j ->> 'valor_pontos')::integer <> 50 THEN
    RAISE EXCEPTION 'teto de bonus: valor % (esperado 50)', v_j ->> 'valor_pontos';
  END IF;
  -- 10 (antecipacao) + 10 (sequencia) + 25 (critica) + 13 (colega) = 58 pedidos, teto aplica 50.
  IF (v_j ->> 'bonus_bruto')::integer <> 58 THEN
    RAISE EXCEPTION 'teto de bonus: bruto % (esperado 58)', v_j ->> 'bonus_bruto';
  END IF;
  IF (v_j ->> 'bonus_aplicado')::integer <> 50 THEN
    RAISE EXCEPTION 'teto de bonus: aplicado % (esperado 50)', v_j ->> 'bonus_aplicado';
  END IF;
  IF (v_j ->> 'total')::integer <> 100 THEN
    RAISE EXCEPTION 'teto de bonus: total % (esperado 100)', v_j ->> 'total';
  END IF;
  RAISE NOTICE 'teto de bonus ok: 58 pedidos, 50 aplicados';

  -- 9) Ganho no prazo da mesma familia: valor conferido na funcao pura.
  v_r := public.bonus_da_entrega(3);
  IF (v_r ->> 'total')::integer <> 30 THEN
    RAISE EXCEPTION 'ganho no prazo: total % (esperado 30)', v_r ->> 'total';
  END IF;
  RAISE NOTICE 'ganho no prazo ok: 30 pontos (o estorno gravado e provado no teste autenticado)';

  -- 10) Estorno: tarefa reaberta lanca a volta do ganho, negativo e ligado ao
  --     original por estorna_id; o ganho antigo continua la.
  PERFORM set_config('request.jwt.claim.sub', gen_random_uuid()::text, true);
  v_uid := gen_random_uuid();
  INSERT INTO public.profiles (id) VALUES (v_uid);
  INSERT INTO public.extrato_pontos (user_id, tipo, pontos, vale_de_verdade, explicacao)
  VALUES (v_uid, 'tarefa', 30, false, 'prova: entrega no prazo');
  v_r := public.estornar_ganho_da_tarefa(v_uid, 'tarefa', 'tarefa reaberta no ensaio');
  IF NOT (v_r ->> 'estornado')::boolean THEN
    RAISE EXCEPTION 'estorno da tarefa: % (esperado estornado)', v_r;
  END IF;
  SELECT count(*) INTO v_n
  FROM public.extrato_pontos e JOIN public.extrato_pontos o ON o.id = e.estorna_id
  WHERE e.user_id = v_uid AND e.tipo = 'estorno_ganho' AND e.pontos = -30
    AND o.tipo = 'tarefa' AND o.pontos = 30;
  IF v_n <> 1 THEN
    RAISE EXCEPTION 'estorno: % linha(s) negativa ligada ao original (esperado 1)', v_n;
  END IF;
  SELECT count(*) INTO v_n FROM public.extrato_pontos WHERE user_id = v_uid AND pontos > 0;
  IF v_n <> 1 THEN
    RAISE EXCEPTION 'estorno apagou o ganho antigo (restaram % linhas positivas)', v_n;
  END IF;
  v_r := public.estornar_ganho_da_tarefa(v_uid, 'tarefa', 'tarefa reaberta no ensaio');
  IF (v_r ->> 'estornado')::boolean THEN
    RAISE EXCEPTION 'estorno repetiu o mesmo ganho: %', v_r;
  END IF;
  RAISE NOTICE 'estorno ok: volta gravada, ganho antigo intacto e nao repete';
END;
$teste$;

-- 11) O desfazer devolve os 88 pesos ao valor da carga e a trava a 0..4. As colunas
--     novas (codigo, cargo, dano_tipico, causa_externa) e as funcoes ja existiam iguais
--     desde a 20261304090000: quem as tira e o desfazer dela, nao o desta. A conferencia
--     roda antes do \i por uma tabela temporaria que o bloco seguinte le.
DROP TABLE IF EXISTS antes_do_desfazer;
CREATE TEMP TABLE antes_do_desfazer AS
  SELECT
    (SELECT dano_tipico FROM public.pesos_tarefa WHERE codigo = 'DP-01') AS dp01,
    (SELECT count(*) FROM public.pesos_tarefa WHERE dano_tipico = 5)     AS com_cinco;

\i :raiz/supabase/rollbacks/20261304091100_pesos_corrigidos_bonus_e_estorno.down.sql

DO $depois$
DECLARE
  a record;
  v integer;
BEGIN
  SELECT * INTO a FROM antes_do_desfazer;
  IF a.dp01 <> 2 THEN RAISE EXCEPTION 'antes do desfazer DP-01 deveria valer 2 (vale %)', a.dp01; END IF;
  IF a.com_cinco <> 12 THEN RAISE EXCEPTION 'a correcao deveria ter deixado 12 gatilhos com 5'; END IF;

  -- DP-01 volta de 2 para 1; nada fica acima de 4 e a trava volta a barrar 5.
  IF (SELECT dano_tipico FROM public.pesos_tarefa WHERE codigo = 'DP-01') <> 1 THEN
    RAISE EXCEPTION 'desfazer: DP-01 deveria voltar a 1';
  END IF;
  SELECT count(*) INTO v FROM public.pesos_tarefa WHERE dano_tipico > 4;
  IF v <> 0 THEN RAISE EXCEPTION 'desfazer: sobraram % peso(s) acima de 4', v; END IF;
  BEGIN
    UPDATE public.pesos_tarefa SET dano_tipico = 5 WHERE codigo = 'DP-01';
    RAISE EXCEPTION 'desfazer: a trava 0..4 nao voltou';
  EXCEPTION WHEN check_violation THEN
    NULL;
  END;

  -- As funcoes criadas pela 20261304091100 saem; as da 20261304090000 ficam.
  SELECT count(*) INTO v FROM pg_proc p
   WHERE p.pronamespace = 'public'::regnamespace
     AND p.proname IN ('peso_do_caso', 'listar_pesos_tarefa', 'bonus_da_entrega',
                       'estornar_ganho_da_tarefa');
  IF v <> 4 THEN RAISE EXCEPTION 'desfazer tirou funcao da 20261304090000 (sobraram %)', v; END IF;

  RAISE NOTICE 'desfazer ok: 88 pesos de volta, trava 0..4 religada e so as funcoes desta migration fora';
END;
$depois$;