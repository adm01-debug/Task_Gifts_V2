CREATE OR REPLACE FUNCTION public.refresh_weekly_challenges()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_user uuid := auth.uid();
  v_inicio timestamp with time zone;
  v_fim timestamp with time zone;
  v_dif text;
  v_tpl public.challenge_templates;
  v_criados integer := 0;
begin
  if v_user is null then
    return jsonb_build_object('success', false, 'reason', 'not_authenticated');
  end if;

  v_inicio := date_trunc('week', (now() at time zone 'America/Sao_Paulo')) at time zone 'America/Sao_Paulo';
  v_fim := v_inicio + interval '7 days';

  update public.user_challenges
     set is_active = false
   where user_id = v_user
     and is_active
     and expires_at <= now();

  if exists (
    select 1 from public.user_challenges uc
     where uc.user_id = v_user and uc.is_active and uc.expires_at > now()
  ) then
    return jsonb_build_object('success', true, 'created', 0, 'reason', 'already_active');
  end if;

  if exists (
    select 1 from public.user_challenges uc
     where uc.user_id = v_user and uc.created_at >= v_inicio
  ) then
    return jsonb_build_object('success', true, 'created', 0, 'reason', 'already_drawn_this_week');
  end if;

  foreach v_dif in array array['easy', 'medium', 'hard'] loop
    select * into v_tpl
      from public.challenge_templates ct
     where ct.difficulty = v_dif
     order by random()
     limit 1;

    if v_tpl.id is null then
      continue;
    end if;

    insert into public.user_challenges (
      user_id, type, title, description, icon, target, current,
      xp_reward, coin_reward, difficulty, is_active, expires_at
    ) values (
      v_user, v_tpl.type, v_tpl.title, v_tpl.description, v_tpl.icon,
      v_tpl.target, 0, v_tpl.xp_reward, v_tpl.coin_reward,
      v_tpl.difficulty, true, v_fim
    );
    v_criados := v_criados + 1;
  end loop;

  return jsonb_build_object(
    'success', true,
    'created', v_criados,
    'expires_at', v_fim,
    'challenges', coalesce((
      select jsonb_agg(to_jsonb(uc) order by uc.created_at, uc.id)
        from public.user_challenges uc
       where uc.user_id = v_user and uc.is_active and uc.expires_at > now()
    ), '[]'::jsonb)
  );
end $function$
