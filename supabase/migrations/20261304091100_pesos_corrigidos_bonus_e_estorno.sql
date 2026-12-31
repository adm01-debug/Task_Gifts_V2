BEGIN;

-- E456 (2a parte) - pesos de dano corrigidos, bonus com teto e estorno.
-- Mudanca NOVA em cima da 20261304090000, que ja esta aplicada na producao: arquivo
-- aplicado nao se muda, senao a main passa a dizer uma coisa e o banco outra. Tudo
-- aqui parte dos valores que estao em public.pesos_tarefa hoje.
--
-- 1) dano_tipico: a coluna nasceu com trava de 0 a 4, e o dossie tem 12 gatilhos com
--    dano 5 (pagou, emitiu nota, gravou ou despachou). A trava passa a 0..5 e o bloco
--    -- Depois de corrigir, a carga tem de fechar com a regra das notas: a tela mostra o peso
-- calculado, e o motor do atraso tem de usar o mesmo. Se nao fechar, o COMMIT nao acontece.
DO $confere_pesos$
DECLARE
  v integer;
BEGIN
  SELECT count(*) INTO v
  FROM public.pesos_tarefa p
  WHERE public.peso_do_caso(p) <> public.faixa_do_peso(
          LEAST(10, p.nota_data + p.nota_dinheiro + p.nota_cliente + p.nota_cascata
                  + p.nota_irreversivel + CASE WHEN p.ajuste_resposta_rapida THEN 1 ELSE 0 END))
        AND NOT p.conta_na_mae;
  IF v > 0 THEN
    RAISE EXCEPTION 'carga de pesos com % linha(s) fora da regra das notas', v;
  END IF;
END
$confere_pesos$;

DO $correcao$ devolve ao dossie as 88 linhas com o dano errado; cada uma so grava
--    se o valor encontrado for o de hoje, entao rodar duas vezes nao regrave nem minta.
--    causa_externa nao muda: conferido, as 104 linhas ja estao iguais ao dossie.
-- 2) a lista da tela passa a mostrar codigo, cargo, dano tipico e causa externa.
-- 3) o bonus da entrega com teto de +100% e o cobriu colega (+25%).
-- 4) o estorno do ganho quando a tarefa reabre: lancamento novo ligado ao original,
--    nada e apagado.
--
-- Desfazer: supabase/rollbacks/20261304091100_pesos_corrigidos_bonus_e_estorno.down.sql
--
ALTER TABLE public.pesos_tarefa DROP CONSTRAINT IF EXISTS pesos_tarefa_dano_tipico_check;
ALTER TABLE public.pesos_tarefa
  ADD CONSTRAINT pesos_tarefa_dano_tipico_check CHECK (dano_tipico BETWEEN 0 AND 5);
-- calculo. Sem esta conferencia a tela mostraria um peso e o motor do atraso usaria outro.

ALTER TABLE public.pesos_tarefa ENABLE TRIGGER pesos_tarefa_guarda;

-- A lista da tela passa a mostrar codigo, cargo, dano tipico e causa externa.
-- A versao anterior devolvia peso e valor como smallint; mudar o tipo de retorno
-- exige apagar a funcao antes de recriar (create or replace nao aceita).
DROP FUNCTION IF EXISTS public.listar_pesos_tarefa(text);

CREATE OR REPLACE FUNCTION public.listar_pesos_tarefa(p_sistema text DEFAULT NULL)
RETURNS TABLE (
  id uuid,
  sistema text,
  tipo text,
  rotulo text,
  nota_data smallint,
  nota_dinheiro smallint,
  nota_cliente smallint,
  nota_cascata smallint,
  nota_irreversivel smallint,
  conta_na_mae boolean,
  ajuste_resposta_rapida boolean,
  pontua_por text,
  prazo_minutos integer,
  peso integer,
  valor_pontos integer,
  vigente_de timestamptz,
  codigo text,
  cargo text,
  dano_tipico smallint,
  causa_externa text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
  SELECT p.id, p.sistema, p.tipo, p.rotulo, p.nota_data, p.nota_dinheiro, p.nota_cliente,
         p.nota_cascata, p.nota_irreversivel, p.conta_na_mae, p.ajuste_resposta_rapida,
         p.pontua_por, p.prazo_minutos, public.peso_do_caso(p),
         public.peso_do_caso(p) * 10, p.vigente_de,
         p.codigo, p.cargo, p.dano_tipico, p.causa_externa
  FROM public.pesos_tarefa p
  WHERE p_sistema IS NULL OR p.sistema = p_sistema
  ORDER BY p.sistema, public.peso_do_caso(p) DESC NULLS LAST, p.tipo;
$fn$;

REVOKE ALL ON FUNCTION public.listar_pesos_tarefa(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.listar_pesos_tarefa(text) TO authenticated;

-- Correcao dos pesos de dano tipico.
-- A carga da 20261304090000 ja esta aplicada na producao e, pela regra do projeto,
-- arquivo aplicado nao se muda: a correcao entra aqui, aparte. Cada linha leva
-- (sistema, codigo, dano correto, dano que esta no banco hoje) e so grava quando o
-- valor encontrado e o de hoje, para que rodar duas vezes nao regrave nem minta.
DO $correcao$
DECLARE
  r record;
  n integer := 0;
  total integer := 0;
BEGIN
  FOR r IN SELECT * FROM (VALUES
    ('Administrativo', 'DP-01', 1, 2),
    ('Administrativo', 'DP-02', 1, 2),
    ('Administrativo', 'DP-03', 1, 2),
    ('Administrativo', 'DP-04', 3, 4),
    ('Administrativo', 'DP-05', 0, 1),
    ('Administrativo', 'DP-06', 1, 2),
    ('Administrativo', 'DP-09', 0, 1),
    ('Administrativo', 'DP-13', 0, 1),
    ('Administrativo', 'DP-14', 0, 1),
    ('Administrativo', 'LC-01', 0, 1),
    ('Administrativo', 'LC-02', 0, 1),
    ('Administrativo', 'TI-02', 1, 2),
    ('Champions', 'CH-01', 2, 3),
    ('Champions', 'CH-02', 4, 3),
    ('Champions', 'CH-03', 0, 1),
    ('Champions', 'CH-07', 4, 3),
    ('Champions', 'CH-14', 4, 3),
    ('Champions', 'CH-20', 1, 3),
    ('Champions', 'CH-21', 2, 4),
    ('Champions', 'CH-22', 3, 5),
    ('Champions', 'CH-23', 2, 3),
    ('Design', 'DS-01', 2, 3),
    ('Design', 'DS-02', 1, 3),
    ('Design', 'DS-04', 2, 3),
    ('Design', 'DS-07', 3, 5),
    ('Design', 'DS-07b', 3, 5),
    ('Design', 'DS-09', 0, 1),
    ('Design', 'DS-10', 2, 4),
    ('Estoki', 'ES-01', 2, 4),
    ('Estoki', 'ES-02', 0, 1),
    ('Estoki', 'ES-04', 3, 5),
    ('Estoki', 'ES-06', 0, 1),
    ('Estoki', 'ES-09', 3, 5),
    ('Estoki', 'ES-10', 3, 4),
    ('Estoki', 'ES-11', 0, 1),
    ('Estoki', 'ES-13', 4, 5),
    ('Estoki', 'ES-15', 0, 1),
    ('Fast', 'FG-01', 1, 3),
    ('Fast', 'FG-03', 2, 3),
    ('Fast', 'FG-04', 4, 5),
    ('Fast', 'FG-05', 2, 1),
    ('Fast', 'FG-07', 3, 5),
    ('Fast', 'FG-08', 2, 4),
    ('Fast', 'FG-09', 0, 1),
    ('Finance', 'FI-02', 3, 5),
    ('Finance', 'FI-03', 3, 4),
    ('Finance', 'FI-04', 3, 5),
    ('Finance', 'FI-05', 0, 1),
    ('Finance', 'FI-07', 3, 4),
    ('Finance', 'FI-10', 2, 3),
    ('Finance', 'FI-11', 3, 4),
    ('Finance', 'FI-12', 2, 4),
    ('Finance', 'FI-13', 1, 2),
    ('Finance', 'FI-14', 1, 3),
    ('Finance', 'FI-16', 4, 5),
    ('Finance', 'FI-18', 0, 1),
    ('Finance', 'FI-19', 2, 3),
    ('Finance', 'FI-20', 1, 2),
    ('Finance', 'FI-22', 3, 4),
    ('Finance', 'FI-23', 1, 2),
    ('Gifts', 'GI-02', 2, 3),
    ('Gifts', 'GI-06', 2, 3),
    ('Logistica', 'LA-03', 4, 3),
    ('Logistica', 'LO-02', 2, 3),
    ('Logistica', 'LO-03', 3, 4),
    ('Logistica', 'LO-05', 3, 4),
    ('Logistica', 'LO-07', 0, 1),
    ('Logistica', 'LO-10', 1, 2),
    ('Singu', 'SI-04', 2, 3),
    ('Singu', 'SI-05', 0, 1),
    ('Singu', 'SI-07', 2, 3),
    ('Supply', 'SU-01', 3, 4),
    ('Supply', 'SU-03', 3, 4),
    ('Supply', 'SU-06', 3, 4),
    ('Supply', 'SU-09', 3, 4),
    ('Supply', 'SU-10', 3, 4),
    ('Supply', 'SU-11', 3, 4),
    ('Supply', 'SU-12', 4, 5),
    ('Supply', 'SU-13', 3, 4),
    ('Transversal', 'X-01', 2, 3),
    ('Transversal', 'X-02', 2, 3),
    ('Transversal', 'X-04', 0, 1),
    ('Transversal', 'X-05', 0, 1),
    ('Transversal', 'X-06', 0, 1),
    ('Transversal', 'X-07', 0, 1),
    ('Transversal', 'X-08', 0, 1),
    ('Zapp', 'ZA-04', 0, 1),
    ('Zapp', 'ZA-05', 0, 1)
  ) AS t(sistema, codigo, dano, dano_atual)
  LOOP
    total := total + 1;
    UPDATE public.pesos_tarefa p
       SET dano_tipico = r.dano
     WHERE p.sistema = r.sistema
       AND p.codigo = r.codigo
       AND p.dano_tipico = r.dano_atual
       AND NOT EXISTS (SELECT 1 FROM public.pesos_tarefa n WHERE n.sistema = p.sistema AND n.codigo = p.codigo AND n.vigente_de > p.vigente_de);
    GET DIAGNOSTICS n = ROW_COUNT;
    IF n = 0 THEN
      RAISE EXCEPTION 'peso %-% nao esta com dano % como esperado', r.sistema, r.codigo, r.dano_atual;
    END IF;
  END LOOP;
  RAISE NOTICE 'pesos corrigidos: % linha(s) conferida(s)', total;
END
$correcao$;

-- Bonus da entrega (2.4): entra o "cobriu colega ausente" (+25%) e o teto de +100%.
-- A versao de 5 argumentos tem valores padrao, entao criar a de 6 com o 6o tambem
-- padrao deixaria a chamada bonus_da_entrega(40) ambigua: a de 5 sai primeiro.
DROP FUNCTION IF EXISTS public.bonus_da_entrega(integer, boolean, boolean, integer, boolean);
CREATE OR REPLACE FUNCTION public.bonus_da_entrega(
  p_peso integer,
  p_usou_ate_metade_do_prazo boolean DEFAULT false,
  p_aceita_antecipacao boolean DEFAULT true,
  p_sequencia integer DEFAULT 0,
  p_tarefa_critica_salva boolean DEFAULT false,
  p_cobriu_colega boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE sql
IMMUTABLE
SET search_path TO 'public'
AS $fn$
  WITH base AS (
    SELECT (GREATEST(0, LEAST(5, COALESCE(p_peso, 0))) * 10)::numeric AS valor
  ), partes AS (
    SELECT valor,
           CASE WHEN COALESCE(p_usou_ate_metade_do_prazo, false)
                 AND COALESCE(p_aceita_antecipacao, true)
                THEN ROUND(valor * 0.20) ELSE 0 END AS antecipacao,
           CASE WHEN COALESCE(p_sequencia, 0) >= 30 THEN ROUND(valor * 0.20)
                WHEN COALESCE(p_sequencia, 0) >= 10 THEN ROUND(valor * 0.10)
                ELSE 0 END AS sequencia,
           CASE WHEN COALESCE(p_tarefa_critica_salva, false)
                THEN ROUND(valor * 0.50) ELSE 0 END AS critica,
           CASE WHEN COALESCE(p_cobriu_colega, false)
                THEN ROUND(valor * 0.25) ELSE 0 END AS colega
    FROM base
  ), soma AS (
    SELECT valor, antecipacao, sequencia, critica, colega,
           antecipacao + sequencia + critica + colega AS pedido
    FROM partes
  )
  SELECT jsonb_build_object(
    'valor_pontos', valor::integer,
    -- Nao valem para travas e conferencia: a tela passa p_aceita_antecipacao=false.
    'bonus_antecipacao', antecipacao::integer,
    'bonus_sequencia', sequencia::integer,
    'bonus_critica_salva', critica::integer,
    'bonus_cobriu_colega', colega::integer,
    'bonus_bruto', pedido::integer,
    -- Soma dos bonus limitada a +100% do valor da tarefa (2.4).
    'bonus_aplicado', LEAST(pedido, valor)::integer,
    'bonus_cortado_pelo_teto', GREATEST(0, pedido - valor)::integer,
    'total', (valor + LEAST(pedido, valor))::integer
  )
  FROM soma;
$fn$;

COMMENT ON FUNCTION public.bonus_da_entrega(integer, boolean, boolean, integer, boolean, boolean) IS
  'E456: bonus da entrega no prazo (ESPEC-PESO 2.4). Antecipado +20%, sequencia +10%/+20%, critica salva +50%, cobriu colega +25%; soma limitada a +100% da tarefa.';

-- Estorno quando a tarefa reabre (2.7): o ganho e os bonus da conclusao voltam
-- como lancamento novo ligado ao original. Nada e apagado nem alterado.
CREATE OR REPLACE FUNCTION public.estornar_ganho_da_tarefa(
  p_user_id uuid,
  p_tipo text,
  p_motivo text
)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
DECLARE
  v_uid uuid := auth.uid();
  v_origem uuid;
  v_valor integer;
  v_novo uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'entre na sua conta para estornar ganho' USING ERRCODE = '42501';
  END IF;
  IF NOT public.has_role(v_uid, 'admin') AND NOT public.has_role(v_uid, 'manager') THEN
    RAISE EXCEPTION 'somente admin ou gestor estorna ganho de tarefa' USING ERRCODE = '42501';
  END IF;
  IF btrim(COALESCE(p_motivo, '')) = '' THEN
    RAISE EXCEPTION 'o estorno exige motivo escrito' USING ERRCODE = '22023';
  END IF;

  SELECT id, pontos INTO v_origem, v_valor
  FROM public.extrato_pontos
  WHERE user_id = p_user_id
    AND tipo = p_tipo
    AND pontos > 0
    AND NOT EXISTS (SELECT 1 FROM public.extrato_pontos e2 WHERE e2.estorna_id = extrato_pontos.id)
  ORDER BY criado_em DESC
  LIMIT 1;

  IF v_origem IS NULL THEN
    RETURN jsonb_build_object('estornado', false, 'motivo', 'nenhum ganho sem estorno para este tipo');
  END IF;

  INSERT INTO public.extrato_pontos (user_id, tipo, pontos, estorna_id, vale_de_verdade, explicacao)
  VALUES (p_user_id, 'estorno_ganho', -v_valor, v_origem, false,
          'Tarefa reaberta: estorno do ganho de ' || p_tipo || '. Motivo: ' || btrim(p_motivo))
  RETURNING id INTO v_novo;

  RETURN jsonb_build_object(
    'estornado', true, 'lancamento_id', v_novo,
    'origem_id', v_origem, 'pontos', -v_valor);
END;
$fn$;

REVOKE ALL ON FUNCTION public.estornar_ganho_da_tarefa(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.estornar_ganho_da_tarefa(uuid, text, text) TO authenticated;

COMMIT;
