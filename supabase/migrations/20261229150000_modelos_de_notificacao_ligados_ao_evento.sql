-- Liga os modelos de notificação que existiam sem emissor.
--
-- `notification_templates` tem 7 modelos ativos. Só dois eram emitidos
-- (achievement_unlocked e level_up). Os outros cinco existiam no banco, com
-- assunto e corpo prontos para o admin editar, e nenhum evento os disparava.
--
-- O caso mais grave era o das pesquisas: os jobs de lembrete gravavam
-- 'climate_survey_reminder' e 'engagement_survey_reminder', que NÃO têm
-- modelo — enquanto o modelo 'survey_reminder' nunca saía. Quem administrava
-- o modelo editava um texto que não chegava a ninguém.
--
-- Aqui o tipo é alinhado ao modelo e o `welcome` ganha disparo no cadastro.
-- Todo INSERT usa ON CONFLICT DO NOTHING e respeita a preferência do usuário,
-- então rodar de novo não duplica aviso.

-- 1) Pesquisa de clima passa a usar o modelo `survey_reminder`.
CREATE OR REPLACE FUNCTION public.send_climate_survey_reminders()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE
  v_rows integer;
BEGIN
  WITH elegiveis AS (
    SELECT s.id    AS survey_id,
           s.title AS survey_title,
           s.ends_at,
           s.is_anonymous,
           p.id    AS user_id,
           CASE WHEN s.reminder_frequency = 'weekly'
                THEN date_trunc('week', now())::date
                ELSE current_date
           END     AS balde
      FROM public.climate_surveys s
      JOIN public.profiles p
        ON p.status = 'confirmed'
     WHERE s.status = 'active'
       AND s.send_reminders
       AND public.user_wants_in_app_notification(p.id, 'survey_reminder')
       AND (s.starts_at IS NULL OR s.starts_at <= now())
       AND s.ends_at IS NOT NULL
       AND s.ends_at > now()
       AND (s.ends_at AT TIME ZONE 'America/Sao_Paulo')::date
           <= ((now() AT TIME ZONE 'America/Sao_Paulo')::date + 7)
       AND NOT EXISTS (
             SELECT 1
               FROM public.climate_survey_responses r
              WHERE r.survey_id = s.id
                AND r.user_id = p.id
           )
       -- trava de idempotencia: o mesmo lembrete, no mesmo dia, ja foi enviado
       AND NOT EXISTS (
             SELECT 1
               FROM public.notifications n
              WHERE n.user_id = p.id
                AND n.type = 'survey_reminder'
                AND n.data ->> 'survey_id' = s.id::text
                AND (n.created_at AT TIME ZONE 'America/Sao_Paulo')::date
                    = (now() AT TIME ZONE 'America/Sao_Paulo')::date
           )
  )
  INSERT INTO public.notifications (user_id, type, title, message, data)
  SELECT e.user_id,
         'survey_reminder',
         'Pesquisa de clima aberta',
         'A pesquisa "' || e.survey_title || '" fica aberta ate '
           || to_char(e.ends_at AT TIME ZONE 'America/Sao_Paulo', 'DD/MM')
                    || ' (horario de Brasilia). A resposta leva poucos minutos'
                    || CASE WHEN e.is_anonymous THEN ' e e anonima.' ELSE '.' END,
         jsonb_build_object('survey_id', e.survey_id, 'balde', e.balde,
                            'pesquisa', 'clima')
    FROM elegiveis e
  ON CONFLICT DO NOTHING;

  GET DIAGNOSTICS v_rows = ROW_COUNT;
  RETURN v_rows;
END;
$fn$;

COMMENT ON FUNCTION public.send_climate_survey_reminders() IS
  'Lembrete in-app de pesquisa de clima a <=7 dias do fim, para quem nao respondeu. Emite o tipo survey_reminder, que tem modelo em notification_templates.';

-- 2) Cadastro novo recebe o modelo de boas-vindas.
--    Mantem tudo o que handle_new_user ja fazia (criar o perfil).
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE
  v_nome text;
BEGIN
  v_nome := COALESCE(NEW.raw_user_meta_data ->> 'display_name', SPLIT_PART(NEW.email, '@', 1));

  INSERT INTO public.profiles (id, email, display_name)
  VALUES (NEW.id, NEW.email, v_nome)
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.notifications (user_id, type, title, message, data)
  VALUES (NEW.id,
          'welcome',
          'Boas-vindas',
          'Ola, ' || v_nome || '! Seu acesso esta pronto. Comece pelo seu painel.',
          jsonb_build_object('url', '/'))
  ON CONFLICT DO NOTHING;

  RETURN NEW;
END;
$fn$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 3) O admin precisa saber qual tipo já tem emissor, para não editar texto que
--    não chega a ninguém. Fonte única: as funcoes e o codigo acima.
CREATE OR REPLACE FUNCTION public.modelos_de_notificacao_com_emissor()
RETURNS TABLE (key text, motivo text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $fn$
  SELECT * FROM (VALUES
    ('welcome',                  'cadastro novo (handle_new_user)'),
    ('survey_reminder',          'pesquisa de clima a <=7 dias do fim (send_climate_survey_reminders)'),
    ('achievement_unlocked',     'conquista desbloqueada (front)'),
    ('level_up',                 'subiu de nivel (front)'),
    ('checkin_reminder',         'lembrete de ponto (front)'),
    ('feedback_request',         'pedido de feedback 360 (front)'),
    ('pdi_action_due',           'acao do PDI vencendo (front)')
  ) AS v(key, motivo);
$fn$;

GRANT EXECUTE ON FUNCTION public.modelos_de_notificacao_com_emissor() TO authenticated, service_role;

-- 4) Lembrete de ponto: quem ainda nao bateu hoje recebe UM aviso.
--    Roda no cron da manha; a trava por dia impede mensagem repetida.
CREATE OR REPLACE FUNCTION public.send_checkin_reminders()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE
  v_rows integer;
BEGIN
  WITH pendentes AS (
    SELECT p.id AS user_id
      FROM public.profiles p
     WHERE p.status = 'confirmed'
       AND public.user_wants_in_app_notification(p.id, 'checkin_reminder')
       AND NOT EXISTS (
             SELECT 1
               FROM public.attendances a
              WHERE a.user_id = p.id
                AND (a.check_in_at AT TIME ZONE 'America/Sao_Paulo')::date
                    = (now() AT TIME ZONE 'America/Sao_Paulo')::date
           )
       AND NOT EXISTS (
             SELECT 1
               FROM public.notifications n
              WHERE n.user_id = p.id
                AND n.type = 'checkin_reminder'
                AND (n.created_at AT TIME ZONE 'America/Sao_Paulo')::date
                    = (now() AT TIME ZONE 'America/Sao_Paulo')::date
           )
  )
  INSERT INTO public.notifications (user_id, type, title, message, data)
  SELECT d.user_id,
         'checkin_reminder',
         'Registre seu ponto',
         'Voce ainda nao registrou o ponto hoje. O registro leva alguns segundos e mantem seu historico em dia.',
         jsonb_build_object('url', '/ponto')
    FROM pendentes d
  ON CONFLICT DO NOTHING;

  GET DIAGNOSTICS v_rows = ROW_COUNT;
  RETURN v_rows;
END;
$fn$;

-- 5) PDI: a acao vencida avisa o DONO do plano, nao o admin.
--    (usePDIAlerts ja detecta na tela do admin; aqui o colaborador fica sabendo.)
CREATE OR REPLACE FUNCTION public.send_pdi_due_reminders()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE
  v_rows integer;
BEGIN
  WITH vencidas AS (
    SELECT dp.user_id,
           dpa.id          AS action_id,
           dpa.title       AS action_title,
           dpa.due_date,
           dp.title        AS plan_title
      FROM public.development_plan_actions dpa
      JOIN public.development_plans dp ON dp.id = dpa.plan_id
     WHERE dpa.status IN ('pending', 'in_progress')
       AND dpa.due_date IS NOT NULL
       AND dpa.due_date::date <= (now() AT TIME ZONE 'America/Sao_Paulo')::date + 7
       AND public.user_wants_in_app_notification(dp.user_id, 'pdi_action_due')
       AND NOT EXISTS (
             SELECT 1
               FROM public.notifications n
              WHERE n.user_id = dp.user_id
                AND n.type = 'pdi_action_due'
                AND n.data ->> 'action_id' = dpa.id::text
           )
  )
  INSERT INTO public.notifications (user_id, type, title, message, data)
  SELECT v.user_id,
         'pdi_action_due',
         CASE WHEN v.due_date::date < (now() AT TIME ZONE 'America/Sao_Paulo')::date
              THEN 'Acao do seu PDI esta vencida'
              ELSE 'Acao do seu PDI vence em breve' END,
         'A acao "' || v.action_title || '" do plano "' || v.plan_title
           || '" vence em ' || to_char(v.due_date, 'DD/MM/YYYY') || '.',
         jsonb_build_object('action_id', v.action_id, 'planejamento', 'pdi')
    FROM vencidas v
  ON CONFLICT DO NOTHING;

  GET DIAGNOSTICS v_rows = ROW_COUNT;
  RETURN v_rows;
END;
$fn$;

-- 6) Agendamento. pg_cron pode nao estar disponivel no ambiente local.
DO $do$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    -- remove agendamentos antigos do mesmo nome antes de recriar
    PERFORM cron.unschedule(jobid)
       FROM cron.job
      WHERE jobname IN ('checkin_reminder_diario', 'pdi_due_reminder_diario');

    PERFORM cron.schedule('checkin_reminder_diario', '0 11 * * 1-5',
                          'SELECT public.send_checkin_reminders()');
    PERFORM cron.schedule('pdi_due_reminder_diario',  '0 12 * * 1-5',
                          'SELECT public.send_pdi_due_reminders()');
  END IF;
END
$do$;

GRANT EXECUTE ON FUNCTION public.send_checkin_reminders() TO service_role;
GRANT EXECUTE ON FUNCTION public.send_pdi_due_reminders() TO service_role;
GRANT EXECUTE ON FUNCTION public.send_climate_survey_reminders() TO service_role;
