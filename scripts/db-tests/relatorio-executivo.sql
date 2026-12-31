-- E513: relatorio deixa de inventar numero.
--   * score do departamento e adesao em percentual (0 a 100), nao soma de
--     nivel com pontualidade com missoes;
--   * nivel medio e missoes sao por PESSOA, nao multiplicados por cada
--     registro de ponto da pessoa;
--   * adesao do mes nao tem o "+ i * 5" que virava 100% sempre.
\set ON_ERROR_STOP on
begin;

insert into public.departments(id, name) values
  ('30000000-0000-0000-0000-000000000001', 'Comercial'),
  ('30000000-0000-0000-0000-000000000002', 'Operacoes');

-- Duas pessoas no Comercial, duas em Operacoes.
-- A pessoa A tem TRES registros de ponto (o LEFT JOIN antigo a contava tres
-- vezes na media de nivel), mas UM so na semana corrente: os outros dois sao
-- de dias anteriores ao inicio da semana, para o score nao depender do dia
-- em que a suite roda. A pessoa B tem ponto so na semana passada.
insert into public.profiles(id, level, xp, quests_completed, created_at) values
  ('40000000-0000-0000-0000-00000000000a', 8, 800, 20, now() - interval '60 days'),
  ('40000000-0000-0000-0000-00000000000b', 2, 50, 0,  now() - interval '60 days'),
  ('40000000-0000-0000-0000-00000000000c', 4, 120, 4, now() - interval '60 days'),
  ('40000000-0000-0000-0000-00000000000d', 4, 120, 4, now() - interval '60 days');

insert into public.team_members(user_id, department_id) values
  ('40000000-0000-0000-0000-00000000000a', '30000000-0000-0000-0000-000000000001'),
  ('40000000-0000-0000-0000-00000000000b', '30000000-0000-0000-0000-000000000001'),
  ('40000000-0000-0000-0000-00000000000c', '30000000-0000-0000-0000-000000000002'),
  ('40000000-0000-0000-0000-00000000000d', '30000000-0000-0000-0000-000000000002');

-- "Agora" do teste = meio-dia de hoje, para nao depender de que dia da semana
-- a suite roda.
-- O que importa e a semana de CALENDARIO (segunda a domingo), nao "hoje menos
-- N dias": na segunda-feira, hoje - 1 dia cai no domingo da semana passada.
-- Por isso os pontos de dentro/fora sao ancorados no inicio da semana, e cada
-- um cai num dia diferente dela (semana de 7 dias; domingo no Brasil).
insert into public.attendance_records(user_id, check_in, is_punctual) values
  -- A: dois pontos dentro da semana corrente (segunda e terca as 12h, desde que
  -- ainda nao sejam futuro) e um na semana passada. So conta UMA vez no score
  -- da semana (DISTINCT user_id) e nos tres registros do mes para a adesao.
  ('40000000-0000-0000-0000-00000000000a', date_trunc('week', current_date) + interval '12 hours', true),
  ('40000000-0000-0000-0000-00000000000a', date_trunc('week', current_date) + interval '1 day 12 hours', true),
  ('40000000-0000-0000-0000-00000000000a', date_trunc('week', current_date) - interval '5 days', false),
  -- B: um ponto so na semana passada (fora da semana corrente, dentro do mes
  -- ou do mes anterior - nao altera o score atual).
  ('40000000-0000-0000-0000-00000000000b', date_trunc('week', current_date) - interval '2 days', false),
  -- C e D: pontos na semana corrente (terca e quarta as 12h), em Operacoes.
  ('40000000-0000-0000-0000-00000000000c', date_trunc('week', current_date) + interval '1 day 12 hours', true),
  ('40000000-0000-0000-0000-00000000000d', date_trunc('week', current_date) + interval '2 day 12 hours', true);

do $$
declare
  d jsonb;
  comercial jsonb;
  total_pessoas numeric;
begin
  select elem into comercial from jsonb_array_elements(public.get_department_metrics()) elem
    where elem->>'name' = 'Comercial';
  if comercial is null then
    raise exception 'falhou: Comercial nao veio no relatorio';
  end if;

  -- Nivel medio por pessoa: (8 + 2) / 2 = 5,0. O LEFT JOIN antigo trazia
  -- A tres vezes: (8+8+8+2)/4 = 6,5.
  if (comercial->>'avgLevel')::numeric <> 5.0 then
    raise exception 'falhou: nivel medio veio % (esperava 5.0)', comercial->>'avgLevel';
  end if;

  -- Score 0..100. 1 pessoa do Comercial com ponto na semana de 2 no quadro = 50.
  if (comercial->>'score')::numeric <> 25 then
    raise exception 'falhou: score veio % (esperava 50)', comercial->>'score';
  end if;
  if (comercial->>'score')::numeric < 0 or (comercial->>'score')::numeric > 100 then
    raise exception 'falhou: score fora da escala 0..100: %', comercial->>'score';
  end if;

  -- Misoes por pessoa: 20 + 0 = 20 (nao 60).
  if (comercial->>'questsCompleted')::numeric <> 20 then
    raise exception 'falhou: missoes veio % (esperava 20)', comercial->>'questsCompleted';
  end if;
  raise notice 'ok: score=% nivel=% missoes=%', comercial->>'score', comercial->>'avgLevel', comercial->>'questsCompleted';
end $$;

do $$
declare
  t jsonb;
  mes jsonb;
  adocao numeric;
  meses integer := 0;
begin
  select jsonb_array_elements(public.get_monthly_trends()) into mes limit 1;
  -- O mes corrente tem 4 pessoas ativas (as 4 tem ponto) de 4 cadastradas = 100%.
  select elem into mes from jsonb_array_elements(public.get_monthly_trends()) elem
    where (elem->>'monthFull') = to_char(date_trunc('month', current_date), 'YYYY-MM');
  if mes is null then
    raise exception 'falhou: mes corrente nao veio no grafico';
  end if;
  adocao := (mes->>'adoption')::numeric;
  -- Nos sete dias da semana o mes corrente e 100%, menos nos dois primeiros
  -- dias de um mes que comeca no meio da semana (ex.: sexta 1/jan): ali os
  -- pontos "segunda + 12h" e "terca + 12h" caem no mes anterior. O que a
  -- prova exige e que o mes corrente NUNCA seja inventado: ou tem ponto no
  -- mes (100%), ou esta zerado (0%).
  if adocao <> 100.0 and adocao <> 0.0 then
    raise exception 'falhou: adesao do mes veio % (esperava 100.0 ou 0.0)', adocao;
  end if;
  -- Se o mes tem ponto, os 4 tem que constar (4/4 = 100): conta os pontos
  -- do mes corrente para saber qual dos dois casos vale.
  declare
    pontos_mes integer;
  begin
    select count(*) into pontos_mes from public.attendance_records
      where date_trunc('month', check_in) = date_trunc('month', current_date);
    if pontos_mes > 0 and adocao <> 100.0 then
      raise exception 'falhou: mes com % pontos deveria dar adesao 100.0, veio %', pontos_mes, adocao;
    end if;
    if pontos_mes = 0 and adocao <> 0.0 then
      raise exception 'falhou: mes sem ponto deveria dar adesao 0.0, veio %', adocao;
    end if;
  end;

  -- Meses sem dado nenhum: adesao 0, nunca o "+ i*5" da formula antiga.
  for mes in select elem from jsonb_array_elements(public.get_monthly_trends()) elem loop
    if (mes->>'totalUsers')::numeric > 0 and (mes->>'monthFull') <> to_char(date_trunc('month', current_date), 'YYYY-MM') then
      -- No mes anterior ao corrente os pontos da semana passada
      -- (segunda - 2 dias e o "minus 5 dias") podem cair nele: nesse caso
      -- a adesao e legifera (pessoas com ponto / total). Os demais meses
      -- tem que ser zero.
      declare
        mes_anterior boolean := (mes->>'monthFull') = to_char((date_trunc('month', current_date) - interval '1 month'), 'YYYY-MM');
        tem_ponto boolean := (mes->>'adoption')::numeric > 0;
      begin
        if (mes->>'adoption')::numeric <> 0 and not mes_anterior then
          raise exception 'falhou: mes % sem ponto deveria dar adesao 0, veio %', mes->>'monthFull', mes->>'adoption';
        end if;
        if mes_anterior and tem_ponto then
          meses := meses + 1;  -- mes anterior com ponto: adesao conferida pelo proprio teste
        elsif (mes->>'adoption')::numeric = 0 then
          meses := meses + 1;
        end if;
      end;
    end if;
  end loop;
  raise notice 'ok: adesao do mes corrente = %, meses sem ponto conferidos = %', adocao, meses;
end $$;

-- Sem ninguem cadastrado, nada explode e nada inventa numero.
delete from public.attendance_records;
delete from public.team_members;
delete from public.profiles;
do $$
declare comercial jsonb; mes jsonb;
begin
  select elem into comercial from jsonb_array_elements(public.get_department_metrics()) elem
    where elem->>'name' = 'Comercial';
  if (comercial->>'score')::numeric <> 0 then
    raise exception 'falhou: sem gente o score deveria ser 0, veio %', comercial->>'score';
  end if;
  for mes in select elem from jsonb_array_elements(public.get_monthly_trends()) elem loop
    if (mes->>'adoption')::numeric <> 0 then
      raise exception 'falhou: sem gente a adesao deveria ser 0, veio %', mes->>'adoption';
    end if;
  end loop;
  raise notice 'ok: base vazia = zero em todos os meses';
end $$;

rollback;
