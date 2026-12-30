-- Volta da 20261304090000_peso_inicial_bonus_e_estorno.sql (E456, 2a parte).
-- Uso: psql -v ON_ERROR_STOP=1 -f 20261304090000_peso_inicial_bonus_e_estorno.down.sql
-- Devolve bonus_da_entrega a assinatura antiga (5 argumentos) antes de apagar a
-- versao nova, e tira a carga inicial pelo codigo do gatilho.

BEGIN;

DROP FUNCTION IF EXISTS public.estornar_ganho_da_tarefa(uuid, text, text);

DROP FUNCTION IF EXISTS public.listar_pesos_tarefa(text);

DROP FUNCTION IF EXISTS public.bonus_da_entrega(integer, boolean, boolean, integer, boolean, boolean);
-- A assinatura de 5 volta sem grant; o anon continua sem executa-la.

ALTER TABLE public.pesos_tarefa DISABLE TRIGGER pesos_tarefa_guarda;

DELETE FROM public.pesos_tarefa
WHERE codigo IN (
  'CH-01','CH-02','CH-03','CH-07','CH-08','CH-09','CH-12','CH-14','CH-15','CH-19',
  'CH-20','CH-21','CH-22','CH-23',
  'GI-02','GI-06',
  'DS-01','DS-02','DS-04','DS-07','DS-07b','DS-09','DS-10',
  'SU-01','SU-03','SU-05','SU-06','SU-09','SU-10','SU-11','SU-12','SU-13',
  'FG-01','FG-03','FG-04','FG-05','FG-07','FG-08','FG-09',
  'ES-01','ES-02','ES-04','ES-06','ES-09','ES-10','ES-11','ES-13','ES-15',
  'LO-01','LO-02','LO-03','LO-05','LO-07','LO-08','LO-10','LO-11','LA-03',
  'FI-02','FI-03','FI-04','FI-05','FI-07','FI-10','FI-22','FI-23','FI-11','FI-12',
  'FI-13','FI-14','FI-16','FI-17','FI-18','FI-19','FI-20',
  'SI-04','SI-05','SI-07',
  'DP-01','DP-02','DP-03','DP-04','DP-05','DP-06','DP-08','DP-09','DP-10','DP-11',
  'DP-12','DP-13','DP-14','TI-01','TI-02','LC-01','LC-02',
  'ZA-03','ZA-04','ZA-05',
  'X-01','X-02','X-04','X-05','X-06','X-07','X-08'
);

ALTER TABLE public.pesos_tarefa ENABLE TRIGGER pesos_tarefa_guarda;

DROP INDEX IF EXISTS public.pesos_tarefa_codigo_uk;

DO $vazio$
BEGIN
  IF EXISTS (SELECT 1 FROM public.pesos_tarefa WHERE codigo IS NOT NULL) THEN
    RAISE EXCEPTION 'a tabela de pesos mudou depois da carga inicial: resolva a mao antes de tirar as colunas';
  END IF;
END
$vazio$;

-- peso_do_caso e listar_pesos_tarefa (migracao anterior) mostram a coluna codigo:
-- saem antes, senao apagar a coluna quebra as duas.
DROP FUNCTION IF EXISTS public.listar_pesos_tarefa(text);
DO $pc$ DECLARE r record; BEGIN
  FOR r IN SELECT pg_get_function_identity_arguments(p.oid) a FROM pg_proc p
           WHERE p.pronamespace='public'::regnamespace AND p.proname='peso_do_caso' LOOP
    EXECUTE 'DROP FUNCTION public.peso_do_caso(' || r.a || ') CASCADE';
  END LOOP;
END $pc$;

ALTER TABLE public.pesos_tarefa
  DROP COLUMN IF EXISTS causa_externa,
  DROP COLUMN IF EXISTS dano_tipico,
  DROP COLUMN IF EXISTS cargo,
  DROP COLUMN IF EXISTS codigo;

-- Devolve bonus_da_entrega identica a versao da 20261302120000.
CREATE OR REPLACE FUNCTION public.bonus_da_entrega(
  p_peso integer,
  p_usou_ate_metade_do_prazo boolean DEFAULT false,
  p_aceita_antecipacao boolean DEFAULT true,
  p_sequencia integer DEFAULT 0,
  p_tarefa_critica_salva boolean DEFAULT false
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
                THEN ROUND(valor * 0.50) ELSE 0 END AS critica
    FROM base
  )
  SELECT jsonb_build_object(
    'valor_pontos', valor::integer,
    -- Nao valem para travas e conferencia: a tela passa p_aceita_antecipacao=false.
    'bonus_antecipacao', antecipacao::integer,
    'bonus_sequencia', sequencia::integer,
    'bonus_critica_salva', critica::integer,
    'total', (valor + antecipacao + sequencia + critica)::integer
  )
  FROM partes;
$fn$;

-- Devolve peso_do_caso identica a versao da 20261302120000 (o drop acima a levou junto).
CREATE OR REPLACE FUNCTION public.peso_do_caso(p_linha public.pesos_tarefa)
RETURNS integer
LANGUAGE sql
IMMUTABLE
SET search_path TO 'public'
AS $fn$
  SELECT CASE
           WHEN p_linha.conta_na_mae THEN 0
           ELSE public.faixa_do_peso(
                  LEAST(10,
                    p_linha.nota_data + p_linha.nota_dinheiro + p_linha.nota_cliente
                    + p_linha.nota_cascata + p_linha.nota_irreversivel
                    + CASE WHEN p_linha.ajuste_resposta_rapida THEN 1 ELSE 0 END))
         END;
$fn$;

-- Devolve listar_pesos_tarefa identica a versao da 20261302120000.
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
  vigente_de timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
  SELECT pt.id, pt.sistema, pt.tipo, pt.rotulo,
         pt.nota_data, pt.nota_dinheiro, pt.nota_cliente, pt.nota_cascata, pt.nota_irreversivel,
         pt.conta_na_mae, pt.ajuste_resposta_rapida, pt.pontua_por, pt.prazo_minutos,
         public.peso_do_caso(pt) AS peso,
         public.peso_do_caso(pt) * 10 AS valor_pontos,
         pt.vigente_de
  FROM (
    SELECT DISTINCT ON (sistema, tipo) *
    FROM public.pesos_tarefa
    ORDER BY sistema, tipo, vigente_de DESC
  ) pt
  WHERE p_sistema IS NULL OR pt.sistema = p_sistema
  ORDER BY pt.sistema, public.peso_do_caso(pt) DESC, pt.rotulo;
$fn$;
REVOKE ALL ON FUNCTION public.listar_pesos_tarefa(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.listar_pesos_tarefa(text) TO authenticated;

REVOKE ALL ON FUNCTION public.bonus_da_entrega(integer, boolean, boolean, integer, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.bonus_da_entrega(integer, boolean, boolean, integer, boolean) TO authenticated;

COMMIT;
