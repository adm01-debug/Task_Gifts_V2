CREATE OR REPLACE FUNCTION public.user_achievements_concede_titulos()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  perform public._grant_titles_internal(new.user_id);
  return new;
end;
$function$
