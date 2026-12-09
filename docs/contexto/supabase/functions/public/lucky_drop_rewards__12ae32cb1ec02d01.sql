CREATE OR REPLACE FUNCTION public.lucky_drop_rewards()
 RETURNS TABLE(reward_type text, amount integer, rarity text, weight integer)
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
  SELECT * FROM (VALUES
    ('xp',       50, 'common',    50),
    ('coins',    25, 'common',    50),
    ('xp',      100, 'rare',      30),
    ('coins',    75, 'rare',      30),
    ('xp',      250, 'epic',      15),
    ('coins',   150, 'epic',      15),
    ('coins',   200, 'legendary',  5)
  ) AS t(reward_type, amount, rarity, weight);
$function$
