CREATE OR REPLACE FUNCTION public.peso_do_caso(p_linha pesos_tarefa)
 RETURNS integer
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
  SELECT CASE
           WHEN p_linha.conta_na_mae THEN 0
           ELSE public.faixa_do_peso(
                  LEAST(10,
                    p_linha.nota_data + p_linha.nota_dinheiro + p_linha.nota_cliente
                    + p_linha.nota_cascata + p_linha.nota_irreversivel
                    + CASE WHEN p_linha.ajuste_resposta_rapida THEN 1 ELSE 0 END))
         END;
$function$
