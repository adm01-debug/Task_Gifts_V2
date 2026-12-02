\set ON_ERROR_STOP on
\pset pager off

insert into public.learning_trails (id) values ('11111111-1111-1111-1111-111111111111'::uuid);
insert into public.trail_modules (id, trail_id) values
  ('aaaa1111-1111-1111-1111-111111111111'::uuid, '11111111-1111-1111-1111-111111111111'::uuid),
  ('aaaa2222-2222-2222-2222-222222222222'::uuid, '11111111-1111-1111-1111-111111111111'::uuid),
  ('aaaa3333-3333-3333-3333-333333333333'::uuid, '11111111-1111-1111-1111-111111111111'::uuid),
  ('aaaa4444-4444-4444-4444-444444444444'::uuid, '11111111-1111-1111-1111-111111111111'::uuid);

\echo '=== 1) INSERT mentindo 100% com ZERO modulos feitos -> trigger grava 0 ==='
insert into public.trail_enrollments (user_id, trail_id, progress_percent, completed_at)
values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'::uuid, '11111111-1111-1111-1111-111111111111'::uuid, 100, now());
select progress_percent as deve_ser_0, completed_at as deve_ser_null
  from public.trail_enrollments where user_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'::uuid;
do $$ declare v integer; d timestamptz; begin
  select progress_percent, completed_at into v, d from public.trail_enrollments
   where user_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'::uuid;
  if v <> 0 or d is not null then raise exception 'FALHOU: aceitou 100%% do cliente (pct=%, completed=%)', v, d; end if;
  raise notice 'OK: 100%% do cliente virou 0 e completed_at nulo';
end $$;

\echo '=== 2) 1 de 4 modulos feitos -> UPDATE com 100% vira 25% ==='
insert into public.module_progress (user_id, module_id, completed_at)
values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'::uuid, 'aaaa1111-1111-1111-1111-111111111111'::uuid, now());
update public.trail_enrollments set progress_percent = 100, completed_at = now()
 where user_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'::uuid;
do $$ declare v integer; begin
  select progress_percent into v from public.trail_enrollments
   where user_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'::uuid;
  if v <> 25 then raise exception 'FALHOU: esperava 25%%, veio %', v; end if;
  raise notice 'OK: 1 de 4 modulos = 25%%, nao os 100%% enviados';
end $$;

\echo '=== 3) modulo APENAS iniciado (completed_at nulo) nao conta ==='
insert into public.module_progress (user_id, module_id, completed_at)
values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'::uuid, 'aaaa2222-2222-2222-2222-222222222222'::uuid, null);
update public.trail_enrollments set progress_percent = 0
 where user_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'::uuid;
do $$ declare v integer; begin
  select progress_percent into v from public.trail_enrollments
   where user_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'::uuid;
  if v <> 25 then raise exception 'FALHOU: modulo sem completed_at contou (pct=%)', v; end if;
  raise notice 'OK: modulo iniciado e nao concluido nao conta';
end $$;

\echo '=== 4) todos os 4 concluidos -> 100% e completed_at preenchido ==='
update public.module_progress set completed_at = now() where completed_at is null;
insert into public.module_progress (user_id, module_id, completed_at) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'::uuid, 'aaaa3333-3333-3333-3333-333333333333'::uuid, now()),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'::uuid, 'aaaa4444-4444-4444-4444-444444444444'::uuid, now());
update public.trail_enrollments set progress_percent = 0
 where user_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'::uuid;
do $$ declare v integer; d timestamptz; begin
  select progress_percent, completed_at into v, d from public.trail_enrollments
   where user_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'::uuid;
  if v <> 100 or d is null then raise exception 'FALHOU: esperava 100%% concluido, veio pct=% completed=%', v, d; end if;
  raise notice 'OK: 4 de 4 = 100%% com completed_at preenchido';
end $$;

\echo '=== 5) a data de conclusao NAO muda a cada write ==='
do $$ declare d1 timestamptz; d2 timestamptz; begin
  select completed_at into d1 from public.trail_enrollments
   where user_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'::uuid;
  perform pg_sleep(0.05);
  update public.trail_enrollments set progress_percent = 50
   where user_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'::uuid;
  select completed_at into d2 from public.trail_enrollments
   where user_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'::uuid;
  if d1 <> d2 then raise exception 'FALHOU: completed_at mudou de % para %', d1, d2; end if;
  raise notice 'OK: completed_at preservado entre writes';
end $$;

\echo '=== 6) desfazer um modulo volta a trilha para 75% e limpa completed_at ==='
delete from public.module_progress
 where module_id = 'aaaa4444-4444-4444-4444-444444444444'::uuid;
update public.trail_enrollments set progress_percent = 100
 where user_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'::uuid;
do $$ declare v integer; d timestamptz; begin
  select progress_percent, completed_at into v, d from public.trail_enrollments
   where user_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'::uuid;
  if v <> 75 or d is not null then raise exception 'FALHOU: esperava 75%% sem conclusao, veio pct=% completed=%', v, d; end if;
  raise notice 'OK: voltou para 75%% e limpou completed_at';
end $$;

\echo '=== 7) trilha SEM modulos nao fica 100% por divisao vazia ==='
insert into public.learning_trails (id) values ('22222222-2222-2222-2222-222222222222'::uuid);
insert into public.trail_enrollments (user_id, trail_id, progress_percent)
values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'::uuid, '22222222-2222-2222-2222-222222222222'::uuid, 100);
do $$ declare v integer; begin
  select progress_percent into v from public.trail_enrollments
   where user_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'::uuid;
  if v <> 0 then raise exception 'FALHOU: trilha sem modulos marcou %', v; end if;
  raise notice 'OK: trilha sem modulos fica em 0%%';
end $$;

\echo '=== TODOS OS CASOS PASSARAM ==='
