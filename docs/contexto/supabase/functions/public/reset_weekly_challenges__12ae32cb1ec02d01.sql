CREATE OR REPLACE FUNCTION public.reset_weekly_challenges()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    return jsonb_build_object('success', false, 'reason', 'not_authenticated');
  end if;

  update public.user_challenges
     set is_active = false
   where user_id = v_user and is_active;

  return jsonb_build_object('success', true);
end $function$
