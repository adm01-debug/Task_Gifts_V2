CREATE OR REPLACE FUNCTION public.listar_pesos_tarefa(p_sistema text DEFAULT NULL::text)
 RETURNS TABLE(id uuid, sistema text, tipo text, rotulo text, nota_data smallint, nota_dinheiro smallint, nota_cliente smallint, nota_cascata smallint, nota_irreversivel smallint, conta_na_mae boolean, ajuste_resposta_rapida boolean, pontua_por text, prazo_minutos integer, peso integer, valor_pontos integer, vigente_de timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
$function$
