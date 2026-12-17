-- Badge de trilha e de desafio sazonal.
--
-- `learning_trails.badge_name/badge_icon` e
-- `seasonal_challenges.badge_name/badge_icon` existem desde sempre e sao
-- exibidos na UI, mas nada concedia a conquista: o colaborador concluia a
-- trilha, a tela mostrava o badge e o perfil continuava sem ele.
--
-- Segue o padrao dos outros hooks de `trail_enrollments`
-- (`card_pack_hook_`, `war_hook_`, `boss_hook_`): a concessao acontece no
-- servidor no instante em que `completed_at` passa de nulo para preenchido,
-- com chave derivada do id - assim trilha/desafio criado depois pela UI
-- tambem funciona, sem seed.

create or replace function public._grant_badge_internal(
  p_user uuid,
  p_key text,
  p_name text,
  p_icon text,
  p_description text,
  p_category text,
  p_origem text,
  p_origem_id text
)
returns boolean
language plpgsql
security definer
set search_path to 'public'
as $function$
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
$function$;

revoke all on function public._grant_badge_internal(uuid, text, text, text, text, text, text, text) from public;

create or replace function public.badge_hook_trail_enrollments()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_trail public.learning_trails;
begin
  if new.completed_at is null then return new; end if;
  if tg_op = 'UPDATE' and old.completed_at is not null then return new; end if;

  select * into v_trail from public.learning_trails lt where lt.id = new.trail_id;

  perform public._grant_badge_internal(
    new.user_id,
    'trail_badge:' || new.trail_id::text,
    v_trail.badge_name,
    v_trail.badge_icon,
    format('Badge da trilha "%s".', coalesce(v_trail.title, 'treinamento')),
    'learning',
    'trail',
    new.trail_id::text
  );

  return new;
end;
$function$;

create or replace function public.badge_hook_user_seasonal_progress()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_desafio public.seasonal_challenges;
begin
  if new.completed_at is null then return new; end if;
  if tg_op = 'UPDATE' and old.completed_at is not null then return new; end if;

  select * into v_desafio from public.seasonal_challenges sc where sc.id = new.challenge_id;

  perform public._grant_badge_internal(
    new.user_id,
    'challenge_badge:' || new.challenge_id::text,
    v_desafio.badge_name,
    v_desafio.badge_icon,
    format('Badge do desafio "%s".', coalesce(v_desafio.title, 'temporada')),
    'missions',
    'seasonal_challenge',
    new.challenge_id::text
  );

  return new;
end;
$function$;

drop trigger if exists badge_hook_trail_enrollments on public.trail_enrollments;
create trigger badge_hook_trail_enrollments
  after insert or update of completed_at on public.trail_enrollments
  for each row execute function public.badge_hook_trail_enrollments();

drop trigger if exists badge_hook_user_seasonal_progress on public.user_seasonal_progress;
create trigger badge_hook_user_seasonal_progress
  after insert or update of completed_at on public.user_seasonal_progress
  for each row execute function public.badge_hook_user_seasonal_progress();
