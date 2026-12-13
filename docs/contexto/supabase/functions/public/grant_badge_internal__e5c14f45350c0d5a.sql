CREATE OR REPLACE FUNCTION public._grant_badge_internal(p_user uuid, p_key text, p_name text, p_icon text, p_description text, p_category text, p_origem text, p_origem_id text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_ach  public.achievements;
  v_ua   uuid;
  v_nova boolean := false;
begin
  if p_user is null or coalesce(btrim(p_name), '') = '' or coalesce(btrim(p_key), '') = '' then
    return false;
  end if;

  insert into public.achievements (key, name, description, icon, category, xp_reward, coin_reward, rarity)
  values (
    p_key,
    btrim(p_name),
    coalesce(nullif(btrim(p_description), ''), 'Badge conquistado.'),
    nullif(btrim(p_icon), ''),
    coalesce(nullif(btrim(p_category), ''), 'learning'),
    0, 0, 'rare'
  )
  on conflict (key) do update set name = excluded.name
  returning * into v_ach;

  insert into public.user_achievements (user_id, achievement_id)
  values (p_user, v_ach.id)
  on conflict (user_id, achievement_id) do nothing
  returning id into v_ua;

  if v_ua is not null then
    v_nova := true;
    insert into public.notifications (user_id, title, message, type, data)
    values (
      p_user,
      'Badge desbloqueado',
      format('Voce conquistou o badge "%s".', v_ach.name),
      'badge_unlocked',
      jsonb_build_object(
        'achievementKey', v_ach.key,
        'achievementName', v_ach.name,
        'origin', p_origem,
        'originId', p_origem_id
      )
    );
  end if;

  return v_nova;
end;
$function$
