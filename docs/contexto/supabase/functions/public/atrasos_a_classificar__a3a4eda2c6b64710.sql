CREATE OR REPLACE FUNCTION public.atrasos_a_classificar(p_limite integer DEFAULT 50)
 RETURNS TABLE(id uuid, sistema text, tipo text, titulo text, user_id uuid, peso integer, valor_pontos integer, atraso_horas_uteis numeric, fator_tempo numeric, dano smallint, grau_decidido text, classificar_ate timestamp with time zone, perda_simulada integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT a.id, a.sistema, a.tipo, a.titulo, a.user_id, a.peso, a.valor_pontos,
         a.atraso_horas_uteis, a.fator_tempo, a.dano, a.grau_decidido, a.classificar_ate,
         (CASE WHEN a.grau_decidido = 'G0' OR a.peso = 0 THEN 0
               ELSE LEAST(
                 ROUND(a.valor_pontos * a.fator_tempo * public.fator_do_dano(a.dano)
                       * public.fator_da_natureza(a.grau_decidido) * a.circunstancia),
                 CASE WHEN a.grau_decidido = 'G1' THEN 2 * a.valor_pontos ELSE 5 * a.valor_pontos END)
          END)::integer AS perda_simulada
  FROM public.atraso_pendente_do_gestor a
  WHERE (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager'))
    AND a.criado_em > now() - interval '30 days'
  ORDER BY a.decidido_em NULLS FIRST, a.classificar_ate
  LIMIT GREATEST(1, LEAST(COALESCE(p_limite, 50), 200));
$function$
