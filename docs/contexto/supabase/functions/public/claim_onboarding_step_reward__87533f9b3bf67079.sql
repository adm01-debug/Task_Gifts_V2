CREATE OR REPLACE FUNCTION public.claim_onboarding_step_reward(p_step_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_user uuid := auth.uid();
  v_linha public.onboarding_progress;
  v_xp integer;
  v_coins integer;
begin
  if v_user is null then
    return jsonb_build_object('success', false, 'reason', 'not_authenticated');
  end if;
  if p_step_id is null or not exists (
    select 1 from public.onboarding_step_rewards() r where r.step_id = p_step_id
  ) then
    return jsonb_build_object('success', false, 'reason', 'unknown_step');
  end if;

  select * into v_linha from public.onboarding_progress op where op.user_id = v_user;
  if v_linha.id is null then
    return jsonb_build_object('success', false, 'reason', 'unknown_onboarding');
  end if;
  if not (p_step_id = any (coalesce(v_linha.completed_steps, '{}'::text[]))) then
    return jsonb_build_object('success', false, 'reason', 'step_not_completed');
  end if;
  if p_step_id = any (coalesce(v_linha.rewards_claimed, '{}'::text[])) then
    return jsonb_build_object('success', false, 'reason', 'already_claimed');
  end if;

  update public.onboarding_progress
     set rewards_claimed = array_append(coalesce(rewards_claimed, '{}'::text[]), p_step_id)
   where user_id = v_user;

  -- `economy_reward_source('onboard', ...)` confere que o passo esta marcado
  -- como resgatado: a linha acima e o fato. O valor vem de
  -- `onboarding_step_rewards()` no banco, nunca do chamador.
  select amount into v_xp from public.add_xp(v_user, 'onboard', p_step_id, 0);
  select coins into v_coins from public.add_coins(v_user, 'onboard', p_step_id);

  return jsonb_build_object(
    'success', true,
    'xp', coalesce(v_xp, 0),
    'coins', coalesce(v_coins, 0)
  );
end $function$
