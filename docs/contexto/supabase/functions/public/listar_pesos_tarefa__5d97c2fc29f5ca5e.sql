CREATE OR REPLACE FUNCTION public.listar_pesos_tarefa(p_sistema text DEFAULT NULL::text)
 RETURNS TABLE(id uuid, sistema text, tipo text, rotulo text, nota_data smallint, nota_dinheiro smallint, nota_cliente smallint, nota_cascata smallint, nota_irreversivel smallint, conta_na_mae boolean, ajuste_resposta_rapida boolean, pontua_por text, prazo_minutos integer, peso integer, valor_pontos integer, vigente_de timestamp with time zone, codigo text, cargo text, dano_tipico smallint, causa_externa text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT p.id, p.sistema, p.tipo, p.rotulo, p.nota_data, p.nota_dinheiro, p.nota_cliente,
         p.nota_cascata, p.nota_irreversivel, p.conta_na_mae, p.ajuste_resposta_rapida,
         p.pontua_por, p.prazo_minutos, public.peso_do_caso(p),
         public.peso_do_caso(p) * 10, p.vigente_de,
         p.codigo, p.cargo, p.dano_tipico, p.causa_externa
  FROM public.pesos_tarefa p
  WHERE p_sistema IS NULL OR p.sistema = p_sistema
  ORDER BY p.sistema, public.peso_do_caso(p) DESC NULLS LAST, p.tipo;
$function$
