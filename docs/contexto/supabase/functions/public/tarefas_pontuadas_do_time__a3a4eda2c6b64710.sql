CREATE OR REPLACE FUNCTION public.tarefas_pontuadas_do_time(p_limite integer DEFAULT 100)
 RETURNS TABLE(id uuid, evento_id uuid, origem text, tarefa_id text, user_id uuid, concluida_em timestamp with time zone, xp integer, coins integer, resultado text, motivo text, criada_em timestamp with time zone, estornada boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'entre na sua conta para ver os pontos do time' USING ERRCODE = '42501';
  END IF;
  IF NOT public.has_role(auth.uid(), 'admin') AND NOT public.has_role(auth.uid(), 'manager') THEN
    RAISE EXCEPTION 'somente admin ou gestor ve os pontos do time' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
    SELECT tp.id, tp.evento_id, tp.origem, tp.tarefa_id, tp.user_id,
           tp.concluida_em, tp.xp, tp.coins, tp.resultado, tp.motivo, tp.criada_em,
           tp.resultado = 'pontuado' AND NOT EXISTS (
             SELECT 1 FROM public.economy_grants g
              WHERE g.user_id = tp.user_id AND g.kind = 'external_task'
                AND g.source_id = tp.tarefa_id AND g.revoked_at IS NULL AND g.amount > 0)
      FROM public.tarefa_pontuada tp
     ORDER BY tp.concluida_em DESC
     LIMIT LEAST(GREATEST(COALESCE(p_limite, 100), 1), 500);
END;
$function$
