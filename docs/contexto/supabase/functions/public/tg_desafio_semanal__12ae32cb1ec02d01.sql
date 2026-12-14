CREATE OR REPLACE FUNCTION public.tg_desafio_semanal()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_user uuid;
  v_type text := TG_ARGV[0];
  v_col text := TG_ARGV[1];
begin
  begin
    v_user := nullif(to_jsonb(NEW) ->> v_col, '')::uuid;
  exception when others then
    return null;
  end;

  if v_user is null then
    return null;
  end if;

  perform public.avancar_desafio_do_usuario(v_user, v_type, 1);
  return null;
end;
$function$
