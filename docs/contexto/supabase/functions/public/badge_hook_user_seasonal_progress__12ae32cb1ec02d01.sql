CREATE OR REPLACE FUNCTION public.badge_hook_user_seasonal_progress()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
$function$
