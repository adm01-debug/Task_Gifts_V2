CREATE OR REPLACE FUNCTION public.tg_desafio_feedback()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_user uuid;
begin
  select fr.from_user_id into v_user
    from public.feedback_requests fr
   where fr.id = NEW.request_id;

  if v_user is not null then
    perform public.avancar_desafio_do_usuario(v_user, 'feedback', 1);
  end if;

  return null;
end;
$function$
