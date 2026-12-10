CREATE OR REPLACE FUNCTION public.ensure_onboarding_progress(p_user_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_chamador uuid := auth.uid();
  v_linha public.onboarding_progress;
begin
  if v_chamador is null then
    return jsonb_build_object('success', false, 'reason', 'not_authenticated');
  end if;
  if p_user_id is null or p_user_id <> v_chamador then
    return jsonb_build_object('success', false, 'reason', 'forbidden_user');
  end if;

  select * into v_linha from public.onboarding_progress op where op.user_id = p_user_id;

  if v_linha.id is null then
    insert into public.onboarding_progress (user_id)
    values (p_user_id)
    returning * into v_linha;
  end if;

  return jsonb_build_object('success', true, 'progress', to_jsonb(v_linha));
end $function$
