\set ON_ERROR_STOP on
\pset pager off

\echo '=== 1) indice unico foi criado ==='
select indexname from pg_indexes
 where schemaname = 'public' and indexname = 'attendance_records_usuario_dia_uniq';

\echo '=== 2) primeira batida do dia passa ==='
insert into public.attendance_records (user_id, check_in)
values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'::uuid, '2026-12-02T12:00:00Z');

\echo '=== 3) segunda batida no MESMO dia de Sao Paulo e barrada ==='
do $$ begin
  insert into public.attendance_records (user_id, check_in)
  values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'::uuid, '2026-12-02T18:00:00Z');
  raise exception 'FALHOU: aceitou segunda batida no mesmo dia';
exception when unique_violation then raise notice 'OK: segunda batida do dia barrada pelo indice';
end $$;

\echo '=== 4) 02/12 23h30 UTC ainda e 02/12 em Sao Paulo (20h30) -> barrada ==='
do $$ begin
  insert into public.attendance_records (user_id, check_in)
  values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'::uuid, '2026-12-02T23:30:00Z');
  raise exception 'FALHOU: tratou 23h30 UTC como outro dia';
exception when unique_violation then raise notice 'OK: 23h30 UTC conta como o mesmo dia local';
end $$;

\echo '=== 5) 03/12 02h00 UTC e 02/12 23h00 em Sao Paulo -> AINDA o mesmo dia ==='
do $$ begin
  insert into public.attendance_records (user_id, check_in)
  values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'::uuid, '2026-12-03T02:00:00Z');
  raise exception 'FALHOU: 03/12 02h UTC virou dia novo (erro de 3 horas)';
exception when unique_violation then raise notice 'OK: 03/12 02h UTC ainda e 02/12 local';
end $$;

\echo '=== 6) 03/12 12h UTC e dia novo em Sao Paulo -> passa ==='
insert into public.attendance_records (user_id, check_in)
values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'::uuid, '2026-12-03T12:00:00Z');

\echo '=== 7) outro usuario no mesmo dia passa ==='
insert into public.attendance_records (user_id, check_in)
values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'::uuid, '2026-12-02T12:00:00Z');

select user_id, count(*) as batidas from public.attendance_records group by user_id order by 1;

\echo '=== TODOS OS CASOS PASSARAM ==='
