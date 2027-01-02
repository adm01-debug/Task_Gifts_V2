CREATE OR REPLACE FUNCTION public.minhas_tarefas_pontuadas(p_limite integer DEFAULT 50)
 RETURNS TABLE(id uuid, evento_id uuid, origem text, tarefa_id text, tarefa_dono_id uuid, concluida_em timestamp with time zone, xp integer, coins integer, resultado text, motivo text, criada_em timestamp with time zone, estornada boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT tp.id, tp.evento_id, tp.origem, tp.tarefa_id, tp.tarefa_dono_id,
         tp.concluida_em, tp.xp, tp.coins, tp.resultado, tp.motivo, tp.criada_em,
         tp.resultado = 'pontuado' AND NOT EXISTS (
           SELECT 1 FROM public.economy_grants g
            WHERE g.user_id = tp.user_id AND g.kind = 'external_task'
              AND g.source_id = tp.tarefa_id AND g.revoked_at IS NULL AND g.amount > 0)
    FROM public.tarefa_pontuada tp
   WHERE auth.uid() IS NOT NULL
     AND tp.user_id = auth.uid()
   ORDER BY tp.concluida_em DESC
   LIMIT LEAST(GREATEST(COALESCE(p_limite, 50), 1), 200);
$function$
