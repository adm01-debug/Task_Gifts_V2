-- Catalogo inicial de selos, titulos e temas + entrega automatica dos titulos.
--
-- As tabelas `gamification_themes`, `custom_badges` e `custom_titles` nasceram
-- na migration 20251223013914 e ficaram zeradas: a tela de administracao
-- (`BadgesETitulosAdmin`) abria vazia e o colaborador nao tinha o que ver.
-- `user_titles` tambem nao tinha nenhum caminho de concessao — nem trigger,
-- nem funcao — entao `custom_titles.unlock_type` era um campo morto.
--
-- Esta migration entrega as duas pontas:
--   1. um catalogo inicial no mesmo formato das 63 conquistas de
--      `achievements` (XP 50-1000, moedas 25-300), removivel pelo admin;
--   2. a concessao automatica dos titulos com `unlock_type` conhecido:
--      'level' (nivel atingido), 'achievement' (conquista entregue) e
--      'purchase' (compra na loja). 'manual' e 'event' seguem so pelo admin.

-- ---------------------------------------------------------------------------
-- 1. Catalogo inicial
-- ---------------------------------------------------------------------------

insert into public.gamification_themes (id, name, description, icon, color_primary, color_secondary, created_by)
select '00000000-0000-4000-8000-0000000000f1'::uuid,
       'Geral',
       'Identidade padrao dos selos e titulos da empresa.',
       '🎮', '#6366f1', '#8b5cf6',
       coalesce(
         (select p.id from public.profiles p
           where public.has_role(p.id, 'admin')
           order by p.created_at limit 1),
         '00000000-0000-4000-8000-000000000001'::uuid)
 where not exists (select 1 from public.gamification_themes where name = 'Geral');

insert into public.custom_badges (theme_id, name, description, icon, color, rarity, category, xp_reward, coin_reward, order_index)
select t.id, v.name, v.description, v.icon, v.color, v.rarity, v.category, v.xp, v.coins, v.ordem
  from (select id from public.gamification_themes where name = 'Geral' order by created_at limit 1) t
 cross join (values
   ('Bem-vindo a bordo', 'Concluiu o primeiro dia e conheceu o time.', '🎉', '#22d3ee', 'common',    'onboarding',  50,  25, 10),
   ('Time que joga junto', 'Participou de uma atividade com outra area.', '🤝', '#34d399', 'uncommon',  'colaboracao', 100,  50, 20),
   ('Mão na massa', 'Concluiu a primeira entrega de ponta a ponta.',      '🚀', '#f59e0b', 'rare',      'entrega',    200, 100, 30),
   ('Olho no resultado', 'Bateu a meta do trimestre.',                     '🎯', '#ef4444', 'rare',      'resultado',  250, 125, 40),
   ('Mentor do time', 'Acompanhou um colega ate ele concluir a primeira entrega.', '🧭', '#a78bfa', 'epic', 'mentoria', 400, 200, 50),
   ('Guardião da qualidade', 'Apontou e resolveu um problema antes de chegar ao cliente.', '🛡️', '#38bdf8', 'epic', 'qualidade', 400, 200, 60),
   ('Referência do ano', 'Foi reconhecido pela empresa inteira no ano.',    '🏅', '#fbbf24', 'legendary', 'reconhecimento', 1000, 300, 70)
 ) as v(name, description, icon, color, rarity, category, xp, coins, ordem)
 where not exists (select 1 from public.custom_badges where custom_badges.name = v.name);

insert into public.custom_titles (theme_id, name, prefix, description, icon, color, unlock_type, unlock_requirement, is_limited, order_index)
select t.id, v.name, v.prefix, v.description, v.icon, v.color, v.unlock_type, v.requisito::jsonb, false, v.ordem
  from (select id from public.gamification_themes where name = 'Geral' order by created_at limit 1) t
 cross join (values
   ('Explorador',       null,        'Chegou ao nivel 5.',                          '🧭', '#38bdf8', 'level',       '{"level":5}', 10),
   ('Veterano',         null,        'Chegou ao nivel 10.',                         '⚔️', '#6366f1', 'level',       '{"level":10}', 20),
   ('Colecionador',     null,        'Desbloqueou 10 conquistas.',                  '🎖️', '#a78bfa', 'achievement', '{"count":10}', 30),
   ('Lenda do time',    null,        'Desbloqueou 25 conquistas.',                  '👑', '#fbbf24', 'achievement', '{"count":25}', 40),
   ('Cliente da casa',  null,        'Fez a primeira compra na loja de recompensas.', '🛒', '#34d399', 'purchase',    '{}', 50)
 ) as v(name, prefix, description, icon, color, unlock_type, requisito, ordem)
 where not exists (select 1 from public.custom_titles where custom_titles.name = v.name);

-- ---------------------------------------------------------------------------
-- 2. Entrega automatica dos titulos
-- ---------------------------------------------------------------------------

-- Impede o mesmo titulo aparecer duas vezes para a mesma pessoa (o
-- `grantTitle` do admin e o trigger concorrem para o mesmo registro).
create unique index if not exists user_titles_user_title_uidx
  on public.user_titles (user_id, title_id);

-- Regra unica de entrega: dado o contexto atual da pessoa, concede todo
-- titulo ativo cujo `unlock_type`/`unlock_requirement` ja foi cumprido.
-- Idempotente: o indice unico acima garante no maximo uma linha por titulo.
create or replace function public._grant_titles_internal(p_user uuid)
returns integer
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_nivel      integer;
  v_conquistas integer;
  v_entregues  integer := 0;
begin
  if p_user is null then
    return 0;
  end if;

  select coalesce(pr.level, 1) into v_nivel from public.profiles pr where pr.id = p_user;
  select count(*)::int into v_conquistas from public.user_achievements ua where ua.user_id = p_user;

  with candidatos as (
    select ct.id
      from public.custom_titles ct
     where coalesce(ct.is_active, true)
       and ct.unlock_type in ('level', 'achievement', 'purchase')
       and (
             (ct.unlock_type = 'level'
               and (ct.unlock_requirement ->> 'level') is not null
               and v_nivel >= (ct.unlock_requirement ->> 'level')::int)
          or (ct.unlock_type = 'achievement'
               and (ct.unlock_requirement ->> 'count') is not null
               and v_conquistas >= (ct.unlock_requirement ->> 'count')::int)
          or (ct.unlock_type = 'purchase'
               and exists (
                     select 1 from public.shop_purchases sp
                      where sp.user_id = p_user
                        and sp.status in ('pending', 'approved', 'completed')))
       -- Titulo limitado respeita o teto de donos.
       and (
             not coalesce(ct.is_limited, false)
          or ct.max_holders is null
          or (select count(*) from public.user_titles ut where ut.title_id = ct.id) < ct.max_holders
           )
       and not exists (
             select 1 from public.user_titles ut
              where ut.user_id = p_user and ut.title_id = ct.id
           )
  ),
  inseridos as (
    insert into public.user_titles (user_id, title_id)
    select p_user, c.id from candidatos c
    on conflict (user_id, title_id) do nothing
    returning id, title_id
  )
  select count(*)::int into v_entregues from inseridos;

  if v_entregues > 0 then
    insert into public.notifications (user_id, title, message, type)
    select p_user,
           'Novo titulo',
           'Voce desbloqueou ' || ct.name || '.',
           'achievement'
     from inseridos i
     join public.custom_titles ct on ct.id = i.title_id;
  end if;

  return v_entregues;
end;
$function$;

-- Gatilho do nivel: `economy_credit` atualiza `profiles.level` a cada XP.
create or replace function public.profiles_concede_titulos_por_nivel()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  if new.level is distinct from old.level then
    perform public._grant_titles_internal(new.id);
  end if;
  return new;
end;
$function$;

drop trigger if exists trg_profiles_concede_titulos on public.profiles;
create trigger trg_profiles_concede_titulos
  after update of level on public.profiles
  for each row execute function public.profiles_concede_titulos_por_nivel();

-- Gatilho da conquista: toda concessao passa por `user_achievements`.
create or replace function public.user_achievements_concede_titulos()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  perform public._grant_titles_internal(new.user_id);
  return new;
end;
$function$;

drop trigger if exists trg_user_achievements_concede_titulos on public.user_achievements;
create trigger trg_user_achievements_concede_titulos
  after insert on public.user_achievements
  for each row execute function public.user_achievements_concede_titulos();

-- Gatilho da compra: resgate na loja feito pelo proprio usuario.
create or replace function public.shop_purchases_concede_titulos()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  perform public._grant_titles_internal(new.user_id);
  return new;
end;
$function$;

drop trigger if exists trg_shop_purchases_concede_titulos on public.shop_purchases;
create trigger trg_shop_purchases_concede_titulos
  after insert on public.shop_purchases
  for each row execute function public.shop_purchases_concede_titulos();

-- Nenhuma destas funcoes e chamada pelo aplicativo: as tres de gatilho rodam
-- pelo proprio gatilho e a de entrega so pela rotina do banco. Sem o REVOKE
-- abaixo, `anon` (visitante sem login) podia executar `_grant_titles_internal`
-- e dar titulo a qualquer pessoa.
revoke all on function public._grant_titles_internal(uuid) from public, anon, authenticated;
revoke all on function public.profiles_concede_titulos_por_nivel() from public, anon, authenticated;
revoke all on function public.user_achievements_concede_titulos() from public, anon, authenticated;
revoke all on function public.shop_purchases_concede_titulos() from public, anon, authenticated;

-- Quem ja cumpriu os requisitos antes da migration recebe agora.
-- Titulo de compra so sai para quem tem compra: o laco passa por todos os
-- perfis de proposito (nivel e conquista valem para todos), e a regra e que
-- decide quem recebe o que.
do $$
declare
  v_user uuid;
begin
  for v_user in select id from public.profiles loop
    perform public._grant_titles_internal(v_user);
  end loop;
end $$;
