-- Uso (PGPORT também é lido pelas duas sessões do caso de concorrência):
--   scripts/db-tests/rodar.sh supabase/migrations/20261301300000_missao_e_kudos_sem_forja.sql \
--     scripts/db-tests/missao-e-kudos-sem-forja.sql esquema-missao-kudos-sem-forja.sql
-- Controle: trocar a migration por um arquivo com `select 1;` reprova os casos.
-- Cada caso é anotado e o arquivo aborta no fim, para o controle mostrar todos.
\set ON_ERROR_STOP on
\pset pager off

create table public.resultados (n serial, caso text, ok boolean, obtido text);
create function public.confere(p_caso text, p_ok boolean, p_obtido text default null)
returns void language sql security definer as $$
  insert into public.resultados (caso, ok, obtido) values (p_caso, coalesce(p_ok, false), p_obtido)
$$;
create function public.como(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claim.sub', p_user::text, false)
$$;
create function public.enviar(p_para uuid, p_badge uuid default null) returns text
language plpgsql as $$
declare r record;
begin
  select * into r from public.give_kudos(p_para, 'bom trabalho', p_badge);
  return 'enviado xp=' || r.xp_creditado || ' repetido=' || r.xp_repetido;
exception
  when sqlstate '22023' then return 'recusado';
  when insufficient_privilege then return 'sem 2fa';
end $$;

-- remetente a..., destinatários b... a f...
\set a '''aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'''
\set b '''bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'''
\set c '''cccccccc-cccc-cccc-cccc-cccccccccccc'''
\set d '''dddddddd-dddd-dddd-dddd-dddddddddddd'''
\set e '''eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee'''
\set f '''ffffffff-ffff-ffff-ffff-ffffffffffff'''
\set g '''11111111-1111-1111-1111-111111111111'''
\set h '''22222222-2222-2222-2222-222222222222'''
\set m '''33333333-3333-3333-3333-333333333333'''
\set n '''44444444-4444-4444-4444-444444444444'''
\set w '''55555555-5555-5555-5555-555555555555'''
\set p '''66666666-6666-6666-6666-666666666666'''
\set q '''77777777-7777-7777-7777-777777777777'''
\set s '''88888888-8888-8888-8888-888888888888'''

insert into public.profiles (id)
select x::uuid from unnest(array[:a, :b, :c, :d, :e, :f, :g, :h, :m, :n, :w, :p, :q, :s]) x;
insert into public.kudos_badges (id, xp_value) values ('99999999-9999-9999-9999-999999999999', 40);
-- c tem 2FA: o segundo fator dele não pode barrar o XP que outro lhe envia
insert into public.user_two_factor (user_id, is_enabled) values (:c, true);

-- (c) o destinatário recebe o XP --------------------------------------------
set role authenticated;
select public.como(:a);
select public.enviar(:b) as r \gset
select public.confere('c1: elogio credita 25 XP', :'r' = 'enviado xp=25 repetido=false', :'r');
select public.enviar(:c, '99999999-9999-9999-9999-999999999999') as r \gset
select public.confere('c2: valor do selo, mesmo com 2FA no destinatário', :'r' = 'enviado xp=40 repetido=false', :'r');
reset role;
select public.confere('c3: XP no perfil do destinatário', xp = 25, xp::text) from public.profiles where id = :b;

-- (b) Desfazer: funciona, estorna e continua contando no limite --------------
select id as k1 from public.kudos where to_user_id = :b \gset
set role authenticated;
select public.como(:a);
with apagado as (delete from public.kudos where id = :'k1' returning 1)
select public.confere('b1: Desfazer apaga como authenticated', count(*) = 1, count(*)::text) from apagado;
reset role;
select public.confere('b2: Desfazer estorna o XP', xp = 0, xp::text) from public.profiles where id = :b;

set role authenticated;
select public.como(:a);
select public.enviar(:b) as r \gset
select public.confere('b3: segundo envio ao mesmo par ainda cabe', :'r' like 'enviado%', :'r');
delete from public.kudos where to_user_id = :b;
select public.enviar(:b) as r \gset
select public.confere('b4: apagar não devolve o limite semanal do par', :'r' = 'recusado', :'r');
-- já são 3 no dia (b, c, b); com d e e, 5
select public.enviar(:d);
delete from public.kudos where to_user_id = :d;
select public.enviar(:e);
delete from public.kudos where to_user_id = :e;
select public.enviar(:f) as r \gset
select public.confere('b5: apagar não devolve o limite diário', :'r' = 'recusado', :'r');

-- a marca não se apaga por add_xp, nem pelo remetente nem pelo destinatário
select amount from public.add_xp(:b, 'kudos', :'k1') \gset
select public.confere('b6: elogio apagado não é recreditado', :amount = 0, :'amount');
select public.como(:b);
select amount from public.add_xp(:b, 'kudos', :'k1') \gset
select public.como(:a);
select public.enviar(:b) as r \gset
select public.confere('b7: limite continua depois do add_xp', :'r' = 'recusado', :'r');
reset role;
select public.confere('b8: nenhum XP sobrou dos apagados', sum(xp) = 0, sum(xp)::text)
  from public.profiles where id in (:b, :d, :e);

-- (b) envios simultâneos ------------------------------------------------------
select public.como(:g);
select public.enviar(:h);
\setenv PGHOST :HOST
\setenv PGPORT :PORT
\! psql -U postgres -qc "set request.jwt.claim.sub='11111111-1111-1111-1111-111111111111'; begin; select public.enviar('22222222-2222-2222-2222-222222222222'); select pg_sleep(2); commit;" >/dev/null & sleep 0.7; psql -U postgres -qc "set request.jwt.claim.sub='11111111-1111-1111-1111-111111111111'; select public.enviar('22222222-2222-2222-2222-222222222222');" >/dev/null; wait
select public.confere('b9: simultâneos não passam de 2 por par', count(*) = 2, count(*)::text)
  from public.kudos where from_user_id = :g and to_user_id = :h;

-- (b) elogio restaurado (mesmo id): o XP volta e conta uma vez só ------------
select public.como(:p);
select public.enviar(:q);
create temp table guardado as select * from public.kudos where from_user_id = :p;
delete from public.kudos where from_user_id = :p;
insert into public.kudos select * from guardado;
select public.confere('r1: restaurado devolve o XP', xp = 25, xp::text) from public.profiles where id = :q;
select public.enviar(:q) as r \gset
select public.confere('r2: restaurado não conta em dobro', :'r' like 'enviado%', :'r');
select public.enviar(:q) as r \gset
select public.confere('r3: e continua contando', :'r' = 'recusado', :'r');

-- (b) remetente com 2FA: sem o código não envia; com ele, envia e desfaz -----
insert into public.user_two_factor (user_id, is_enabled) values (:s, true);
set role authenticated;
select public.como(:s);
select public.enviar(:q) as r \gset
select public.confere('f1: 2FA sem sessão verificada não envia', :'r' = 'sem 2fa', :'r');
reset role;
insert into public.two_factor_sessions values (:s, 'uid:' || :s, now() + interval '1 hour');
set role authenticated;
select public.como(:s);
select public.enviar(:q) as r \gset
select public.confere('f2: com a sessão verificada envia', :'r' = 'enviado xp=25 repetido=false', :'r');
with apagado as (delete from public.kudos where from_user_id = :s returning 1)
select public.confere('f3: e o Desfazer funciona', count(*) = 1, count(*)::text) from apagado;
reset role;

-- (d) bônus do chamador no crédito de terceiro -------------------------------
insert into public.weekly_challenges (id, winner_id, xp_reward, coin_reward)
values ('a0000000-0000-0000-0000-000000000001', :w, 100, 0),
       ('a0000000-0000-0000-0000-000000000002', :a, 100, 0);
insert into public.kudos (id, from_user_id, to_user_id, message)
values ('a0000000-0000-0000-0000-000000000003', :a, :w, 'sem crédito ainda');
set role authenticated;
select public.como(:a);
select amount from public.add_xp(:w, 'weekly', 'a0000000-0000-0000-0000-000000000001', 1000) \gset
select public.confere('d1: p_bonus ignorado para terceiro (weekly)', :amount = 100, :'amount');
select amount from public.add_xp(:w, 'kudos', 'a0000000-0000-0000-0000-000000000003', 1000) \gset
select public.confere('d2: p_bonus ignorado para terceiro (kudos)', :amount = 25, :'amount');
select amount from public.add_xp(:a, 'weekly', 'a0000000-0000-0000-0000-000000000002', 30) \gset
select public.confere('d3: crédito próprio mantém o bônus (marco do ponto)', :amount = 130, :'amount');
reset role;

-- (a) progresso de missão vem do fato ----------------------------------------
delete from public.kudos;
insert into public.department_missions (metric_key, frequency, target_value, is_active) values
  ('kudos_given', 'weekly', 3, true),
  ('kudos_received', 'weekly', 2, true),
  ('daily_checkin', 'daily', 1, true),
  ('punctual_checkin', 'weekly', 1, true),
  ('module_completed', 'weekly', 2, true),
  ('trail_completed', 'monthly', 1, true),
  ('quest_completed', 'weekly', 1, true),
  ('tasks_completed', 'weekly', 1, true),
  ('training_completed', 'weekly', 1, false);

-- estado do progresso: "<valor> feito|aberto"
create function public.progresso(p_user uuid, p_metric text) returns text language sql security definer as $$
  select coalesce(max(u.current_value || case when u.completed_at is null then ' aberto' else ' feito' end), 'sem linha')
    from public.user_mission_progress u
    join public.department_missions m on m.id = u.mission_id
   where u.user_id = p_user and m.metric_key = p_metric
$$;
create function public.confere_missao(p_caso text, p_user uuid, p_metric text, p_esperado text)
returns void language plpgsql as $$
declare v text;
begin
  perform public.advance_mission(p_user, p_metric, 999);
  v := public.progresso(p_user, p_metric);
  perform public.confere(p_caso, v = p_esperado, v);
end $$;

set role authenticated;
select public.como(:m);
select public.confere_missao('a1: 999 sem atividade não conclui', :m, 'kudos_given', '0 aberto');
select public.enviar(:n);
select public.confere_missao('a2: 1 elogio conta 1', :m, 'kudos_given', '1 aberto');
select public.confere_missao('a3: repetir a chamada não soma', :m, 'kudos_given', '1 aberto');
delete from public.kudos where from_user_id = :m;
select public.enviar(:n);
select public.confere_missao('a4: apagar e reenviar não soma', :m, 'kudos_given', '1 aberto');
select public.enviar(:b);
select public.enviar(:c);
select public.confere_missao('a5: com os 3 elogios conclui', :m, 'kudos_given', '3 feito');
select public.confere_missao('a6: destinatário conta o que recebeu', :n, 'kudos_received', '1 aberto');

select public.confere_missao('a7: check-in sem registro', :m, 'daily_checkin', '0 aberto');
reset role;
insert into public.attendance_records (user_id, check_in, is_punctual) values (:m, now() - interval '45 days', true);
set role authenticated;
select public.confere_missao('a8: registro de outro período não conta', :m, 'punctual_checkin', '0 aberto');
reset role;
insert into public.attendance_records (user_id, is_punctual) values (:m, false);
set role authenticated;
select public.confere_missao('a9: check-in atrasado conta como diário', :m, 'daily_checkin', '1 feito');
select public.confere_missao('a10: atrasado não conta como pontual', :m, 'punctual_checkin', '0 aberto');
reset role;
insert into public.module_progress (user_id, module_id, completed_at)
values (:m, 'b0000000-0000-0000-0000-000000000001', now()),
       (:m, 'b0000000-0000-0000-0000-000000000001', now());
set role authenticated;
select public.confere_missao('a11: mesmo módulo conta uma vez', :m, 'module_completed', '1 aberto');
reset role;
insert into public.module_progress (user_id, module_id, completed_at) values (:m, 'b0000000-0000-0000-0000-000000000002', now());
insert into public.trail_enrollments (user_id, completed_at) values (:m, now());
insert into public.quest_assignments (user_id, completed_at) values (:m, now());
set role authenticated;
select public.confere_missao('a12: segundo módulo conclui', :m, 'module_completed', '2 feito');
select public.confere_missao('a13: trilha concluída conta', :m, 'trail_completed', '1 feito');
select public.confere_missao('a14: quest concluída conta', :m, 'quest_completed', '1 feito');
select public.confere_missao('a15: métrica sem fato no servidor não avança', :m, 'tasks_completed', '0 aberto');
select public.confere_missao('a16: missão desativada não abre', :m, 'training_completed', 'sem linha');
select public.advance_mission(:n, 'daily_checkin', 1) ->> 'reason' as r \gset
select public.confere('a17: progresso alheio segue bloqueado', :'r' = 'forbidden_user', :'r');
reset role;

-- reaplicar: não reabre uma add_xp que já ignora o bônus do cliente ----------
create or replace function public.add_xp(p_user_id uuid, p_kind text, p_source_id text, p_bonus integer default 0)
returns table(id uuid, xp integer, level integer, amount integer, already boolean)
language plpgsql security definer set search_path to 'public' as $$
begin
  return query select c.id, c.xp, c.level, c.amount, c.already
    from public.economy_credit(p_user_id, p_kind, p_source_id, 'xp', 0) c;
end $$;
\ir ../../supabase/migrations/20261301300000_missao_e_kudos_sem_forja.sql
insert into public.weekly_challenges (id, winner_id, xp_reward, coin_reward)
values ('a0000000-0000-0000-0000-000000000004', :a, 100, 0);
set role authenticated;
select public.como(:a);
select amount from public.add_xp(:a, 'weekly', 'a0000000-0000-0000-0000-000000000004', 30) \gset
select public.confere('g1: add_xp mais restrita continua valendo', :amount = 100, :'amount');
reset role;

select caso, case when ok then 'OK' else 'FALHOU' end as resultado, obtido from public.resultados order by n;
do $$ declare v int; t int; begin
  select count(*) filter (where not ok), count(*) into v, t from public.resultados;
  if v > 0 then raise exception 'FALHOU: % de % casos', v, t; end if;
  if t <> 39 then raise exception 'FALHOU: esperava 39 casos, rodaram %', t; end if;
end $$;

\echo '=== TODOS OS CASOS PASSARAM ==='
