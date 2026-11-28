CREATE OR REPLACE FUNCTION public.onboarding_step_rewards()
 RETURNS TABLE(step_id text, xp_reward integer, coin_reward integer)
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
  SELECT * FROM (VALUES
    ('welcome',          10,  5),
    ('profile',          25, 10),
    ('explore_dashboard',15,  5),
    ('first_checkin',    30, 15),
    ('send_kudos',       20, 10),
    ('start_trail',      25, 15),
    ('visit_shop',       15,  5),
    ('set_goal',         25, 15),
    ('join_league',      30, 20),
    ('answer_survey',    20, 10),
    ('check_mood',       15, 10)
  ) AS t(step_id, xp_reward, coin_reward);
$function$
