CREATE OR REPLACE FUNCTION public.advance_seasonal_challenge(p_challenge_id uuid, p_amount integer DEFAULT 1)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_user uuid := auth.uid();
  v_campanha public.seasonal_events;
  v_desafio public.seasonal_challenges;
  v_linha public.user_seasonal_progress;
begin
  if v_user is null then
    return jsonb_build_object('success', false, 'reason', 'not_authenticated');
  end if;
  if p_amount is null or p_amount <= 0 then
    return jsonb_build_object('success', false, 'reason', 'invalid_amount');
  end if;

  select * into v_desafio from public.seasonal_challenges sc where sc.id = p_challenge_id;
  if v_desafio.id is null then
    return jsonb_build_object('success', false, 'reason', 'unknown_challenge');
  end if;

  select * into v_campanha from public.seasonal_events e where e.id = v_desafio.event_id;
  if v_campanha.id is null
     or not coalesce(v_campanha.is_active, true)
     or v_campanha.starts_at > now()
     or v_campanha.ends_at < now() then
    return jsonb_build_object('success', false, 'reason', 'event_not_active');
  end if;

  select * into v_linha
    from public.user_seasonal_progress usp
   where usp.user_id = v_user and usp.challenge_id = p_challenge_id;

  if v_linha.id is null then
    insert into public.user_seasonal_progress (user_id, challenge_id, current_value, completed_at)
    values (
      v_user,
      p_challenge_id,
      least(v_desafio.target_value, p_amount),
      case when p_amount >= v_desafio.target_value then now() else null end
    )
    returning * into v_linha;
  elsif v_linha.completed_at is null then
    update public.user_seasonal_progress
       set current_value = least(v_desafio.target_value, coalesce(current_value, 0) + p_amount),
           completed_at = case
             when coalesce(current_value, 0) + p_amount >= v_desafio.target_value then now()
             else completed_at
           end
     where id = v_linha.id
    returning * into v_linha;
  end if;

  return jsonb_build_object('success', true, 'progress', to_jsonb(v_linha));
end $function$
