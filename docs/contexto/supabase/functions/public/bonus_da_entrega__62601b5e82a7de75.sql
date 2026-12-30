CREATE OR REPLACE FUNCTION public.bonus_da_entrega(p_peso integer, p_usou_ate_metade_do_prazo boolean DEFAULT false, p_aceita_antecipacao boolean DEFAULT true, p_sequencia integer DEFAULT 0, p_tarefa_critica_salva boolean DEFAULT false, p_cobriu_colega boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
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
$function$
