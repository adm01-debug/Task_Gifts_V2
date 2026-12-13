CREATE OR REPLACE FUNCTION public.badge_hook_trail_enrollments()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
$function$
