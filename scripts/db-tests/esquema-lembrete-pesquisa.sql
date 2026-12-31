-- Esquema minimo do lembrete da pesquisa rapida (colunas e indice como em producao).
DO $$ BEGIN
  CREATE ROLE anon; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE ROLE authenticated; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE ROLE service_role; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE public.profiles (id uuid PRIMARY KEY, status text);
CREATE TABLE public.team_members (user_id uuid NOT NULL, department_id uuid NOT NULL);
CREATE TABLE public.pulse_surveys (
  id uuid PRIMARY KEY, title text NOT NULL, is_anonymous boolean NOT NULL DEFAULT true,
  department_id uuid, starts_at timestamptz NOT NULL DEFAULT now(), ends_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','active','closed')));
CREATE TABLE public.pulse_responses (survey_id uuid NOT NULL, user_id uuid NOT NULL);
CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, type text NOT NULL,
  title text NOT NULL, message text, data jsonb, created_at timestamptz NOT NULL DEFAULT now());
CREATE UNIQUE INDEX notifications_user_type_data_unique
  ON public.notifications (user_id, type, ((data)::text));
CREATE TABLE public.notification_preferences (
  user_id uuid, in_app_enabled boolean DEFAULT true, type_preferences jsonb DEFAULT '{}'::jsonb);

CREATE FUNCTION public.user_wants_in_app_notification(_user_id uuid, _type text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $f$
  SELECT COALESCE(
    (SELECT COALESCE(np.in_app_enabled, true)
          AND COALESCE((np.type_preferences -> _type ->> 'in_app')::boolean, true)
       FROM public.notification_preferences np WHERE np.user_id = _user_id LIMIT 1), true);
$f$;

-- pg_cron nao existe no Postgres descartavel: so o upsert pelo nome importa aqui.
CREATE SCHEMA cron;
CREATE TABLE cron.job (jobid serial PRIMARY KEY, jobname text UNIQUE, schedule text, command text);
CREATE FUNCTION cron.schedule(n text, s text, c text) RETURNS bigint LANGUAGE sql AS $f$
  INSERT INTO cron.job (jobname, schedule, command) VALUES (n, s, c)
  ON CONFLICT (jobname) DO UPDATE SET schedule = excluded.schedule, command = excluded.command
  RETURNING jobid::bigint;
$f$;
CREATE FUNCTION cron.unschedule(i integer) RETURNS boolean LANGUAGE sql AS $f$
  DELETE FROM cron.job WHERE jobid = i RETURNING true;
$f$;
