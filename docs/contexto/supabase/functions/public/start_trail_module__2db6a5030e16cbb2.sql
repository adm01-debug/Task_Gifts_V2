CREATE OR REPLACE FUNCTION public.start_trail_module(p_module_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_user uuid := auth.uid();
  v_trail uuid;
  v_linha public.module_progress;
begin
  if v_user is null then
    return jsonb_build_object('success', false, 'reason', 'not_authenticated');
  end if;

  select tm.trail_id into v_trail from public.trail_modules tm where tm.id = p_module_id;
  if v_trail is null then
    return jsonb_build_object('success', false, 'reason', 'unknown_module');
  end if;
  if not exists (
    select 1 from public.trail_enrollments te
     where te.user_id = v_user and te.trail_id = v_trail
  ) then
    return jsonb_build_object('success', false, 'reason', 'not_enrolled');
  end if;

  select * into v_linha
    from public.module_progress mp
   where mp.user_id = v_user and mp.module_id = p_module_id
   order by mp.started_at
   limit 1;

  if v_linha.id is null then
    insert into public.module_progress (user_id, module_id, attempts)
    values (v_user, p_module_id, 1)
    returning * into v_linha;
  else
    update public.module_progress
       set attempts = coalesce(attempts, 0) + 1
     where id = v_linha.id
    returning * into v_linha;
  end if;

  return jsonb_build_object('success', true, 'progress', to_jsonb(v_linha));
end $function$
