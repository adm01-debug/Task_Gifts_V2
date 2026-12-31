-- Desfaz a 20261304091100_pesos_corrigidos_bonus_e_estorno.
-- Devolve cada peso de dano ao valor que estava no banco antes dela (o da carga da
-- 20261304090000), volta a trava de 0 a 4 e tira as funcoes que ela criou ou trocou.
-- Nada e apagado do extrato: o estorno grava lancamento novo e o desfazer nao mexe nele.

-- Transacao: o arquivo inteiro roda numa transacao (BEGIN no comeco, COMMIT no fim).
-- Quem executa usa: psql -v ON_ERROR_STOP=1 --single-transaction -f <este arquivo>.
-- Sem isso, um RAISE EXCEPTION dentro de DO aborta so o bloco e o psql segue para os
-- DROP seguintes, deixando o banco pela metade.
BEGIN;


-- 1) Pesos de dano de volta ao valor anterior. So grava se o valor hoje for o novo.
DO $desfaz_pesos$
DECLARE
  r record;
  n integer := 0;
  total integer := 0;
BEGIN
  FOR r IN SELECT * FROM (VALUES
    ('Champions', 'CH-01', 3),
    ('Champions', 'CH-02', 3),
    ('Champions', 'CH-03', 1),
    ('Champions', 'CH-07', 3),
    ('Champions', 'CH-08', 2),
    ('Champions', 'CH-09', 2),
    ('Champions', 'CH-12', 3),
    ('Champions', 'CH-14', 3),
    ('Champions', 'CH-15', 4),
    ('Champions', 'CH-19', 1),
    ('Champions', 'CH-20', 3),
    ('Champions', 'CH-21', 4),
    ('Champions', 'CH-22', 5),
    ('Champions', 'CH-23', 3),
    ('Gifts', 'GI-02', 3),
    ('Gifts', 'GI-06', 3),
    ('Design', 'DS-01', 3),
    ('Design', 'DS-02', 3),
    ('Design', 'DS-04', 3),
    ('Design', 'DS-07', 5),
    ('Design', 'DS-07b', 5),
    ('Design', 'DS-09', 1),
    ('Design', 'DS-10', 4),
    ('Supply', 'SU-01', 4),
    ('Supply', 'SU-03', 4),
    ('Supply', 'SU-05', 3),
    ('Supply', 'SU-06', 4),
    ('Supply', 'SU-09', 4),
    ('Supply', 'SU-10', 4),
    ('Supply', 'SU-11', 4),
    ('Supply', 'SU-12', 5),
    ('Supply', 'SU-13', 4),
    ('Fast', 'FG-01', 3),
    ('Fast', 'FG-03', 3),
    ('Fast', 'FG-04', 5),
    ('Fast', 'FG-05', 1),
    ('Fast', 'FG-07', 5),
    ('Fast', 'FG-08', 4),
    ('Fast', 'FG-09', 1),
    ('Estoki', 'ES-01', 4),
    ('Estoki', 'ES-02', 1),
    ('Estoki', 'ES-04', 5),
    ('Estoki', 'ES-06', 1),
    ('Estoki', 'ES-09', 5),
    ('Estoki', 'ES-10', 4),
    ('Estoki', 'ES-11', 1),
    ('Estoki', 'ES-13', 5),
    ('Estoki', 'ES-15', 1),
    ('Logistica', 'LO-01', 3),
    ('Logistica', 'LO-02', 3),
    ('Logistica', 'LO-03', 4),
    ('Logistica', 'LO-05', 4),
    ('Logistica', 'LO-07', 1),
    ('Logistica', 'LO-08', 4),
    ('Logistica', 'LO-10', 2),
    ('Logistica', 'LO-11', 4),
    ('Logistica', 'LA-03', 3),
    ('Finance', 'FI-02', 5),
    ('Finance', 'FI-03', 4),
    ('Finance', 'FI-04', 5),
    ('Finance', 'FI-05', 1),
    ('Finance', 'FI-07', 4),
    ('Finance', 'FI-10', 3),
    ('Finance', 'FI-22', 4),
    ('Finance', 'FI-23', 2),
    ('Finance', 'FI-11', 4),
    ('Finance', 'FI-12', 4),
    ('Finance', 'FI-13', 2),
    ('Finance', 'FI-14', 3),
    ('Finance', 'FI-16', 5),
    ('Finance', 'FI-17', 4),
    ('Finance', 'FI-18', 1),
    ('Finance', 'FI-19', 3),
    ('Finance', 'FI-20', 2),
    ('Singu', 'SI-04', 3),
    ('Singu', 'SI-05', 1),
    ('Singu', 'SI-07', 3),
    ('Administrativo', 'DP-01', 2),
    ('Administrativo', 'DP-02', 2),
    ('Administrativo', 'DP-03', 2),
    ('Administrativo', 'DP-04', 4),
    ('Administrativo', 'DP-05', 1),
    ('Administrativo', 'DP-06', 2),
    ('Administrativo', 'DP-08', 2),
    ('Administrativo', 'DP-09', 1),
    ('Administrativo', 'DP-10', 2),
    ('Administrativo', 'DP-11', 1),
    ('Administrativo', 'DP-12', 3),
    ('Administrativo', 'DP-13', 1),
    ('Administrativo', 'DP-14', 1),
    ('Administrativo', 'TI-01', 4),
    ('Administrativo', 'TI-02', 2),
    ('Administrativo', 'LC-01', 1),
    ('Administrativo', 'LC-02', 1),
    ('Zapp', 'ZA-03', 1),
    ('Zapp', 'ZA-04', 1),
    ('Zapp', 'ZA-05', 1),
    ('Transversal', 'X-01', 3),
    ('Transversal', 'X-02', 3),
    ('Transversal', 'X-04', 1),
    ('Transversal', 'X-05', 1),
    ('Transversal', 'X-06', 1),
    ('Transversal', 'X-07', 1),
    ('Transversal', 'X-08', 1)
  ) AS t(sistema, codigo, dano)
  LOOP
    total := total + 1;
    UPDATE public.pesos_tarefa p
       SET dano_tipico = r.dano
     WHERE p.sistema = r.sistema
       AND p.codigo = r.codigo
       AND p.dano_tipico <> r.dano
       AND NOT EXISTS (SELECT 1 FROM public.pesos_tarefa n WHERE n.sistema = p.sistema AND n.codigo = p.codigo AND n.vigente_de > p.vigente_de);
    GET DIAGNOSTICS n = ROW_COUNT;
  END LOOP;
  RAISE NOTICE 'pesos devolvidos: % linha(s) conferida(s)', total;
END
$desfaz_pesos$;

UPDATE public.pesos_tarefa p
   SET dano_tipico = 4
 WHERE dano_tipico = 5
   AND NOT EXISTS (SELECT 1 FROM public.pesos_tarefa n
                   WHERE n.sistema = p.sistema AND n.codigo = p.codigo AND n.vigente_de > p.vigente_de);

-- 2) Trava de volta a 0..4. So depois que nenhum gatilho tem 5 (a trava barraria a linha).
ALTER TABLE public.pesos_tarefa DROP CONSTRAINT IF EXISTS pesos_tarefa_dano_tipico_check;
ALTER TABLE public.pesos_tarefa
  ADD CONSTRAINT pesos_tarefa_dano_tipico_check CHECK (dano_tipico BETWEEN 0 AND 4);
COMMENT ON COLUMN public.pesos_tarefa.dano_tipico IS
  'Dano ao negocio se a tarefa atrasar: 0 nada, 1 retrabalho interno, 2 atrasa colega, 3 para parte da entrega, 4 entrega perdida ou risco de multa';

-- 2b) A trava da coluna nasceu no ADD COLUMN da 20261304090000 sem nome e aceitando 0..5.
-- Ao volta-la para 0..4, os 12 gatilhos com dano 5 (pagou, emitiu nota, gravou ou
-- despachou) deixariam de caber. Por isso, antes, esses voltam a 4: e o teto que a
-- producao tinha antes desta mudanca. O desfazer NAO devolve o dano 5 para quem ja
-- estava com 5; isso fica registrado aqui e na PR.
-- 3) Funcoes. O estorno so existe nesta mudanca: sai inteiro.
-- O bonus fica com a assinatura de 6 argumentos da carga, que e o estado anterior.
-- A lista volta exatamente ao corpo da 20261304090000 (conferido: igual nas duas versoes).
-- Colunas que esta mudanca criou: saem (a ordem segue as dependecias).
ALTER TABLE public.pesos_tarefa DROP CONSTRAINT IF EXISTS pesos_tarefa_causa_externa_check;
ALTER TABLE public.pesos_tarefa DROP COLUMN IF EXISTS causa_externa;
ALTER TABLE public.pesos_tarefa DROP COLUMN IF EXISTS cargo;
ALTER TABLE public.pesos_tarefa DROP COLUMN IF EXISTS codigo;

DROP FUNCTION IF EXISTS public.estornar_ganho_da_tarefa(uuid, text, text);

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

COMMIT;
