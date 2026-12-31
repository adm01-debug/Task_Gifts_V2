CREATE OR REPLACE FUNCTION public.profiles_concede_titulos_por_nivel()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if new.level is distinct from old.level then
    perform public._grant_titles_internal(new.id);
  end if;
  return new;
end;
$function$
