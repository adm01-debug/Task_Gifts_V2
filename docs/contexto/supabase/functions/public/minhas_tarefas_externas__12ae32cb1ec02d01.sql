CREATE OR REPLACE FUNCTION public.minhas_tarefas_externas()
 RETURNS TABLE(id uuid, external_system text, tarefa_dono_id uuid, title text, status text, deadline_at timestamp with time zone, completed_at timestamp with time zone, xp_reward integer, coin_reward integer, atraso_horas_uteis numeric, is_late boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT et.et_id, et.external_system, et.tarefa_dono_id,
         COALESCE(et.title, 'Tarefa'), et.status, et.deadline_at, et.completed_at,
         et.xp_reward, et.coin_reward,
         NULLIF(et.metadata #>> '{ultima_conclusao,atraso_horas_uteis}', '')::numeric,
         COALESCE(NULLIF(et.metadata #>> '{ultima_conclusao,atraso_horas_uteis}', '')::numeric > 0, false)
    FROM (
      SELECT et2.id                AS et_id,
             et2.external_system,
             et2.tarefa_dono_id,
             et2.title,
             et2.status,
             et2.deadline_at,
             et2.completed_at,
             et2.xp_reward,
             et2.coin_reward,
             et2.metadata
        FROM public.external_tasks et2
       WHERE auth.uid() IS NOT NULL
         AND COALESCE(et2.assignee_user_id, et2.user_id) = auth.uid()
    ) et
   ORDER BY COALESCE(et.deadline_at, et.completed_at) DESC NULLS LAST
   LIMIT 100;
$function$
