-- Esquema minimo de opinioes, pesquisa continua e eNPS: policies como em producao.
DO $$ BEGIN CREATE ROLE anon; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE ROLE authenticated; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE ROLE service_role; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
CREATE SCHEMA IF NOT EXISTS auth;
CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
  $f$ SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid $f$;
GRANT USAGE ON SCHEMA auth, public TO authenticated, anon;
CREATE TYPE public.app_role AS ENUM ('admin', 'manager', 'employee');
CREATE TABLE public.user_roles (user_id uuid, role public.app_role);
CREATE FUNCTION public.has_role(_user_id uuid, _role public.app_role) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS
  $f$ SELECT EXISTS (SELECT 1 FROM user_roles WHERE user_id = _user_id AND role = _role) $f$;

CREATE TABLE public.engagement_answers (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL,
  is_anonymous boolean NOT NULL DEFAULT true, normalized_score numeric);
CREATE TABLE public.opinions (id uuid PRIMARY KEY, sender_id uuid NOT NULL, recipient_type text NOT NULL,
  recipient_id uuid, content text, is_anonymous boolean NOT NULL DEFAULT true, status text DEFAULT 'new');
CREATE TABLE public.opinion_responses (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), opinion_id uuid NOT NULL,
  responder_id uuid NOT NULL, content text, is_internal boolean NOT NULL DEFAULT false);
CREATE TABLE public.opinion_tags (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), opinion_id uuid NOT NULL, tag text);
CREATE TABLE public.enps_surveys (id uuid PRIMARY KEY, title text, is_anonymous boolean NOT NULL DEFAULT true,
  status text NOT NULL DEFAULT 'active');
CREATE TABLE public.enps_responses (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), survey_id uuid NOT NULL,
  user_id uuid NOT NULL, score integer NOT NULL, category text, follow_up_answer text,
  created_at timestamptz NOT NULL DEFAULT now());
CREATE FUNCTION public.can_handle_opinion(_opinion_id uuid, _user_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $f$
  SELECT EXISTS (SELECT 1 FROM public.opinions o WHERE o.id = _opinion_id AND (o.recipient_id = _user_id
    OR (o.recipient_type = 'hr' AND public.has_role(_user_id, 'admin'))
    OR (o.recipient_type = 'manager' AND public.has_role(_user_id, 'manager'))
    OR public.has_role(_user_id, 'admin'))) $f$;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
ALTER TABLE public.engagement_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.opinions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.opinion_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.opinion_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.enps_surveys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.enps_responses ENABLE ROW LEVEL SECURITY;
CREATE POLICY engagement_answers_user_insert ON public.engagement_answers FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());
CREATE POLICY engagement_answers_user_select_own ON public.engagement_answers FOR SELECT TO authenticated
  USING (user_id = auth.uid() AND NOT is_anonymous);
CREATE POLICY "Recipients can update opinions" ON public.opinions FOR UPDATE
  USING (public.can_handle_opinion(id, auth.uid()));
CREATE POLICY "Users can create opinions" ON public.opinions FOR INSERT WITH CHECK (auth.uid() = sender_id);
CREATE POLICY "Admins can manage surveys" ON public.enps_surveys FOR ALL USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Everyone can view active surveys" ON public.enps_surveys FOR SELECT USING (status = 'active');
CREATE POLICY "Users can submit their responses" ON public.enps_responses FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can view their own responses" ON public.enps_responses FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY engagement_answers_admin_all ON public.engagement_answers FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY engagement_answers_manager_select ON public.engagement_answers FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'manager'));
CREATE POLICY "View opinions" ON public.opinions FOR SELECT
  USING (sender_id = auth.uid() OR recipient_id = auth.uid()
         OR (recipient_type = 'hr' AND public.has_role(auth.uid(), 'admin'))
         OR (recipient_type = 'manager' AND public.has_role(auth.uid(), 'manager'))
         OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "View opinion responses" ON public.opinion_responses FOR SELECT
  USING (EXISTS (SELECT 1 FROM public.opinions o WHERE o.id = opinion_responses.opinion_id
         AND (o.sender_id = auth.uid() OR o.recipient_id = auth.uid() OR public.has_role(auth.uid(), 'admin'))));
CREATE POLICY "Responders can create responses" ON public.opinion_responses FOR INSERT
  WITH CHECK (auth.uid() = responder_id AND EXISTS (SELECT 1 FROM public.opinions o
         WHERE o.id = opinion_responses.opinion_id AND (o.recipient_id = auth.uid()
           OR (o.recipient_type = 'hr' AND public.has_role(auth.uid(), 'admin'))
           OR (o.recipient_type = 'manager' AND public.has_role(auth.uid(), 'manager')))));
CREATE POLICY "Manage opinion tags" ON public.opinion_tags FOR ALL
  USING (EXISTS (SELECT 1 FROM public.opinions o WHERE o.id = opinion_tags.opinion_id
         AND (o.recipient_id = auth.uid() OR public.has_role(auth.uid(), 'admin'))));
CREATE POLICY "Admins can view all responses" ON public.enps_responses FOR SELECT
  USING (public.has_role(auth.uid(), 'admin'));
