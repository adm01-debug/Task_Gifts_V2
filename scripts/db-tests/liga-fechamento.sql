-- Prova de 20261237070000_fechamento_semanal_de_ligas.sql em Postgres descartavel.
\set ON_ERROR_STOP on

-- Ligas iguais ao seed de producao
insert into public.leagues (name, tier, min_xp_weekly, promotion_slots, demotion_slots) values
  ('Bronze',   1,    0, 15,  0),
  ('Prata',    2,  100, 12, 10),
  ('Ouro',     3,  300, 10, 10),
  ('Platina',  4,  600,  8, 10),
  ('Diamante', 5, 1000,  5,  8),
  ('Mestre',   6, 2000,  0,  5);

-- --- Sessao de nao-admin recusa ---------------------------------------------
insert into public.user_roles (user_id, role)
values ('99999999-9999-9999-9999-999999999999', 'user');

do $$
begin
  perform set_config('request.jwt.claim.sub', '99999999-9999-9999-9999-999999999999', true);
  begin
    perform public.fechar_ciclo_ligas('2026-11-30');
    raise exception 'FALHOU: nao-admin deveria recusar';
  exception when others then
    if sqlerrm not like '%apenas admin%' then raise; end if;
  end;
end $$;

select set_config('request.jwt.claim.sub', '', true);

-- --- Cenario 1: Bronze promove quem bate o minimo da Prata ------------------
-- 3 pessoas no Bronze: 150 XP (bate 100), 100 XP (bate no limite), 99 XP (nao bate).
insert into public.user_leagues (user_id, league_id, week_start, weekly_xp, created_at)
select u.id, l.id, '2026-11-30', u.xp, u.criado
from public.leagues l
cross join (values
  ('11111111-1111-1111-1111-111111111111'::uuid, 150, '2026-11-30 10:00+00'::timestamptz),
  ('22222222-2222-2222-2222-222222222222'::uuid, 100, '2026-11-30 10:01+00'::timestamptz),
  ('33333333-3333-3333-3333-333333333333'::uuid,  99, '2026-11-30 10:02+00'::timestamptz)
) as u(id, xp, criado)
where l.tier = 1;

-- Bronze tem demotion_slots 0: o 99 XP fica no Bronze.
select public.fechar_ciclo_ligas('2026-11-30');

do $$
declare v integer;
begin
  select count(*) into v from public.league_history where change_type = 'promotion'
   and week_date = '2026-11-30';
  if v <> 2 then raise exception 'FALHOU: esperava 2 promocoes no Bronze, veio %', v; end if;

  select count(*) into v from public.league_history where change_type = 'demotion';
  if v <> 0 then raise exception 'FALHOU: Bronze nao rebaixa, veio %', v; end if;

  select count(*) into v from public.user_leagues ul join public.leagues l on l.id = ul.league_id
   where l.tier = 2 and ul.weekly_xp = 0
     and ul.week_start = date_trunc('week', (now() at time zone 'America/Sao_Paulo')::date)::date;
  if v <> 2 then raise exception 'FALHOU: esperava 2 na Prata com semana reiniciada, veio %', v; end if;

  select count(*) into v from public.user_leagues ul join public.leagues l on l.id = ul.league_id
   where ul.user_id = '33333333-3333-3333-3333-333333333333' and l.tier = 1;
  if v <> 1 then raise exception 'FALHOU: quem nao bate o minimo ficou fora do Bronze'; end if;

  -- promoted_at e rank_in_league preenchidos
  select count(*) into v from public.user_leagues
   where promoted_at is not null and rank_in_league is not null;
  if v <> 2 then raise exception 'FALHOU: promoted_at/rank_in_league nao preenchidos (%)', v; end if;
end $$;

-- --- Cenario 2: idempotencia ------------------------------------------------
do $$
declare r record; v integer;
begin
  select * into r from public.fechar_ciclo_ligas('2026-11-30');
  if r.promovidos <> 0 or r.rebaixados <> 0 then
    raise exception 'FALHOU: segunda execucao pagou de novo (% promovidos, % rebaixados)', r.promovidos, r.rebaixados;
  end if;
  select count(*) into v from public.league_history;
  if v <> 2 then raise exception 'FALHOU: historico duplicou (%)', v; end if;
end $$;

-- --- Cenario 3: Ouro promove o topo e rebaixa o fim -------------------------
delete from public.league_history;
delete from public.user_leagues;

-- 12 pessoas: posicoes 1..3 com 700 XP (bate Platina 600), posicoes 4..12 com
-- 200 XP. promotion_slots 10, demotion_slots 10, total 12.
insert into public.user_leagues (user_id, league_id, week_start, weekly_xp, created_at)
select gen_random_uuid(), l.id, '2026-12-07',
       case when n <= 3 then 700 else 200 end,
       '2026-12-07 10:00+00'::timestamptz + (n || ' minutes')::interval
from public.leagues l, generate_series(1, 12) as n
where l.tier = 3;

select public.fechar_ciclo_ligas('2026-12-14');

do $$
declare v integer;
begin
  select count(*) into v from public.league_history
   where change_type = 'promotion' and week_date = '2026-12-14';
  if v <> 3 then raise exception 'FALHOU: esperava 3 promocoes do Ouro, veio %', v; end if;

  -- total 12 > 10 vagas: rebaixa posicoes 3..12, mas 1..3 ja subiram -> 9 descem
  select count(*) into v from public.league_history
   where change_type = 'demotion' and week_date = '2026-12-14';
  if v <> 9 then raise exception 'FALHOU: esperava 9 rebaixamentos do Ouro, veio %', v; end if;

  select count(*) into v from public.league_history h
    join public.leagues destino on destino.id = h.to_league_id
   where h.change_type = 'demotion' and h.week_date = '2026-12-14' and destino.tier <> 2;
  if v <> 0 then raise exception 'FALHOU: rebaixamento do Ouro deveria ir para a Prata'; end if;

  -- ninguem aparece como promovido e rebaixado na mesma semana
  select count(*) into v from public.league_history
   where week_date = '2026-12-14'
     and user_id in (select user_id from public.league_history
                      where change_type = 'demotion' and week_date = '2026-12-14')
     and change_type = 'promotion';
  if v <> 0 then raise exception 'FALHOU: usuario promovido e rebaixado no mesmo ciclo'; end if;
end $$;

-- --- Cenario 4: Mestre nao promove e rebaixa o fim --------------------------
delete from public.league_history;
delete from public.user_leagues;

-- 6 pessoas com XP alto: promotion_slots 0, demotion_slots 5, total 6 > 5.
insert into public.user_leagues (user_id, league_id, week_start, weekly_xp, created_at)
select gen_random_uuid(), l.id, '2026-12-21', 3000 - n, '2026-12-21 10:00+00'::timestamptz + (n || ' minutes')::interval
from public.leagues l, generate_series(1, 6) as n
where l.tier = 6;

select public.fechar_ciclo_ligas('2026-12-28');

do $$
declare v integer;
begin
  select count(*) into v from public.league_history
   where change_type = 'promotion' and week_date = '2026-12-28';
  if v <> 0 then raise exception 'FALHOU: Mestre nao tem liga acima, veio % promocao', v; end if;

  select count(*) into v from public.league_history
   where change_type = 'demotion' and week_date = '2026-12-28';
  if v <> 5 then raise exception 'FALHOU: esperava 5 rebaixamentos do Mestre, veio %', v; end if;
end $$;

-- --- Cenario 5: liga menor que as vagas nao rebaixa ninguem ----------------
delete from public.league_history;
delete from public.user_leagues;

insert into public.user_leagues (user_id, league_id, week_start, weekly_xp, created_at)
select gen_random_uuid(), l.id, '2026-12-28', 10, '2026-12-28 10:00+00'::timestamptz + (n || ' minutes')::interval
from public.leagues l, generate_series(1, 2) as n
where l.tier = 5;

select public.fechar_ciclo_ligas('2027-01-04');

do $$
declare v integer;
begin
  select count(*) into v from public.league_history
   where week_date = '2027-01-04';
  if v <> 0 then raise exception 'FALHOU: liga com 2 pessoas e 8 vagas nao pode mudar ninguem, veio %', v; end if;
end $$;

-- --- Cenario 6: ciclo corrente nao e' fechado antes da hora ----------------
delete from public.league_history;
delete from public.user_leagues;

insert into public.user_leagues (user_id, league_id, week_start, weekly_xp, created_at)
select gen_random_uuid(), l.id,
       date_trunc('week', (now() at time zone 'America/Sao_Paulo')::date)::date, 500, now()
from public.leagues l where l.tier = 1;

do $$
declare v integer; antes integer;
begin
  select count(*) into antes from public.league_history;
  perform public.fechar_ciclo_ligas();  -- sem p_week = fecha a semana passada
  select count(*) into v from public.league_history;
  if v <> antes then raise exception 'FALHOU: ciclo aberto foi fechado antes da hora'; end if;
end $$;

\echo '=== TODOS OS CASOS PASSARAM ==='
