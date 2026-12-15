CREATE OR REPLACE FUNCTION public.zapp_grupo_do_colaborador(_usuario_id uuid)
 RETURNS uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT g.id
    FROM public.team_members tm
    JOIN public.zapp_grupos_trabalho g
      ON g.departamento_id = tm.department_id
   WHERE tm.user_id = _usuario_id
     AND g.ativo
     AND NOT EXISTS (
       SELECT 1 FROM public.colaborador_grupo_suprimento s
        WHERE s.usuario_id = _usuario_id
     )
   ORDER BY g.nome
   LIMIT 1;
$function$
