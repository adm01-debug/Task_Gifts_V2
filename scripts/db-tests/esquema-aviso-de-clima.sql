-- Esquema minimo do lembrete de clima, com o gatilho de push como em producao.
DO $$ BEGIN CREATE ROLE anon; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE ROLE authenticated; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE ROLE service_role; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
CREATE TABLE public.profiles (id uuid PRIMARY KEY, status text);
CREATE TABLE public.climate_surveys (
  id uuid PRIMARY KEY, title text NOT NULL, starts_at timestamptz, ends_at timestamptz,
  is_anonymous boolean DEFAULT true, reminder_frequency text, status text, send_reminders boolean DEFAULT true);
CREATE TABLE public.climate_survey_responses (survey_id uuid NOT NULL, user_id uuid NOT NULL);
CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, type text NOT NULL,
  title text NOT NULL, message text, data jsonb, created_at timestamptz NOT NULL DEFAULT now());
CREATE UNIQUE INDEX notifications_user_type_data_unique ON public.notifications (user_id, type, ((data)::text));
CREATE FUNCTION public.user_wants_in_app_notification(_user_id uuid, _type text) RETURNS boolean
  LANGUAGE sql AS $f$ SELECT true $f$;
-- Destino que o push receberia: mesma expressao de notifications_enfileira_push().
CREATE TABLE public.push_de_teste (user_id uuid, url text);
CREATE FUNCTION public.push_de_teste_grava() RETURNS trigger LANGUAGE plpgsql AS $f$
BEGIN
  INSERT INTO public.push_de_teste VALUES (NEW.user_id, coalesce(NEW.data ->> 'url', '/'));
  RETURN NEW;
END $f$;
CREATE TRIGGER t AFTER INSERT ON public.notifications FOR EACH ROW EXECUTE FUNCTION public.push_de_teste_grava();
