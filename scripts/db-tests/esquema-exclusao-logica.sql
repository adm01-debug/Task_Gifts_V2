-- Esquema mínimo para exclusao-logica.sql.
DO $$ BEGIN CREATE ROLE anon; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE ROLE authenticated; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE ROLE service_role BYPASSRLS; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
CREATE SCHEMA IF NOT EXISTS auth;
GRANT USAGE ON SCHEMA auth, public TO anon, authenticated, service_role;
CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$SELECT nullif(current_setting('t.uid', true), '')::uuid$$;
CREATE OR REPLACE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$SELECT nullif(current_setting('t.role', true), '')$$;
CREATE TYPE public.app_role AS ENUM ('admin', 'manager', 'employee');
CREATE TABLE public.profiles (id uuid PRIMARY KEY, display_name text);
CREATE TABLE public.user_roles (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid, role public.app_role);
CREATE FUNCTION public.has_role(_user_id uuid, _role public.app_role) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER AS
  $$SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)$$;
CREATE TABLE public.sales_campaigns (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text UNIQUE,
  tamanho int GENERATED ALWAYS AS (length(name)) STORED);
CREATE TABLE public.campaign_teams (id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid REFERENCES public.sales_campaigns ON DELETE CASCADE, name text);
CREATE TABLE public.quiz_options (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), question_id int);
CREATE TABLE public.opinions (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), title text, user_id uuid);
CREATE TABLE public.external_api_keys (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text, key_hash text);
CREATE TABLE public.webhook_idempotency (id int);
CREATE TABLE public.query_telemetry (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid, created_at timestamptz);
CREATE TABLE public.webauthn_challenges (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid,
  challenge text, created_at timestamptz, expires_at timestamptz);
GRANT ALL ON ALL TABLES IN SCHEMA public TO authenticated, service_role;
