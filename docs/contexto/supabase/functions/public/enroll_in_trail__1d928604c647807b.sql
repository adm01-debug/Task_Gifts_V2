CREATE OR REPLACE FUNCTION public.enroll_in_trail(p_trail_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_user uuid := auth.uid();
  v_linha public.trail_enrollments;
begin
  if v_user is null then
    return jsonb_build_object('success', false, 'reason', 'not_authenticated');
  end if;
  if not exists (select 1 from public.learning_trails lt where lt.id = p_trail_id) then
    return jsonb_build_object('success', false, 'reason', 'unknown_trail');
  end if;

  select * into v_linha
    from public.trail_enrollments te
   where te.user_id = v_user and te.trail_id = p_trail_id
   order by te.started_at
   limit 1;

  if v_linha.id is null then
    insert into public.trail_enrollments (user_id, trail_id)
    values (v_user, p_trail_id)
    returning * into v_linha;
  end if;

  return jsonb_build_object('success', true, 'enrollment', to_jsonb(v_linha));
end $function$
