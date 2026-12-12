\set ON_ERROR_STOP on
set search_path = public;

-- Prova da 20261257000000_segunda_leva_seguranca (S10, S15, S21-A, S22, S16).
-- Personagens (todos em auth.users e profiles):
--   ADM  ...a1 admin, membro comum do depto D1     ADM2 ...a2 admin
--   GES  ...b1 gestor de time em D1 + app_role manager
--   GES2 ...b2 gestor de time em D1, sem app_role
--   MGR  ...c1 app_role manager, membro comum de D1
--   MEM  ...d1 membro comum de D1 (employee)       MEMX ...d2 membro comum de D2
-- Cada um tem um pedido de reset pendente; o id do pedido repete o sufixo do usuário
-- com o 4o grupo 0001 (ex.: 00000000-0000-0000-0001-0000000000a1).

insert into auth.users (id, email)
select ('00000000-0000-0000-0000-0000000000' || s)::uuid, s || '@teste.local'
  from unnest(array['a1','a2','b1','b2','c1','d1','d2']) s;
insert into public.profiles (id, display_name, email) select id, email, email from auth.users;
insert into public.user_roles (user_id, role) values
  ('00000000-0000-0000-0000-0000000000a1', 'admin'),
  ('00000000-0000-0000-0000-0000000000a2', 'admin'),
  ('00000000-0000-0000-0000-0000000000b1', 'manager'),
  ('00000000-0000-0000-0000-0000000000c1', 'manager'),
  ('00000000-0000-0000-0000-0000000000d1', 'employee'),
  ('00000000-0000-0000-0000-0000000000d2', 'employee');
insert into public.team_members (user_id, department_id, is_manager) values
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000e1', false),
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000e1', true),
  ('00000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-0000000000e1', true),
  ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000e1', false),
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000e1', false),
  ('00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-0000000000e2', false);
insert into public.password_reset_requests (id, user_id)
select ('00000000-0000-0000-0001-0000000000' || s)::uuid, ('00000000-0000-0000-0000-0000000000' || s)::uuid
  from unnest(array['a1','a2','b1','b2','c1','d1','d2']) s;

-- Jogos.
insert into public.wager_questions (id, question, options, correct_option, explanation, scheduled_date)
values ('00000000-0000-0000-0000-0000000000f1', 'Pergunta?', '["A","B"]', 'A', 'porque sim', current_date);
insert into public.sequence_procedures (id, title) values ('00000000-0000-0000-0000-0000000000f2', 'Proc');
insert into public.sequence_steps (procedure_id, label, position)
select '00000000-0000-0000-0000-0000000000f2', 'passo ' || g, g from generate_series(1, 3) g;
insert into public.quiz_questions (id, question, explanation, created_by)
values ('00000000-0000-0000-0000-0000000000f3', 'Quiz?', 'expl', '00000000-0000-0000-0000-0000000000a1');
insert into public.quiz_options (id, question_id, text, is_correct, order_index) values
  ('00000000-0000-0000-0002-000000000001', '00000000-0000-0000-0000-0000000000f3', 'certa', true, 1),
  ('00000000-0000-0000-0002-000000000002', '00000000-0000-0000-0000-0000000000f3', 'e1', false, 2),
  ('00000000-0000-0000-0002-000000000003', '00000000-0000-0000-0000-0000000000f3', 'e2', false, 3),
  ('00000000-0000-0000-0002-000000000004', '00000000-0000-0000-0000-0000000000f3', 'e3', false, 4);

-- 1. S10: grants e policies (introspecção). Sem a migration, este é o caso que falha.
do $t$
begin
  if has_table_privilege('authenticated', 'public.password_reset_requests', 'INSERT')
     or has_table_privilege('authenticated', 'public.password_reset_requests', 'UPDATE') then
    raise exception 'FALHOU: authenticated ainda escreve direto em password_reset_requests';
  end if;
  if not has_table_privilege('authenticated', 'public.password_reset_requests', 'SELECT') then
    raise exception 'FALHOU: authenticated perdeu SELECT em password_reset_requests';
  end if;
  if has_function_privilege('anon', 'public.request_password_reset(uuid)', 'EXECUTE') then
    raise exception 'FALHOU: anon ainda executa request_password_reset(uuid)';
  end if;
  if not has_function_privilege('authenticated', 'public.request_password_reset(uuid)', 'EXECUTE') then
    raise exception 'FALHOU: authenticated perdeu request_password_reset(uuid)';
  end if;
  if not has_function_privilege('anon', 'public.request_password_reset_by_email(text)', 'EXECUTE') then
    raise exception 'FALHOU: anon perdeu request_password_reset_by_email';
  end if;
  if has_function_privilege('anon', 'public.pode_revisar_reset_senha(uuid)', 'EXECUTE')
     or has_function_privilege('anon', 'public.approve_password_reset(uuid,text)', 'EXECUTE')
     or has_function_privilege('anon', 'public.reject_password_reset(uuid,text)', 'EXECUTE')
     or has_function_privilege('anon', 'public.get_pending_password_reset_requests()', 'EXECUTE') then
    raise exception 'FALHOU: anon executa helper/approve/reject/get_pending';
  end if;
  if exists (select 1 from pg_policies where tablename = 'password_reset_requests'
              and policyname = 'Managers can update team password reset requests') then
    raise exception 'FALHOU: policy de UPDATE do gestor ainda existe';
  end if;
  raise notice 'ok 1: S10 grants e policies';
end $t$;

-- 2. S10: gestor de time (GES) não revisa nem vê alvo proibido; revisa membro comum do depto.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b1';
do $t$
declare
  v_alvo text;
  v_r jsonb;
  v_ids uuid[];
begin
  -- ADM (admin no mesmo depto), MGR (app_role manager), GES2 (outro gestor), GES (ele mesmo), MEMX (outro depto)
  foreach v_alvo in array array['a1','c1','b2','b1','d2'] loop
    v_r := public.approve_password_reset(('00000000-0000-0000-0001-0000000000' || v_alvo)::uuid, null);
    if (v_r->>'success')::boolean or v_r ? 'reset_token' then
      raise exception 'FALHOU: gestor aprovou pedido de %: %', v_alvo, v_r;
    end if;
    v_r := public.reject_password_reset(('00000000-0000-0000-0001-0000000000' || v_alvo)::uuid, null);
    if (v_r->>'success')::boolean then
      raise exception 'FALHOU: gestor rejeitou pedido de %: %', v_alvo, v_r;
    end if;
  end loop;

  select array_agg(user_id) into v_ids from public.get_pending_password_reset_requests();
  if v_ids is distinct from array['00000000-0000-0000-0000-0000000000d1'::uuid] then
    raise exception 'FALHOU: gestor vê pendentes além do membro comum: %', v_ids;
  end if;

  if exists (select 1 from public.password_reset_requests
              where user_id in ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a2',
                                '00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000b2',
                                '00000000-0000-0000-0000-0000000000d2')) then
    raise exception 'FALHOU: gestor lê linha de alvo proibido';
  end if;
  if not exists (select 1 from public.password_reset_requests where user_id = '00000000-0000-0000-0000-0000000000d1') then
    raise exception 'FALHOU: gestor não lê o pedido do membro comum do depto';
  end if;

  begin
    update public.password_reset_requests set status = 'approved', reset_token = gen_random_uuid()
     where user_id = '00000000-0000-0000-0000-0000000000d1';
    raise exception 'FALHOU: UPDATE direto do gestor passou';
  exception when insufficient_privilege then null;
  end;

  v_r := public.approve_password_reset('00000000-0000-0000-0001-0000000000d1', 'ok');
  if not (v_r->>'success')::boolean or v_r->>'reset_token' is null then
    raise exception 'FALHOU: gestor não aprovou membro comum do depto: %', v_r;
  end if;
  raise notice 'ok 2: S10 gestor só revisa membro comum do próprio depto';
end $t$;

-- GES2 (gestor de time sem app_role) também não aprova o outro gestor nem o admin.
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b2';
do $t$
declare
  v_r jsonb;
begin
  v_r := public.approve_password_reset('00000000-0000-0000-0001-0000000000b1', null);
  if (v_r->>'success')::boolean then raise exception 'FALHOU: GES2 aprovou GES: %', v_r; end if;
  v_r := public.approve_password_reset('00000000-0000-0000-0001-0000000000a1', null);
  if (v_r->>'success')::boolean then raise exception 'FALHOU: GES2 aprovou admin: %', v_r; end if;
  raise notice 'ok 3: S10 outro gestor também barrado';
end $t$;

-- 4. S10: escrita direta do colaborador (INSERT com status já aprovado) dá 42501.
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000d2';
do $t$
begin
  begin
    insert into public.password_reset_requests (user_id, status, reset_token, reset_token_expires_at)
    values (auth.uid(), 'approved', gen_random_uuid(), now() + interval '1 hour');
    raise exception 'FALHOU: INSERT direto do colaborador passou';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.password_reset_requests set status = 'approved' where user_id = auth.uid();
    raise exception 'FALHOU: UPDATE direto do colaborador passou';
  exception when insufficient_privilege then null;
  end;
  raise notice 'ok 4: S10 INSERT/UPDATE direto negados (42501)';
end $t$;

-- 5. S10: anon não pede reset por uuid; o "Esqueci a senha" por e-mail continua.
reset role;
set request.jwt.claim.sub = '';
set role anon;
do $t$
begin
  begin
    perform public.request_password_reset('00000000-0000-0000-0000-0000000000a1');
    raise exception 'FALHOU: anon executou request_password_reset(uuid)';
  exception when insufficient_privilege then null;
  end;
  if public.request_password_reset_by_email('d1@teste.local') is distinct from true then
    raise exception 'FALHOU: request_password_reset_by_email não respondeu true para anon';
  end if;
  raise notice 'ok 5: S10 anon sem reset por uuid, com reset por e-mail';
end $t$;

-- 6. S10: admin vê e aprova qualquer um (inclusive outro admin, gestores e outro depto).
reset role;
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
do $t$
declare
  v_alvo text;
  v_r jsonb;
  v_n int;
begin
  select count(*) into v_n from public.get_pending_password_reset_requests();
  if v_n <> 7 then
    raise exception 'FALHOU: admin vê % pendentes (esperado 7: 6 originais + o reaberto por e-mail de d1)', v_n;
  end if;
  foreach v_alvo in array array['a2','b1','b2','c1','d2'] loop
    v_r := public.approve_password_reset(('00000000-0000-0000-0001-0000000000' || v_alvo)::uuid, null);
    if not (v_r->>'success')::boolean then
      raise exception 'FALHOU: admin não aprovou %: %', v_alvo, v_r;
    end if;
  end loop;
  raise notice 'ok 6: S10 admin aprova qualquer alvo';
end $t$;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a2';
do $t$
declare
  v_r jsonb;
begin
  v_r := public.approve_password_reset('00000000-0000-0000-0001-0000000000a1', null);
  if not (v_r->>'success')::boolean then raise exception 'FALHOU: admin não aprovou outro admin: %', v_r; end if;
end $t$;
reset role;
do $t$
begin
  if (select count(*) from public.password_reset_requests where status = 'approved') <> 7 then
    raise exception 'FALHOU: estado final inesperado dos pedidos';
  end if;
end $t$;

-- 7. S15: authenticated não lê correct_option/explanation de wager_questions, lê o resto.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000d1';
do $t$
declare
  v_n int;
begin
  begin
    perform correct_option from public.wager_questions;
    raise exception 'FALHOU: jogador leu wager_questions.correct_option';
  exception when insufficient_privilege then null;
  end;
  begin
    perform explanation from public.wager_questions;
    raise exception 'FALHOU: jogador leu wager_questions.explanation';
  exception when insufficient_privilege then null;
  end;
  begin
    perform * from public.wager_questions;
    raise exception 'FALHOU: select * em wager_questions passou';
  exception when insufficient_privilege then null;
  end;
  select count(*) into v_n from (
    select id, question, options, difficulty, base_multiplier, max_stake, scheduled_date,
           is_active, created_by, created_at, updated_at from public.wager_questions) s;
  if v_n <> 1 then raise exception 'FALHOU: jogador não lê as colunas permitidas (% linhas)', v_n; end if;
  raise notice 'ok 7: S15 gabarito da Pergunta do Dia fechado';
end $t$;

-- 8. S22: jogador não lê sequence_steps direto; admin lê.
do $t$
begin
  if (select count(*) from public.sequence_steps) <> 0 then
    raise exception 'FALHOU: jogador lê sequence_steps';
  end if;
end $t$;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
do $t$
begin
  if (select count(*) from public.sequence_steps) <> 3 then
    raise exception 'FALHOU: admin não lê sequence_steps';
  end if;
  raise notice 'ok 8: S22 etapas da sequência só para admin';
end $t$;

-- 9. S21-A: get_quiz_options_admin nega jogador e responde a gestor/admin.
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000d1';
do $t$
begin
  begin
    perform public.get_quiz_options_admin(array['00000000-0000-0000-0000-0000000000f3'::uuid]);
    raise exception 'FALHOU: jogador leu o gabarito pela RPC admin';
  exception when insufficient_privilege then null;
  end;
end $t$;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c1';
do $t$
declare
  v jsonb;
begin
  v := public.get_quiz_options_admin(array['00000000-0000-0000-0000-0000000000f3'::uuid]);
  if jsonb_array_length(v) <> 4 or not (v->0 ? 'is_correct') then
    raise exception 'FALHOU: gestor não recebeu as alternativas com gabarito: %', v;
  end if;
end $t$;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
do $t$
begin
  if jsonb_array_length(public.get_quiz_options_admin(array['00000000-0000-0000-0000-0000000000f3'::uuid])) <> 4 then
    raise exception 'FALHOU: admin não recebeu as alternativas';
  end if;
  if has_function_privilege('anon', 'public.get_quiz_options_admin(uuid[])', 'EXECUTE') then
    raise exception 'FALHOU: anon executa get_quiz_options_admin';
  end if;
  raise notice 'ok 9: S21 get_quiz_options_admin só para gestor/admin';
end $t$;

-- 10. S21-A: grade_quiz_answer grava em quiz_answers; 2 args continuam valendo; INSERT direto 42501.
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000d1';
do $t$
declare
  v jsonb;
begin
  if to_regprocedure('public.grade_quiz_answer(uuid,uuid)') is not null then
    raise exception 'FALHOU: versão antiga de 2 args ainda existe (chamada ficaria ambígua)';
  end if;
  v := public.grade_quiz_answer(p_question_id => '00000000-0000-0000-0000-0000000000f3',
                                p_option_id => '00000000-0000-0000-0002-000000000001');
  if not (v->>'is_correct')::boolean or v->>'answer_id' is null then
    raise exception 'FALHOU: 2 args nomeados: %', v;
  end if;
  v := public.grade_quiz_answer('00000000-0000-0000-0000-0000000000f3', '00000000-0000-0000-0002-000000000002');
  if (v->>'is_correct')::boolean then raise exception 'FALHOU: 2 args posicionais: %', v; end if;
  if (select time_spent_ms from public.quiz_answers where id = (v->>'answer_id')::uuid) is not null then
    raise exception 'FALHOU: sem tempo informado devia gravar NULL (não 0, que puxa a média)';
  end if;
  v := public.grade_quiz_answer('00000000-0000-0000-0000-0000000000f3', '00000000-0000-0000-0002-000000000003', 5000);
  if (select time_spent_ms from public.quiz_answers where id = (v->>'answer_id')::uuid) <> 5000 then
    raise exception 'FALHOU: 3 args não gravou time_spent_ms';
  end if;
  if (select count(*) from public.quiz_answers where user_id = auth.uid()) <> 3
     or (select count(*) from public.quiz_answers where user_id = auth.uid() and is_correct) <> 1 then
    raise exception 'FALHOU: respostas gravadas pela RPC não batem';
  end if;
  begin
    insert into public.quiz_answers (user_id, question_id, selected_option_id, is_correct)
    values (auth.uid(), '00000000-0000-0000-0000-0000000000f3', '00000000-0000-0000-0002-000000000002', true);
    raise exception 'FALHOU: INSERT direto em quiz_answers passou';
  exception when insufficient_privilege then null;
  end;
  if has_function_privilege('anon', 'public.grade_quiz_answer(uuid,uuid,integer)', 'EXECUTE') then
    raise exception 'FALHOU: anon executa grade_quiz_answer';
  end if;
  raise notice 'ok 10: S21 grade_quiz_answer grava a resposta; INSERT direto negado';
end $t$;

-- 11. S21-A: 50/50 e ajudas determinísticos.
do $t$
declare
  a uuid[];
  b uuid[];
begin
  a := public.quiz_fifty_fifty('00000000-0000-0000-0000-0000000000f3');
  b := public.quiz_fifty_fifty('00000000-0000-0000-0000-0000000000f3');
  if a is distinct from b or array_length(a, 1) <> 2
     or '00000000-0000-0000-0002-000000000001'::uuid = any (a) then
    raise exception 'FALHOU: 50/50 não determinístico ou com a certa: % / %', a, b;
  end if;
  if public.get_quiz_lifeline('00000000-0000-0000-0000-0000000000f3', 'audience')
     is distinct from public.get_quiz_lifeline('00000000-0000-0000-0000-0000000000f3', 'audience')
     or public.get_quiz_lifeline('00000000-0000-0000-0000-0000000000f3', 'phone')
     is distinct from public.get_quiz_lifeline('00000000-0000-0000-0000-0000000000f3', 'phone') then
    raise exception 'FALHOU: plateia/ligação não determinísticas';
  end if;
  raise notice 'ok 11: S21 ajudas determinísticas';
end $t$;

-- 12. S16: só service_role executa log_login_attempt/check_login_lockout.
reset role;
do $t$
declare
  v_fn text;
begin
  foreach v_fn in array array['public.log_login_attempt(text,inet,text,text,text)', 'public.check_login_lockout(text)'] loop
    if has_function_privilege('anon', v_fn, 'EXECUTE') or has_function_privilege('authenticated', v_fn, 'EXECUTE') then
      raise exception 'FALHOU: % ainda executável por anon/authenticated', v_fn;
    end if;
    if not has_function_privilege('service_role', v_fn, 'EXECUTE') then
      raise exception 'FALHOU: service_role perdeu %', v_fn;
    end if;
  end loop;
end $t$;
set request.jwt.claim.sub = '';
set role anon;
do $t$
begin
  begin
    perform public.log_login_attempt('vitima@teste.local', null, 'x', 'password', 'x');
    raise exception 'FALHOU: anon registrou falha de login de terceiro';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.check_login_lockout('vitima@teste.local');
    raise exception 'FALHOU: anon consultou o bloqueio de terceiro';
  exception when insufficient_privilege then null;
  end;
end $t$;
reset role;
set role service_role;
do $t$
begin
  perform public.log_login_attempt('vitima@teste.local', null, 'x', 'password', 'x');
  perform public.check_login_lockout('vitima@teste.local');
  raise notice 'ok 12: S16 bloqueio de login só por service_role';
end $t$;

reset role;
\echo === TODOS OS CASOS PASSARAM ===
