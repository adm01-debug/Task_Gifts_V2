CREATE OR REPLACE FUNCTION public.zapp_grupo_do_departamento(_departamento_id uuid)
 RETURNS uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT g.id
    FROM public.zapp_grupos_trabalho g
   WHERE g.departamento_id = _departamento_id
     AND g.ativo
   ORDER BY g.nome
   LIMIT 1;
$function$
