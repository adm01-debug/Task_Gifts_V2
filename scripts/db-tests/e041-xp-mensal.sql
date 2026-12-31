-- E041 (OBS-E01-01 e OBS-E01-04): XP mensal do relatorio executivo e o XP
-- ganho no mes (economy_grants), nao o saldo atual de profiles.xp; as datas
-- sao de Brasilia; e o painel de quiz por categoria aceita gestor.
\set ON_ERROR_STOP on
begin;
set local search_path to public;
insert into profiles(id, xp) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 9999) on conflict (id) do nothing;

do $$
declare
  mes jsonb;
  n int;
begin
  if (select count(*) from economy_grants) <> 0 then
    raise exception 'falhou: o cenario comecou com lancamentos de economia';
  end if;
  select count(*) into n from jsonb_array_elements(public.get_monthly_trends());
  if n <> 6 then
    raise exception 'falhou: esperava 6 meses na serie, veio %', n;
  end if;
  -- mes corrente sem nenhum lancamento de XP
  select elem into mes from jsonb_array_elements(public.get_monthly_trends()) elem
  where (elem->>'monthFull') = to_char((now() at time zone 'America/Sao_Paulo')::date, 'YYYY-MM');
  if (mes->>'totalXp')::numeric <> 0 then
    raise exception 'falhou: sem lancamento no mes, totalXp deveria ser 0, veio % (saldo do perfil nao pode virar XP do mes)', mes->>'totalXp';
  end if;
  -- so moedas no mes nao viram XP
  insert into economy_grants(user_id, kind, source_id, credit, amount, created_at)
  values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'compra', 'p-x', 'coins', 500, now());
  select elem into mes from jsonb_array_elements(public.get_monthly_trends()) elem
  where (elem->>'monthFull') = to_char((now() at time zone 'America/Sao_Paulo')::date, 'YYYY-MM');
  if (mes->>'totalXp')::numeric <> 0 then
    raise exception 'falhou: coins nao podem virar totalXp, veio %', mes->>'totalXp';
  end if;
  raise notice 'ok: coins nao viram XP';
  -- XP de verdade no mes corrente: 40 + 60 = 100, exatamente a soma dos lancamentos
  insert into economy_grants(user_id, kind, source_id, credit, amount, created_at)
  values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'trilha', 'p-3', 'xp', 40, now()),
         ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'trilha', 'p-4', 'xp', 60, now());
  select elem into mes from jsonb_array_elements(public.get_monthly_trends()) elem
  where (elem->>'monthFull') = to_char((now() at time zone 'America/Sao_Paulo')::date, 'YYYY-MM');
  if (mes->>'totalXp')::numeric <> 100 then
    raise exception 'falhou: XP ganho no mes corrente deveria somar 100, veio %', mes->>'totalXp';
  end if;
  raise notice 'ok: totalXp do mes corrente soma exatamente os lancamentos de XP (100)';
  -- 22h de 31/12 de Brasilia = 01h de 01/01 em UTC. Mudo o fuso da sessao para
  -- UTC (o caso real) e confiro que o corte continua sendo o de Brasilia.
  perform set_config('TimeZone', 'UTC', true);
  if public.data_local('2025-12-31 22:00:00-03'::timestamptz) <> date '2025-12-31' then
    raise exception 'falhou: data_local tem de dar o dia de Brasilia (31/12), veio %',
      public.data_local('2025-12-31 22:00:00-03'::timestamptz);
  end if;
  if public.data_local('2026-01-01 22:00:00-03'::timestamptz) <> date '2026-01-01' then
    raise exception 'falhou: data_local errou o dia de 01/01 a noite';
  end if;
  raise notice 'ok: data_local devolve o dia de calendario de Brasilia';
  if (select count(*) from economy_grants) <> 3 then
    raise exception 'falhou: o cenario deveria ter 3 lancamentos antes do teste de fuso';
  end if;
  -- Um lancamento de XP as 22h do ultimo dia do mes passado (em UTC isso ja
  -- e o dia 1 do mes corrente) tem de ficar no MES PASSADO, nao no corrente.
  declare
    v_dia22 timestamptz := ((date_trunc('month', (now() at time zone 'America/Sao_Paulo')::date) - interval '1 day')::date::text || ' 22:00:00-03')::timestamptz;
    v_mes_passado text := to_char((now() at time zone 'America/Sao_Paulo')::date - interval '1 month', 'YYYY-MM');
    v_mes_corrente text := to_char((now() at time zone 'America/Sao_Paulo')::date, 'YYYY-MM');
  begin
  insert into economy_grants(user_id, kind, source_id, credit, amount, created_at)
  values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'trilha', 'p-1', 'xp', 40, v_dia22);
  select elem into mes from jsonb_array_elements(public.get_monthly_trends()) elem
  where (elem->>'monthFull') = v_mes_passado;
  if mes is null then
    raise exception 'falhou: nao achei o mes passado (%) na serie', v_mes_passado;
  end if;
  if (mes->>'totalXp')::numeric <> 40 then
    raise exception 'falhou: o XP de 31/12 as 22h de Brasilia pertence a dezembro (40), veio %', mes->>'totalXp';
  end if;
  select elem into mes from jsonb_array_elements(public.get_monthly_trends()) elem
  where (elem->>'monthFull') = v_mes_corrente;
  if (mes->>'totalXp')::numeric <> 100 then
    raise exception 'falhou: o XP do ultimo dia do mes passado as 22h de Brasilia nao pode contar no mes corrente, veio %', mes->>'totalXp';
  end if;
  raise notice 'ok: XP do ultimo dia do mes passado as 22h de Brasilia fica no mes passado e nao invade o corrente';
  end;
  -- O mes corrente fica com os 100 XP de agora (os 40 de 31/12 sao de dezembro).
  select elem into mes from jsonb_array_elements(public.get_monthly_trends()) elem
  where (elem->>'monthFull') = to_char((now() at time zone 'America/Sao_Paulo')::date, 'YYYY-MM');
  if (mes->>'totalXp')::numeric <> 100 then
    raise exception 'falhou: o mes corrente deveria ter so os 100 XP deste mes, veio %', mes->>'totalXp';
  end if;
  raise notice 'ok: totalXp e o XP ganho no mes (saldo de profiles.xp nao vira serie historica)';
  raise notice 'ok: corte de mes/dia e o de Brasilia (22h de 31/12 fica em dezembro)';
end $$;

-- OBS-E01-04: o gestor entra no painel de quiz por categoria; quem nao e gestor nem admin nao.
\set ON_ERROR_STOP off
do $$
declare
  v_gestor uuid := '11111111-1111-1111-1111-111111111111';
  v_colab  uuid := '22222222-2222-2222-2222-222222222222';
  v_admin  uuid := '33333333-3333-3333-3333-333333333333';
  v_err text;
  v_ok boolean := false;
begin
  perform set_config('request.jwt.claim.roles',
    v_gestor || ':manager,' || v_colab || ':employee,' || v_admin || ':admin', false);
  perform set_config('request.jwt.claim.sub', v_gestor::text, false);
  begin
    perform public.get_quiz_category_stats();
    v_ok := true;
  exception when others then
    v_err := sqlerrm;
  end;
  if not v_ok then
    raise exception 'falhou: gestor deveria ver o painel de quiz por categoria (erro: %)', v_err;
  end if;
  raise notice 'ok: gestor (manager) executa get_quiz_category_stats';
  perform set_config('request.jwt.claim.sub', v_colab::text, false);
  v_ok := false;
  begin
    perform public.get_quiz_category_stats();
    v_ok := true;
  exception when others then
    v_err := sqlerrm;
  end;
  if v_ok then
    raise exception 'falhou: colaborador comum nao pode ver get_quiz_category_stats';
  end if;
  raise notice 'ok: colaborador comum recusado no painel de quiz (42501)';
end $$;
\set ON_ERROR_STOP on
rollback;
