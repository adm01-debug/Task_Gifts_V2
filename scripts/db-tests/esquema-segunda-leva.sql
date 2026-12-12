-- Esquema mínimo para provar 20261257000000_segunda_leva_seguranca.
-- Reproduz o estado de produção (lido em 2026-12-12) ANTES da migration, só dos
-- objetos que ela toca:
--   S10: password_reset_requests (ACL arwd para authenticated, policies TO public,
--        UPDATE sem WITH CHECK), request_password_reset(uuid) com anon,
--        request_password_reset_by_email com anon, approve/reject/get_pending na
--        versão de 20261226195000 (regra sem olhar o papel do alvo).
--   S15/S21/S22: wager_questions, quiz_questions, quiz_options, quiz_answers,
--        sequence_steps com as policies e grants de 20261228140000 e as funções
--        de quiz de 20260728185015/185119.
--   S16: log_login_attempt/check_login_lockout SECURITY DEFINER com EXECUTE para
--        anon/authenticated/service_role (lista anon_ok de 20261226120000).
-- pg_default_acl do schema public igual ao de produção: toda função nova criada
-- por postgres ganha EXECUTE para anon/authenticated/service_role (e PUBLIC, o
-- padrão do Postgres). A migration precisa revogar isso explicitamente.
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;

create extension if not exists pgcrypto;

create schema if not exists auth;
create or replace function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
grant usage on schema auth to anon, authenticated, service_role;
grant execute on function auth.uid() to anon, authenticated, service_role;
grant usage on schema public to anon, authenticated, service_role;

alter default privileges for role postgres in schema public
  grant execute on functions to anon, authenticated, service_role;

create table auth.users (
  id uuid primary key,
  email text,
  encrypted_password text,
  updated_at timestamptz default now());

create type public.app_role as enum ('admin', 'manager', 'employee');

create table public.profiles (
  id uuid primary key,
  display_name text,
  email text);

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  role public.app_role not null,
  unique (user_id, role));

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path to 'public' as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
revoke all on function public.has_role(uuid, public.app_role) from public;
grant execute on function public.has_role(uuid, public.app_role) to anon, authenticated, service_role;

create table public.team_members (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  department_id uuid not null,
  is_manager boolean not null default false,
  joined_at timestamptz not null default now());

create or replace function public.is_department_manager(_user_id uuid, _department_id uuid)
returns boolean language sql stable security definer set search_path to 'public' as $$
  select exists (select 1 from public.team_members
                  where user_id = _user_id and department_id = _department_id and is_manager)
$$;

alter table public.user_roles enable row level security;
create policy "Admins can manage all roles" on public.user_roles for all to public
  using (has_role(auth.uid(), 'admin'::app_role));
create policy "Users can view their own roles" on public.user_roles for select to public
  using (auth.uid() = user_id);
alter table public.team_members enable row level security;
create policy "Admins can manage team members" on public.team_members for all to public
  using (has_role(auth.uid(), 'admin'::app_role));
create policy "Managers can view their team members" on public.team_members for select to public
  using ((auth.uid() = user_id) or is_department_manager(auth.uid(), department_id)
         or has_role(auth.uid(), 'admin'::app_role));

-- ---------------------------------------------------------------- S10
create or replace function public.update_updated_at_column()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

create table public.password_reset_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  requested_at timestamptz not null default now(),
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected', 'expired', 'completed')),
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  review_notes text,
  expires_at timestamptz not null default (now() + interval '48 hours'),
  reset_token uuid,
  reset_token_expires_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now());
create unique index uq_password_reset_pendente_por_usuario
  on public.password_reset_requests (user_id) where status = 'pending';
create trigger update_password_reset_requests_updated_at
  before update on public.password_reset_requests
  for each row execute function public.update_updated_at_column();

alter table public.password_reset_requests enable row level security;
create policy "Users can view own password reset requests" on public.password_reset_requests
  for select using (auth.uid() = user_id);
create policy "Managers can view team password reset requests" on public.password_reset_requests
  for select using (
    exists (select 1 from public.team_members tm1
              join public.team_members tm2 on tm1.department_id = tm2.department_id
             where tm1.user_id = auth.uid() and tm1.is_manager = true
               and tm2.user_id = password_reset_requests.user_id)
    or public.has_role(auth.uid(), 'admin'));
create policy "Users can create own password reset requests" on public.password_reset_requests
  for insert with check (auth.uid() = user_id);
create policy "Managers can update team password reset requests" on public.password_reset_requests
  for update using (
    exists (select 1 from public.team_members tm1
              join public.team_members tm2 on tm1.department_id = tm2.department_id
             where tm1.user_id = auth.uid() and tm1.is_manager = true
               and tm2.user_id = password_reset_requests.user_id)
    or public.has_role(auth.uid(), 'admin'));

create or replace function public.request_password_reset(p_user_id uuid)
 returns uuid language plpgsql security definer set search_path to 'public' as $function$
declare
  v_request_id uuid;
  v_existing_pending uuid;
  v_uid uuid := auth.uid();
begin
  if v_uid is not null
     and p_user_id is distinct from v_uid
     and not public.has_role(v_uid, 'admin') then
    raise exception 'Acesso negado: solicitação permitida apenas para a própria conta'
      using errcode = '42501';
  end if;
  select id into v_existing_pending from password_reset_requests
   where user_id = p_user_id and status = 'pending' and expires_at > now() limit 1;
  if v_existing_pending is not null then
    raise exception 'Já existe uma solicitação de reset pendente';
  end if;
  insert into password_reset_requests (user_id) values (p_user_id) returning id into v_request_id;
  return v_request_id;
end;
$function$;

create or replace function public.request_password_reset_by_email(p_email text)
 returns boolean language plpgsql security definer set search_path to 'public' as $function$
declare
  v_user_id uuid;
  v_recentes integer;
begin
  if p_email is null or btrim(p_email) = '' then return true; end if;
  select u.id into v_user_id from auth.users u where lower(u.email) = lower(btrim(p_email)) limit 1;
  if v_user_id is null then
    select p.id into v_user_id from public.profiles p where lower(p.email) = lower(btrim(p_email)) limit 1;
  end if;
  if v_user_id is null then return true; end if;
  update public.password_reset_requests set status = 'expired'
   where user_id = v_user_id and status = 'pending' and expires_at <= now();
  select count(*) into v_recentes from public.password_reset_requests
   where user_id = v_user_id and created_at > now() - interval '1 hour';
  if v_recentes >= 5 then return true; end if;
  insert into public.password_reset_requests (user_id) values (v_user_id)
  on conflict (user_id) where status = 'pending' do nothing;
  return true;
end;
$function$;

create or replace function public.approve_password_reset(p_request_id uuid, p_notes text default null::text)
 returns jsonb language plpgsql security definer set search_path to 'public' as $function$
declare
  v_user_id uuid;
  v_expires_at timestamptz;
  v_reset_token uuid := gen_random_uuid();
  v_updated integer;
begin
  select user_id, expires_at into v_user_id, v_expires_at from password_reset_requests where id = p_request_id;
  if v_user_id is null then
    return jsonb_build_object('success', false, 'error', 'Solicitação não encontrada');
  end if;
  if not (
    has_role(auth.uid(), 'admin'::app_role)
    or exists (select 1 from team_members tm1
                 join team_members tm2 on tm1.department_id = tm2.department_id
                where tm1.user_id = auth.uid() and tm1.is_manager = true and tm2.user_id = v_user_id)
  ) then
    return jsonb_build_object('success', false, 'error', 'Sem permissão para aprovar esta solicitação');
  end if;
  if v_expires_at < now() then
    update password_reset_requests set status = 'expired', updated_at = now()
     where id = p_request_id and status = 'pending';
    return jsonb_build_object('success', false, 'error', 'Solicitação expirada');
  end if;
  update password_reset_requests
     set status = 'approved', reviewed_by = auth.uid(), reviewed_at = now(), review_notes = p_notes,
         reset_token = v_reset_token, reset_token_expires_at = now() + interval '1 hour', updated_at = now()
   where id = p_request_id and status = 'pending';
  get diagnostics v_updated = row_count;
  if v_updated = 0 then
    return jsonb_build_object('success', false, 'error', 'Solicitação não está mais pendente');
  end if;
  return jsonb_build_object('success', true, 'reset_token', v_reset_token, 'user_id', v_user_id);
end;
$function$;

create or replace function public.reject_password_reset(p_request_id uuid, p_notes text default null::text)
 returns jsonb language plpgsql security definer set search_path to 'public' as $function$
declare
  v_user_id uuid;
  v_updated integer;
begin
  select user_id into v_user_id from password_reset_requests where id = p_request_id;
  if v_user_id is null then
    return jsonb_build_object('success', false, 'error', 'Solicitação não encontrada');
  end if;
  if not (
    has_role(auth.uid(), 'admin'::app_role)
    or exists (select 1 from team_members tm1
                 join team_members tm2 on tm1.department_id = tm2.department_id
                where tm1.user_id = auth.uid() and tm1.is_manager = true and tm2.user_id = v_user_id)
  ) then
    return jsonb_build_object('success', false, 'error', 'Sem permissão para rejeitar esta solicitação');
  end if;
  update password_reset_requests
     set status = 'rejected', reviewed_by = auth.uid(), reviewed_at = now(), review_notes = p_notes, updated_at = now()
   where id = p_request_id and status = 'pending';
  get diagnostics v_updated = row_count;
  if v_updated = 0 then
    return jsonb_build_object('success', false, 'error', 'Solicitação não está mais pendente');
  end if;
  return jsonb_build_object('success', true);
end;
$function$;

create or replace function public.get_pending_password_reset_requests()
returns table (id uuid, user_id uuid, email text, display_name text,
               requested_at timestamptz, expires_at timestamptz)
language plpgsql security definer set search_path to 'public' as $function$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then return; end if;
  return query
  select r.id, r.user_id, u.email::text as email,
         coalesce(nullif(p.display_name, ''), nullif(split_part(coalesce(u.email, ''), '@', 1), '')) as display_name,
         r.requested_at, r.expires_at
    from public.password_reset_requests r
    left join public.profiles p on p.id = r.user_id
    left join auth.users u on u.id = r.user_id
   where r.status = 'pending'
     and (has_role(v_uid, 'admin'::app_role)
          or exists (select 1 from team_members tm1
                       join team_members tm2 on tm1.department_id = tm2.department_id
                      where tm1.user_id = v_uid and tm1.is_manager = true and tm2.user_id = r.user_id))
   order by r.requested_at asc;
end;
$function$;

-- ---------------------------------------------------------------- S15
create table public.wager_questions (
  id uuid primary key default gen_random_uuid(),
  question text not null,
  options jsonb not null,
  correct_option text not null,
  explanation text,
  difficulty text not null default 'medium',
  base_multiplier numeric(4,2) not null default 2.00,
  max_stake integer not null default 100,
  scheduled_date date not null,
  is_active boolean not null default true,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now());
create table public.wager_entries (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.wager_questions(id),
  user_id uuid not null);
alter table public.wager_questions enable row level security;
create policy wager_questions_admin_all on public.wager_questions for all to authenticated
  using (has_role(auth.uid(), 'admin'::app_role)) with check (has_role(auth.uid(), 'admin'::app_role));
create policy wager_questions_user_select on public.wager_questions for select to authenticated
  using ((is_active = true) or has_role(auth.uid(), 'admin'::app_role));
create policy wager_questions_user_select_own_entries on public.wager_questions for select to authenticated
  using (exists (select 1 from public.wager_entries e
                  where e.question_id = wager_questions.id and e.user_id = auth.uid()));
alter table public.wager_entries enable row level security;
create policy wager_entries_user_select on public.wager_entries for select to authenticated
  using (user_id = auth.uid());

-- ---------------------------------------------------------------- S22
create table public.sequence_procedures (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  is_active boolean not null default true);
create table public.sequence_steps (
  id uuid primary key default gen_random_uuid(),
  procedure_id uuid not null references public.sequence_procedures(id) on delete cascade,
  label text not null,
  hint text,
  position integer not null check (position >= 1 and position <= 20),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (procedure_id, position) deferrable initially deferred);
alter table public.sequence_procedures enable row level security;
create policy sequence_procedures_admin_all on public.sequence_procedures for all to authenticated
  using (has_role(auth.uid(), 'admin'::app_role)) with check (has_role(auth.uid(), 'admin'::app_role));
create policy sequence_procedures_user_select on public.sequence_procedures for select to authenticated
  using (is_active or has_role(auth.uid(), 'admin'::app_role));
alter table public.sequence_steps enable row level security;
create policy sequence_steps_admin_all on public.sequence_steps for all to authenticated
  using (has_role(auth.uid(), 'admin'::app_role)) with check (has_role(auth.uid(), 'admin'::app_role));
create policy sequence_steps_user_select on public.sequence_steps for select to authenticated
  using (true);

-- ---------------------------------------------------------------- S21
create table public.quiz_questions (
  id uuid primary key default gen_random_uuid(),
  quiz_type text not null default 'magic_cards',
  question text not null,
  explanation text,
  points integer not null default 100,
  difficulty text not null default 'easy',
  category text,
  is_active boolean not null default true,
  created_by uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now());
create table public.quiz_options (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.quiz_questions(id) on delete cascade,
  text text not null,
  is_correct boolean not null default false,
  order_index integer not null default 0,
  created_at timestamptz not null default now());
create table public.quiz_answers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  question_id uuid not null references public.quiz_questions(id) on delete cascade,
  selected_option_id uuid references public.quiz_options(id) on delete set null,
  is_correct boolean not null,
  time_spent_ms integer,
  created_at timestamptz not null default now());

alter table public.quiz_questions enable row level security;
create policy "Admins and managers can manage questions" on public.quiz_questions for all to public
  using (has_role(auth.uid(), 'admin'::app_role) or has_role(auth.uid(), 'manager'::app_role));
create policy "Everyone can view active questions" on public.quiz_questions for select to public
  using ((is_active = true) or has_role(auth.uid(), 'admin'::app_role) or has_role(auth.uid(), 'manager'::app_role));
alter table public.quiz_options enable row level security;
create policy "Admins and managers can manage options" on public.quiz_options for all to public
  using (exists (select 1 from public.quiz_questions q
                  where q.id = quiz_options.question_id
                    and (has_role(auth.uid(), 'admin'::app_role) or has_role(auth.uid(), 'manager'::app_role))));
create policy "Everyone can view options of active questions" on public.quiz_options for select to public
  using (exists (select 1 from public.quiz_questions q
                  where q.id = quiz_options.question_id
                    and ((q.is_active = true) or has_role(auth.uid(), 'admin'::app_role)
                         or has_role(auth.uid(), 'manager'::app_role))));
alter table public.quiz_answers enable row level security;
create policy "Users can insert own answers" on public.quiz_answers for insert to public
  with check (auth.uid() = user_id);
create policy "Users can view own quiz answers" on public.quiz_answers for select to authenticated
  using ((user_id = auth.uid()) or has_role(auth.uid(), 'admin'::app_role));

create or replace function public.grade_quiz_answer(p_question_id uuid, p_option_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_correct_id uuid;
  v_explanation text;
begin
  if auth.uid() is null then raise exception 'Não autenticado'; end if;
  select qq.explanation into v_explanation from public.quiz_questions qq
   where qq.id = p_question_id and qq.is_active = true;
  if not found then raise exception 'Pergunta inválida'; end if;
  select o.id into v_correct_id from public.quiz_options o
   where o.question_id = p_question_id and o.is_correct limit 1;
  return jsonb_build_object('is_correct', (p_option_id is not null and p_option_id = v_correct_id),
                            'correct_option_id', v_correct_id, 'explanation', v_explanation);
end;
$$;

create or replace function public.quiz_fifty_fifty(p_question_id uuid)
returns uuid[] language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(x.id), array[]::uuid[])
    from (select o.id from public.quiz_options o
            join public.quiz_questions qq on qq.id = o.question_id and qq.is_active
           where o.question_id = p_question_id and o.is_correct = false and auth.uid() is not null
           order by random() limit 2) x;
$$;

-- Corpo mínimo com a mesma assinatura de produção (o teste só confere que a
-- migration a substitui por uma versão determinística).
create or replace function public.get_quiz_lifeline(p_question_id uuid, p_kind text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Não autenticado'; end if;
  return jsonb_build_object('suggested_option_id', null, 'confidence', (60 + floor(random() * 35))::int);
end;
$$;

-- ---------------------------------------------------------------- S16
create or replace function public.check_login_lockout(p_email text)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  return jsonb_build_object('is_locked', false, 'failed_attempts', 0, 'remaining_seconds', 0,
                            'lockout_until', null);
end;
$$;
create or replace function public.log_login_attempt(
  p_email text, p_ip_address inet, p_user_agent text, p_attempt_type text, p_error_message text)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  return jsonb_build_object('log_id', gen_random_uuid(), 'lockout_status', public.check_login_lockout(p_email));
end;
$$;

-- ---------------------------------------------------------------- ACL de produção
-- Tabelas: arwd para authenticated (MAINTAIN 'm' não existe no PG16), tudo para service_role.
grant select, insert, update, delete on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;

-- Funções: sem entrada de PUBLIC; anon só onde produção tem anon=X.
do $$
declare
  r record;
begin
  for r in select p.oid::regprocedure as fn from pg_proc p
            where p.pronamespace = 'public'::regnamespace and p.prokind = 'f'
              and p.prorettype <> 'trigger'::regtype loop
    execute format('revoke all on function %s from public, anon', r.fn);
    execute format('grant execute on function %s to authenticated, service_role', r.fn);
  end loop;
end $$;
grant execute on function public.has_role(uuid, public.app_role) to anon;
grant execute on function public.request_password_reset(uuid) to anon;
grant execute on function public.request_password_reset_by_email(text) to anon;
grant execute on function public.check_login_lockout(text) to anon;
grant execute on function public.log_login_attempt(text, inet, text, text, text) to anon;
