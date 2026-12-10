CREATE OR REPLACE FUNCTION public.sync_trail_progress(p_trail_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_user uuid := auth.uid();
  v_linha public.trail_enrollments;
  v_antes timestamp with time zone;
  v_xp integer := 0;
  v_coins integer := 0;
begin
  if v_user is null then
    return jsonb_build_object('success', false, 'reason', 'not_authenticated');
  end if;

  select * into v_linha
    from public.trail_enrollments te
   where te.user_id = v_user and te.trail_id = p_trail_id;

  if v_linha.id is null then
    return jsonb_build_object('success', false, 'reason', 'unknown_enrollment');
  end if;

  v_antes := v_linha.completed_at;

  update public.trail_enrollments
     set progress_percent = progress_percent
   where id = v_linha.id
  returning * into v_linha;

  if v_linha.completed_at is not null and (v_antes is null or v_antes <> v_linha.completed_at) then
    select amount into v_xp from public.add_xp(v_user, 'trail_finish', v_linha.id::text, 0);
    select coins into v_coins from public.add_coins(v_user, 'trail_finish', v_linha.id::text);
  end if;

  return jsonb_build_object(
    'success', true,
    'enrollment', to_jsonb(v_linha),
    'just_completed', (v_linha.completed_at is not null and v_antes is null),
    'xp', coalesce(v_xp, 0),
    'coins', coalesce(v_coins, 0)
  );
end $function$
