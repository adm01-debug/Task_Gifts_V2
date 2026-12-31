-- E513: "Horas Treinamento/Colaborador" tem de vir da duracao real dos modulos
-- concluidos, e nao de uma constante. Antes a conta era
-- (modulos concluidos * 0.25) -- o 0.25 tratava todo modulo como 15 minutos.
\set ON_ERROR_STOP on
begin;

-- Duas pessoas. A primeira concluiu um modulo de 60 min e outro de 120 min;
-- a segunda concluiu um de 30 min. Total = 210 min = 3,5h para 2 pessoas
-- => media de 1,8h (arredondada a 1 casa).
insert into auth.users(id) values
  ('00000000-0000-0000-0000-000000000001'),
  ('00000000-0000-0000-0000-000000000002');
insert into public.profiles(id, level, xp, quests_completed) values
  ('00000000-0000-0000-0000-000000000001', 6, 100, 3),
  ('00000000-0000-0000-0000-000000000002', 2, 10, 0);

insert into public.learning_trails(id) values ('10000000-0000-0000-0000-000000000000');
insert into public.trail_modules(id, trail_id, duration_minutes) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000000', 60),
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000000', 120),
  ('20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000000', 30),
  -- Modulo iniciado e NAO concluido: nao conta hora.
  ('20000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000000', 600);

insert into public.module_progress(user_id, module_id, completed_at) values
  ('00000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', now()),
  ('00000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000002', now()),
  ('00000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000003', now()),
  ('00000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000004', null);

do $$
declare
  m jsonb := public.get_executive_metrics();
  horas numeric := (m->>'avgTrainingHours')::numeric;
  resposta_antiga numeric := 3 * 0.25 + 1 * 0.25; -- o que a formula ficticia daria
begin
  if horas <> 1.8 then
    raise exception 'falhou: esperava 1.8h (210 min / 60 / 2 pessoas), veio %', horas;
  end if;
  if horas = resposta_antiga then
    raise exception 'falhou: horas = % e igual a conta ficticia', resposta_antiga;
  end if;
  raise notice 'ok: horas de treino = %', horas;
end $$;

-- Sem ninguem concluindo nada, a resposta e zero -- nunca um numero inventado.
delete from public.module_progress;
do $$
declare m jsonb := public.get_executive_metrics();
begin
  if (m->>'avgTrainingHours')::numeric <> 0 then
    raise exception 'falhou: sem conclusao deveria dar 0, veio %', m->>'avgTrainingHours';
  end if;
  raise notice 'ok: sem conclusao = 0';
end $$;

-- Modulo concluido sem duracao cadastrada nao soma hora (COALESCE, nao quebra).
insert into public.module_progress(user_id, module_id, completed_at) values
  ('00000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000003', now());
update public.trail_modules set duration_minutes = null where id = '20000000-0000-0000-0000-000000000003';
do $$
declare m jsonb := public.get_executive_metrics();
begin
  if (m->>'avgTrainingHours')::numeric <> 0 then
    raise exception 'falhou: modulo sem duracao somou hora: %', m->>'avgTrainingHours';
  end if;
  raise notice 'ok: modulo sem duracao nao inventa hora';
end $$;

rollback;
