CREATE OR REPLACE FUNCTION public.tipo_ja_enfileira_push(_type text)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
AS $function$
  SELECT _type = ANY (ARRAY[
    'achievement',          -- desbloqueio de conquista (trigger de gamificação)
    'achievement_unlocked', -- alias usado por rotinas antigas
    'level_up',             -- subida de nível (trigger de gamificação)
    'auction',              -- settle_auction
    'engagement_survey_reminder',  -- send_engagement_reminders
    'climate_survey_reminder',     -- send_climate_survey_reminders
    'campaign_team_award'          -- premiação de meta coletiva
  ]);
$function$
