-- Prova de 20261301100100_combo_calculado_no_servidor.sql e, na segunda parte, da
-- proposta docs/pendencias/17-combo-pago-pelo-banco.sql (não é migration).
--   PGPORT=55611 scripts/db-tests/rodar.sh supabase/migrations/20261301100100_combo_calculado_no_servidor.sql \
--     scripts/db-tests/combo-no-servidor.sql esquema-combo-servidor.sql
-- Controle (mesmo comando com /dev/null no lugar da migration): confirma o furo.
\set ON_ERROR_STOP on
\pset pager off

insert into public.profiles (id) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'), ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb');
insert into public.fatos
  select 'f' || n, 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 100 from generate_series(1, 8) n;

-- Dia que o front le (diaLocal, em quem esta no fuso de Sao Paulo).
select (now() at time zone 'America/Sao_Paulo')::date as hoje \gset

select to_regprocedure('public.user_combo_do_cliente_zerado()') is not null as com_migration \gset

set role authenticated;
set request.jwt.claim.sub = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';

\if :com_migration

\echo '=== 1) INSERT do front continua aceito, mas entra zerado mesmo se mentir ==='
insert into public.user_combos (user_id, combo_date, actions_count, current_multiplier, max_multiplier_reached, total_bonus_xp)
values (auth.uid(), :'hoje', 999, 3.0, 3.0, 999);
do $$ declare c public.user_combos; begin
  select * into c from public.user_combos where user_id = auth.uid();
  if (c.actions_count, c.current_multiplier, c.max_multiplier_reached, c.total_bonus_xp) <> (0, 1.0, 1.0, 0) then
    raise exception 'FALHOU: aceitou valores do cliente: %', row_to_json(c);
  end if;
  raise notice 'OK: linha do cliente zerada';
end $$;

\echo '=== 2) UPDATE e DELETE pelo cliente sao recusados ==='
do $$ begin
  update public.user_combos set max_multiplier_reached = 2.0 where user_id = auth.uid();
  raise exception 'FALHOU: UPDATE aceito';
exception when insufficient_privilege then raise notice 'OK: UPDATE recusado';
end $$;
do $$ begin
  delete from public.user_combos where user_id = auth.uid();
  raise exception 'FALHOU: DELETE aceito';
exception when insufficient_privilege then raise notice 'OK: DELETE recusado';
end $$;

\echo '=== 3) sem a proposta o XP segue em 1x, como hoje; p_bonus do cliente nao soma ==='
do $$ declare v integer; r integer[] := '{}'; begin
  for n in 1..5 loop
    select amount into v from public.add_xp(auth.uid(), 'quest', 'f' || n, 100000);
    r := r || v;
  end loop;
  if r <> array[100, 100, 100, 100, 100] then raise exception 'FALHOU: creditos %', r; end if;
  raise notice 'OK: creditos %', r;
end $$;

\echo '=== 6) ponto: o bonus de sequencia continua sendo pago ==='
reset role;
delete from public.user_combos;
insert into public.attendance_settings (work_start_time, tolerance_minutes, streak_milestone, xp_streak_bonus)
values ('23:59', 0, 5, 50);
insert into public.attendance_streaks (user_id, current_streak, last_punctual_date)
values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 4, :'hoje'::date - 1);
set role authenticated;
set request.jwt.claim.sub = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
select xp_credited, xp_base, bonus_xp from public.attendance_check_in() \gset
\echo creditado :xp_credited base :xp_base bonus :bonus_xp
reset role;
do $$ begin
  -- base 15 + bonus de marco limitado ao valor base (regra de economy_credit).
  if (select xp from public.profiles where id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb') <> 30 then
    raise exception 'FALHOU: ponto com marco creditou %', (select xp from public.profiles where id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb');
  end if;
  raise notice 'OK: ponto 15 + 15 de marco';
end $$;

\echo '=== 7) PROPOSTA: o banco calcula o combo: 1x, 1x, 1.5x, 1.5x, 2x, 2x ==='
\ir ../../docs/pendencias/17-combo-pago-pelo-banco.sql
delete from public.user_combos;
delete from public.economy_grants;
set role authenticated;
set request.jwt.claim.sub = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
do $$ declare v integer; r integer[] := '{}'; begin
  for n in 1..6 loop
    select amount into v from public.add_xp(auth.uid(), 'quest', 'f' || n, 100000);
    r := r || v;
  end loop;
  if r <> array[100, 100, 150, 150, 200, 200] then raise exception 'FALHOU: creditos %', r; end if;
  raise notice 'OK: creditos %', r;
end $$;
do $$ declare c public.user_combos; begin
  select * into c from public.user_combos where user_id = auth.uid();
  if (c.actions_count, c.current_multiplier, c.max_multiplier_reached, c.total_bonus_xp) <> (6, 2.0, 2.0, 300) then
    raise exception 'FALHOU: linha %', row_to_json(c);
  end if;
  raise notice 'OK: contador 6, 2x, bonus 300';
end $$;

\echo '=== 8) evento repetido nao conta acao ==='
select amount as deve_ser_0 from public.add_xp(auth.uid(), 'quest', 'f1', 0);
do $$ begin
  if (select actions_count from public.user_combos where user_id = auth.uid()) <> 6 then raise exception 'FALHOU'; end if;
  raise notice 'OK';
end $$;

\echo '=== 9) sem linha previa o banco cria; multiplicador forjado antes e ignorado ==='
reset role;
delete from public.user_combos;
insert into public.user_combos (user_id, combo_date, max_multiplier_reached)
values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', :'hoje', 2.0);
set role authenticated;
do $$ declare v integer; begin
  select amount into v from public.add_xp(auth.uid(), 'quest', 'f7', 0);
  if v <> 100 then raise exception 'FALHOU: multiplicador forjado valeu (%)', v; end if;
  raise notice 'OK: forjado ignorado';
end $$;
reset role;
delete from public.user_combos;
set role authenticated;
select amount as deve_ser_100 from public.add_xp(auth.uid(), 'quest', 'f8', 0);
reset role;
select count(*) as linhas, bool_and(combo_date = :'hoje') as no_dia_do_front from public.user_combos;
do $$ begin
  if (select count(*) from public.user_combos where actions_count = 1) <> 1 then raise exception 'FALHOU: nao criou a linha'; end if;
  raise notice 'OK: linha criada pelo banco';
end $$;

\else

\echo '=== CONTROLE (sem a migration) ==='
insert into public.user_combos (user_id, combo_date) values (auth.uid(), current_date);
do $$ declare v integer; r integer[] := '{}'; begin
  for n in 1..5 loop
    select amount into v from public.add_xp(auth.uid(), 'quest', 'f' || n, 0);
    r := r || v;
  end loop;
  if r <> array[100, 100, 100, 100, 100] then raise exception 'CONTROLE FALHOU: %', r; end if;
  raise notice 'CONTROLE: sem a migration 5 acoes seguem em 1x %', r;
end $$;
update public.user_combos set max_multiplier_reached = 2.0 where user_id = auth.uid();
do $$ declare v integer; begin
  select amount into v from public.add_xp(auth.uid(), 'quest', 'f6', 0);
  if v <> 200 then raise exception 'CONTROLE FALHOU: %', v; end if;
  raise notice 'CONTROLE: furo confirmado, multiplicador gravado pelo cliente paga %', v;
end $$;
do $$ declare v integer; begin
  select amount into v from public.add_xp(auth.uid(), 'quest', 'f7', 100000);
  if v <> 300 then raise exception 'CONTROLE FALHOU: %', v; end if;
  raise notice 'CONTROLE: p_bonus do cliente soma por cima (%)', v;
end $$;
reset role;

\endif

\echo '=== TODOS OS CASOS PASSARAM ==='
