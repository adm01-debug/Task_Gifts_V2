CREATE OR REPLACE FUNCTION public.complete_onboarding_step(p_step_id text)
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
  if p_step_id is null or not exists (
    select 1 from public.onboarding_step_rewards() r where r.step_id = p_step_id
  ) then
    return jsonb_build_object('success', false, 'reason', 'unknown_step');
  end if;

  perform public.ensure_onboarding_progress(v_user);

  update public.onboarding_progress
     set completed_steps = case
           when p_step_id = any (coalesce(completed_steps, '{}'::text[])) then coalesce(completed_steps, '{}'::text[])
           else array_append(coalesce(completed_steps, '{}'::text[]), p_step_id)
         end,
         current_step = least(
           (case
              when p_step_id = any (coalesce(completed_steps, '{}'::text[])) then cardinality(coalesce(completed_steps, '{}'::text[]))
              else cardinality(coalesce(completed_steps, '{}'::text[])) + 1
            end),
           (select count(*) - 1 from public.onboarding_step_rewards())
         ),
         completed_at = case
           when (case
                   when p_step_id = any (coalesce(completed_steps, '{}'::text[])) then cardinality(coalesce(completed_steps, '{}'::text[]))
                   else cardinality(coalesce(completed_steps, '{}'::text[])) + 1
                 end) >= (select count(*) from public.onboarding_step_rewards())
           then coalesce(completed_at, now())
           else completed_at
         end
   where user_id = v_user
  returning * into v_linha;

  return jsonb_build_object('success', true, 'progress', to_jsonb(v_linha));
end $function$
