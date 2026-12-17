-- Desafios semanais: o avanco sai definitivamente do navegador.
--
-- O estado anterior (migration 20261256000000) fechou a porta do cliente
-- revogando `advance_challenge` de `authenticated`, mas nenhum produtor no
-- servidor tomou o lugar: `user_challenges` nunca avancava e o premio
-- (`add_xp`/`add_coins` com fato `user_challenges.completed_at`) nunca saia.
-- Resultado pratico: o cartao "Desafios da semana" do painel mostrava sempre
-- 0/N e XP ganho 0. Esta migration liga o produtor que faltava: trigger nas
-- tabelas de origem de cada tipo de desafio.
--
-- Regras mantidas do desenho original:
--  * um incremento por evento, no primeiro desafio ativo e incompleto do tipo
--    (mesmo contrato de `advance_challenge`);
--  * premio so quando a meta e atingida, e sempre pelo fato
--    (`add_xp`/`add_coins` conferem `user_challenges.completed_at` e travam
--    repeticao), nunca por valor mandado pelo cliente;
--  * nenhuma tabela nova, nenhum dado reescrito.

create or replace function public.avancar_desafio_do_usuario(
  p_user uuid,
  p_type text,
  p_increment integer default 1
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_linha public.user_challenges;
  v_xp integer := 0;
  v_coins integer := 0;
  v_antigo integer := 0;
begin
  if p_user is null or p_type is null or coalesce(p_increment, 0) <= 0 then
    return jsonb_build_object('success', false, 'reason', 'parametros_invalidos');
  end if;

  select * into v_linha
    from public.user_challenges uc
   where uc.user_id = p_user
     and uc.type = p_type
     and uc.is_active
     and uc.expires_at > now()
     and coalesce(uc.current, 0) < uc.target
   order by uc.created_at, uc.id
   limit 1;

  if v_linha.id is null then
    return jsonb_build_object('success', true, 'challenge', null, 'completed', false);
  end if;

  v_antigo := coalesce(v_linha.current, 0);

  update public.user_challenges
     set current = least(target, coalesce(current, 0) + p_increment),
         completed_at = case
           when coalesce(current, 0) + p_increment >= target and completed_at is null then now()
           else completed_at
         end,
         is_active = case
           when coalesce(current, 0) + p_increment >= target then false
           else is_active
         end
   where id = v_linha.id
  returning * into v_linha;

  if v_linha.completed_at is not null and v_antigo < v_linha.target then
    select amount into v_xp from public.add_xp(p_user, 'challenge', v_linha.id::text, 0);
    select coins into v_coins from public.add_coins(p_user, 'challenge', v_linha.id::text);
  end if;

  return jsonb_build_object(
    'success', true,
    'challenge', to_jsonb(v_linha),
    'completed', v_linha.completed_at is not null,
    'xp', coalesce(v_xp, 0),
    'coins', coalesce(v_coins, 0)
  );
end;
$function$;

-- Trigger generico: TG_ARGV = [tipo do desafio, coluna com o usuario].
-- Le a coluna via `to_jsonb(NEW)` para nao precisar de SQL dinamico por tabela.
create or replace function public.tg_desafio_semanal()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_user uuid;
  v_type text := TG_ARGV[0];
  v_col text := TG_ARGV[1];
begin
  begin
    v_user := nullif(to_jsonb(NEW) ->> v_col, '')::uuid;
  exception when others then
    return null;
  end;

  if v_user is null then
    return null;
  end if;

  perform public.avancar_desafio_do_usuario(v_user, v_type, 1);
  return null;
end;
$function$;

-- Feedback: a resposta nao guarda quem respondeu; o dono e o `from_user_id`
-- do pedido de feedback.
create or replace function public.tg_desafio_feedback()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_user uuid;
begin
  select fr.from_user_id into v_user
    from public.feedback_requests fr
   where fr.id = NEW.request_id;

  if v_user is not null then
    perform public.avancar_desafio_do_usuario(v_user, 'feedback', 1);
  end if;

  return null;
end;
$function$;

-- Liga os produtores. Cada bloco e guardado por `to_regclass` para a migration
-- ser segura em ambiente onde alguma tabela ainda nao exista.
do $bloco$
begin
  -- kudos: quem deu o kudo
  if to_regclass('public.kudos') is not null
     and not exists (select 1 from pg_trigger where tgname = 'trg_desafio_kudos') then
    create trigger trg_desafio_kudos
      after insert on public.kudos
      for each row execute function public.tg_desafio_semanal('kudos', 'from_user_id');
  end if;

  -- learning: modulo concluido. Cobre as duas formas reais de conclusao:
  -- UPDATE em linha ja existente e INSERT com `completed_at` preenchido
  -- (importacao de progresso, modulo de conclusao imediata).
  if to_regclass('public.module_progress') is not null
     and not exists (select 1 from pg_trigger where tgname = 'trg_desafio_learning') then
    create trigger trg_desafio_learning
      after update on public.module_progress
      for each row
      when (old.completed_at is null and new.completed_at is not null)
      execute function public.tg_desafio_semanal('learning', 'user_id');
  end if;

  if to_regclass('public.module_progress') is not null
     and not exists (select 1 from pg_trigger where tgname = 'trg_desafio_learning_insert') then
    create trigger trg_desafio_learning_insert
      after insert on public.module_progress
      for each row
      when (new.completed_at is not null)
      execute function public.tg_desafio_semanal('learning', 'user_id');
  end if;

  -- checkin e streak: dia pontual novo no streak de presenca
  if to_regclass('public.attendance_streaks') is not null
     and not exists (select 1 from pg_trigger where tgname = 'trg_desafio_checkin') then
    create trigger trg_desafio_checkin
      after update on public.attendance_streaks
      for each row
      when (coalesce(new.current_streak, 0) > coalesce(old.current_streak, 0))
      execute function public.tg_desafio_semanal('checkin', 'user_id');
  end if;

  if to_regclass('public.attendance_streaks') is not null
     and not exists (select 1 from pg_trigger where tgname = 'trg_desafio_streak') then
    create trigger trg_desafio_streak
      after update on public.attendance_streaks
      for each row
      when (coalesce(new.current_streak, 0) > coalesce(old.current_streak, 0))
      execute function public.tg_desafio_semanal('streak', 'user_id');
  end if;

  -- streak comecando ja com dias: INSERT direto no streak
  if to_regclass('public.attendance_streaks') is not null
     and not exists (select 1 from pg_trigger where tgname = 'trg_desafio_checkin_insert') then
    create trigger trg_desafio_checkin_insert
      after insert on public.attendance_streaks
      for each row
      when (coalesce(new.current_streak, 0) > 0)
      execute function public.tg_desafio_semanal('checkin', 'user_id');
  end if;

  if to_regclass('public.attendance_streaks') is not null
     and not exists (select 1 from pg_trigger where tgname = 'trg_desafio_streak_insert') then
    create trigger trg_desafio_streak_insert
      after insert on public.attendance_streaks
      for each row
      when (coalesce(new.current_streak, 0) > 0)
      execute function public.tg_desafio_semanal('streak', 'user_id');
  end if;

  -- pdi: check-in de PDI registrado
  if to_regclass('public.pdi_checkins') is not null
     and not exists (select 1 from pg_trigger where tgname = 'trg_desafio_pdi') then
    create trigger trg_desafio_pdi
      after insert on public.pdi_checkins
      for each row execute function public.tg_desafio_semanal('pdi', 'created_by');
  end if;

  -- goal: progresso de OKR atualizado
  if to_regclass('public.goal_updates') is not null
     and not exists (select 1 from pg_trigger where tgname = 'trg_desafio_goal') then
    create trigger trg_desafio_goal
      after insert on public.goal_updates
      for each row execute function public.tg_desafio_semanal('goal', 'user_id');
  end if;

  -- feedback: resposta de feedback enviada
  if to_regclass('public.feedback_responses') is not null
     and not exists (select 1 from pg_trigger where tgname = 'trg_desafio_feedback') then
    create trigger trg_desafio_feedback
      after insert on public.feedback_responses
      for each row execute function public.tg_desafio_feedback();
  end if;
end;
$bloco$;

-- Superficie de execucao: os tres utilitarios sao de servidor. Em producao o
-- revoke de 20261256000000 nao estava em vigor (ACL com `authenticated=X`),
-- entao ele e reaplicado aqui de forma idempotente.
revoke execute on function public.avancar_desafio_do_usuario(uuid, text, integer) from public, anon, authenticated;
revoke execute on function public.advance_challenge(text, integer) from public, anon, authenticated;
revoke execute on function public.reset_weekly_challenges() from public, anon, authenticated;
revoke execute on function public.tg_desafio_semanal() from public, anon, authenticated;
revoke execute on function public.tg_desafio_feedback() from public, anon, authenticated;

grant execute on function public.avancar_desafio_do_usuario(uuid, text, integer) to service_role;
grant execute on function public.advance_challenge(text, integer) to service_role;
grant execute on function public.reset_weekly_challenges() to service_role;

comment on function public.avancar_desafio_do_usuario(uuid, text, integer) is
  'Avanca o primeiro desafio semanal ativo e incompleto do tipo e paga o premio pelo fato. Chamada pelos triggers de origem; nao e RPC de cliente.';