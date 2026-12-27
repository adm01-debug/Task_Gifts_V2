-- Esquema mínimo para 20261301100000_certificado_pelo_servidor.sql.
-- Funções REAIS do catálogo vivo (branch `contexto`): has_role,
-- generate_certificate_code, set_certificate_identity, verify_certificate,
-- trail_enrollment_progresso_real, complete_trail_module e sync_trail_progress.
-- add_xp/add_coins são stubs: o certificado não depende do crédito.
create schema if not exists auth;
create or replace function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;

-- Como em produção: pgcrypto fica em `extensions`, fora de `public`.
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
end $$;
grant usage on schema public, auth, extensions to authenticated, anon;

create type public.app_role as enum ('admin', 'manager', 'employee');
create table public.user_roles (user_id uuid not null, role public.app_role not null);
create table public.profiles (id uuid primary key, display_name text);
create table public.learning_trails (id uuid primary key default gen_random_uuid(), title text not null default 'trilha');
create table public.trail_modules (
  id uuid primary key default gen_random_uuid(),
  trail_id uuid not null references public.learning_trails(id),
  xp_reward integer default 25);
create table public.trail_enrollments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  trail_id uuid not null references public.learning_trails(id),
  started_at timestamptz default now(),
  completed_at timestamptz,
  progress_percent integer default 0,
  unique (user_id, trail_id));
create table public.module_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  module_id uuid not null references public.trail_modules(id),
  started_at timestamptz default now(),
  completed_at timestamptz,
  score integer,
  attempts integer default 0,
  unique (user_id, module_id));
create table public.certifications (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null default 'general',
  validity_months integer,
  trail_id uuid references public.learning_trails(id));
create table public.user_certifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  certification_id uuid not null references public.certifications(id) on delete cascade,
  issued_at timestamptz not null default now(),
  expires_at timestamptz,
  renewed_at timestamptz,
  renewal_count integer not null default 0,
  status text not null default 'active',
  issued_by uuid,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  certificate_code text not null,
  verification_hash text,
  unique (user_id, certification_id),
  unique (certificate_code));
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  type text not null default 'info',
  title text not null,
  message text,
  data jsonb default '{}'::jsonb,
  read boolean not null default false,
  created_at timestamptz not null default now());
create unique index notifications_user_type_data_unique on public.notifications (user_id, type, ((data)::text));

create function public.add_xp(p_user_id uuid, p_kind text, p_source_id text, p_bonus integer default 0)
returns table(id uuid, xp integer, level integer, amount integer, already boolean)
language sql as $$ select p_user_id, 0, 1, 0, false $$;
create function public.add_coins(p_user_id uuid, p_kind text, p_source_id text)
returns table(id uuid, coins integer) language sql as $$ select p_user_id, 0 $$;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  )
$function$
;

CREATE OR REPLACE FUNCTION public.generate_certificate_code()
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  alphabet CONSTANT TEXT := '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  candidate TEXT;
  i INT;
  attempts INT := 0;
BEGIN
  LOOP
    candidate := '';
    FOR i IN 1..12 LOOP
      candidate := candidate || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    END LOOP;
    candidate := substr(candidate, 1, 4) || '-' || substr(candidate, 5, 4) || '-' || substr(candidate, 9, 4);

    EXIT WHEN NOT EXISTS (
      SELECT 1 FROM public.user_certifications WHERE certificate_code = candidate
    );

    attempts := attempts + 1;
    IF attempts > 20 THEN
      RAISE EXCEPTION 'Não foi possível gerar um código de certificado único';
    END IF;
  END LOOP;

  RETURN candidate;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.set_certificate_identity()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.certificate_code IS NULL THEN
    NEW.certificate_code := public.generate_certificate_code();
  END IF;
  NEW.verification_hash := encode(
    digest(
      NEW.certificate_code || '|' || NEW.user_id::text || '|' ||
      NEW.certification_id::text || '|' || COALESCE(NEW.issued_at, now())::text,
      'sha256'
    ),
    'hex'
  );
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.verify_certificate(_code text)
 RETURNS TABLE(certificate_code text, holder_name text, certification_name text, certification_category text, issued_at timestamp with time zone, expires_at timestamp with time zone, status text, is_valid boolean, verification_hash text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT
    uc.certificate_code,
    COALESCE(p.display_name, 'Colaborador'),
    c.name,
    c.category,
    uc.issued_at,
    uc.expires_at,
    uc.status,
    (uc.status IN ('active', 'expiring_soon') AND (uc.expires_at IS NULL OR uc.expires_at > now())),
    uc.verification_hash
  FROM public.user_certifications uc
  JOIN public.certifications c ON c.id = uc.certification_id
  LEFT JOIN public.profiles p ON p.id = uc.user_id
  WHERE upper(trim(uc.certificate_code)) = upper(trim(_code))
  LIMIT 1;
$function$
;

CREATE OR REPLACE FUNCTION public.trail_enrollment_progresso_real()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_total   integer;
  v_feitos  integer;
  v_pct     integer;
BEGIN
  SELECT count(*) INTO v_total
    FROM public.trail_modules tm
   WHERE tm.trail_id = NEW.trail_id;

  SELECT count(*) INTO v_feitos
    FROM public.module_progress mp
    JOIN public.trail_modules tm ON tm.id = mp.module_id
   WHERE tm.trail_id = NEW.trail_id
     AND mp.user_id = NEW.user_id
     AND mp.completed_at IS NOT NULL;

  v_pct := CASE WHEN v_total = 0 THEN 0
                ELSE floor(v_feitos * 100.0 / v_total)::integer END;

  NEW.progress_percent := v_pct;

  IF v_pct >= 100 THEN
    -- Conclusão já registrada não muda de data a cada write.
    NEW.completed_at := COALESCE(
      CASE WHEN TG_OP = 'UPDATE' THEN OLD.completed_at ELSE NULL END,
      NEW.completed_at,
      now()
    );
  ELSE
    NEW.completed_at := NULL;
  END IF;

  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.complete_trail_module(p_module_id uuid, p_score integer DEFAULT NULL::integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_user uuid := auth.uid();
  v_trail uuid;
  v_linha public.module_progress;
  v_xp integer := 0;
begin
  if v_user is null then
    return jsonb_build_object('success', false, 'reason', 'not_authenticated');
  end if;

  select tm.trail_id into v_trail from public.trail_modules tm where tm.id = p_module_id;
  if v_trail is null then
    return jsonb_build_object('success', false, 'reason', 'unknown_module');
  end if;
  if not exists (
    select 1 from public.trail_enrollments te
     where te.user_id = v_user and te.trail_id = v_trail
  ) then
    return jsonb_build_object('success', false, 'reason', 'not_enrolled');
  end if;

  select * into v_linha
    from public.module_progress mp
   where mp.user_id = v_user and mp.module_id = p_module_id
   order by mp.started_at
   limit 1;

  if v_linha.id is null then
    insert into public.module_progress (user_id, module_id, attempts)
    values (v_user, p_module_id, 1)
    returning * into v_linha;
  end if;

  -- Nao sincroniza a matricula aqui: quem fecha a trilha e
  -- `sync_trail_progress(100)`, chamada pelo front ao atualizar o progresso.
  -- Sincronizar aqui marcaria `completed_at` cedo e o front pularia auditoria,
  -- missao, conquistas e certificado (que ele so roda quando conclui agora).
  if v_linha.completed_at is not null then
    return jsonb_build_object(
      'success', true,
      'already', true,
      'progress', to_jsonb(v_linha),
      'xp', 0
    );
  end if;

  update public.module_progress
     set completed_at = now(),
         score = greatest(0, least(100, coalesce(p_score, score)))
   where id = v_linha.id
  returning * into v_linha;

  -- O XP do modulo vem de `trail_modules.xp_reward`, nunca do chamador.
  select amount into v_xp from public.add_xp(v_user, 'trail', p_module_id::text, 0);

  return jsonb_build_object(
    'success', true,
    'already', false,
    'progress', to_jsonb(v_linha),
    'xp', coalesce(v_xp, 0)
  );
end $function$
;

CREATE OR REPLACE FUNCTION public.sync_trail_progress(p_trail_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_user uuid := auth.uid();
  v_linha public.trail_enrollments;
  v_antes timestamp with time zone;
  v_xp integer := 0;
  v_coins integer := 0;
begin
  if v_user is null then
    return jsonb_build_object('success', false, 'reason', 'not_authenticated');
  end if;

  select * into v_linha
    from public.trail_enrollments te
   where te.user_id = v_user and te.trail_id = p_trail_id;

  if v_linha.id is null then
    return jsonb_build_object('success', false, 'reason', 'unknown_enrollment');
  end if;

  v_antes := v_linha.completed_at;

  update public.trail_enrollments
     set progress_percent = progress_percent
   where id = v_linha.id
  returning * into v_linha;

  if v_linha.completed_at is not null and (v_antes is null or v_antes <> v_linha.completed_at) then
    select amount into v_xp from public.add_xp(v_user, 'trail_finish', v_linha.id::text, 0);
    select coins into v_coins from public.add_coins(v_user, 'trail_finish', v_linha.id::text);
  end if;

  return jsonb_build_object(
    'success', true,
    'enrollment', to_jsonb(v_linha),
    'just_completed', (v_linha.completed_at is not null and v_antes is null),
    'xp', coalesce(v_xp, 0),
    'coins', coalesce(v_coins, 0)
  );
end $function$
;

alter table public.user_certifications alter column certificate_code set default public.generate_certificate_code();
create trigger trg_user_certifications_identity before insert or update on public.user_certifications
  for each row execute function public.set_certificate_identity();
create trigger trail_enrollments_progresso_real before insert or update on public.trail_enrollments
  for each row execute function public.trail_enrollment_progresso_real();

-- RLS e grants como no catálogo vivo.
alter table public.user_certifications enable row level security;
grant select, insert, update, delete on public.user_certifications to authenticated;
create policy "Authenticated insert certifications" on public.user_certifications for insert to authenticated
  with check ((user_id = auth.uid()) or has_role(auth.uid(), 'admin'::app_role));
create policy "Managers can update certifications" on public.user_certifications for update
  using (has_role(auth.uid(), 'admin'::app_role) or has_role(auth.uid(), 'manager'::app_role));
create policy "Managers can view team certifications" on public.user_certifications for select
  using (has_role(auth.uid(), 'admin'::app_role) or has_role(auth.uid(), 'manager'::app_role));
create policy "Users can view own certifications" on public.user_certifications for select
  using (auth.uid() = user_id);
