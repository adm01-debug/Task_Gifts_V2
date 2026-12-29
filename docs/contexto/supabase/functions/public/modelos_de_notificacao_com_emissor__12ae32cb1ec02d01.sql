CREATE OR REPLACE FUNCTION public.modelos_de_notificacao_com_emissor()
 RETURNS TABLE(key text, motivo text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT * FROM (VALUES
    ('welcome',                  'cadastro novo (handle_new_user)'),
    ('survey_reminder',          'pesquisa de clima a <=7 dias do fim (send_climate_survey_reminders)'),
    ('achievement_unlocked',     'conquista desbloqueada (front)'),
    ('level_up',                 'subiu de nivel (front)'),
    ('checkin_reminder',         'lembrete de ponto (front)'),
    ('feedback_request',         'pedido de feedback 360 (front)'),
    ('pdi_action_due',           'acao do PDI vencendo (front)')
  ) AS v(key, motivo);
$function$
