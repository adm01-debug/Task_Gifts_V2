CREATE OR REPLACE FUNCTION public.advance_challenge(p_type text, p_increment integer DEFAULT 1)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_user uuid := auth.uid();
  v_linha public.user_challenges;
  v_xp integer := 0;
  v_coins integer := 0;
  v_antigo integer := 0;
begin
  if v_user is null then
    return jsonb_build_object('success', false, 'reason', 'not_authenticated');
  end if;
  if p_increment is null or p_increment <= 0 then
    return jsonb_build_object('success', false, 'reason', 'invalid_increment');
  end if;

  -- Um desafio por tipo, o primeiro ainda nao concluido: mesmo contrato do
  -- antigo updateChallengeProgress do front (que pegava o primeiro ativo com
  -- current < target). Sem esse limite, um incremento fecharia varios desafios
  -- do mesmo tipo de uma vez e pagaria premios que o usuario nao conquistou.
  select * into v_linha
    from public.user_challenges uc
   where uc.user_id = v_user
     and uc.type = p_type
     and uc.is_active
     and uc.expires_at > now()
     and coalesce(uc.current, 0) < uc.target
   order by uc.created_at, uc.id
   limit 1;

  if v_linha.id is null then
    return jsonb_build_object('success', true, 'challenge', null, 'completed', false, 'credits', '[]'::jsonb);
  end if;

  v_antigo := coalesce(v_linha.current, 0);

  update public.user_challenges
     set current = least(target, coalesce(current, 0) + p_increment),
         completed_at = case
           when coalesce(current, 0) + p_increment >= target and completed_at is null then now()
           else completed_at
         end,
         is_active = case
           when coalesce(current, 0) + p_increment >= target then false
           else is_active
         end
   where id = v_linha.id
  returning * into v_linha;

  -- Premio do desafio so sai quando a meta foi atingida; `add_xp`/`add_coins`
  -- conferem o fato (`user_challenges.completed_at`) e travam repeticao.
  if v_linha.completed_at is not null and v_antigo < v_linha.target then
    select amount into v_xp from public.add_xp(v_user, 'challenge', v_linha.id::text, 0);
    select coins into v_coins from public.add_coins(v_user, 'challenge', v_linha.id::text);
  end if;

  return jsonb_build_object(
    'success', true,
    'challenge', to_jsonb(v_linha),
    'completed', v_linha.completed_at is not null,
    'credits', case
      when coalesce(v_xp, 0) > 0 or coalesce(v_coins, 0) > 0
        then jsonb_build_array(jsonb_build_object(
          'challenge_id', v_linha.id,
          'xp', coalesce(v_xp, 0),
          'coins', coalesce(v_coins, 0)
        ))
      else '[]'::jsonb
    end
  );
end $function$
