CREATE OR REPLACE FUNCTION public.skip_onboarding()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_user uuid := auth.uid();
  v_linha public.onboarding_progress;
begin
  if v_user is null then
    return jsonb_build_object('success', false, 'reason', 'not_authenticated');
  end if;

  perform public.ensure_onboarding_progress(v_user);

  update public.onboarding_progress
     set completed_at = coalesce(completed_at, now())
   where user_id = v_user
  returning * into v_linha;

  return jsonb_build_object('success', true, 'progress', to_jsonb(v_linha));
end $function$
