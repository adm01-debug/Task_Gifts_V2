\set ON_ERROR_STOP on
\pset pager off

set role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', false);

\echo '=== 1) INSERT direto em kudos e recusado ==='
do $$ begin
  insert into public.kudos (from_user_id, to_user_id, message)
  values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'por fora');
  raise exception 'FALHOU: INSERT direto passou';
exception when insufficient_privilege then raise notice 'OK: INSERT direto recusado';
end $$;

\echo '=== 2) a RPC continua enviando e creditando ==='
do $$ declare r record; begin
  select * into r from public.give_kudos('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'bom trabalho');
  if r.kudos_id is null or r.enviados_hoje <> 1 or r.xp_creditado <> 10 then
    raise exception 'FALHOU: RPC devolveu %', r;
  end if;
  raise notice 'OK: RPC grava como authenticated';
end $$;

\echo '=== 3) limite semanal por par segue valendo ==='
select enviados_hoje from public.give_kudos('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'de novo');
do $$ begin
  perform public.give_kudos('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'terceiro');
  raise exception 'FALHOU: passou do limite';
exception when sqlstate '22023' then raise notice 'OK: terceiro recusado';
end $$;

\echo '=== 4) ler e apagar o proprio kudo continuam funcionando ==='
do $$ declare n int; begin
  select count(*) into n from public.kudos;
  if n <> 2 then raise exception 'FALHOU: esperava ver 2 kudos, viu %', n; end if;
  delete from public.kudos where message = 'de novo';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'FALHOU: delete afetou %', n; end if;
  raise notice 'OK: SELECT e DELETE intactos';
end $$;

reset role;
\echo '=== 5) a policy de INSERT saiu e anon tambem nao grava ==='
do $$ begin
  if exists (select 1 from pg_policies where tablename = 'kudos' and cmd = 'INSERT') then
    raise exception 'FALHOU: ainda ha policy de INSERT';
  end if;
  if has_table_privilege('authenticated', 'public.kudos', 'INSERT')
     or has_table_privilege('anon', 'public.kudos', 'INSERT') then
    raise exception 'FALHOU: privilegio de INSERT sobrou';
  end if;
  raise notice 'OK: sem policy e sem privilegio';
end $$;

\echo '=== TODOS OS CASOS PASSARAM ==='
