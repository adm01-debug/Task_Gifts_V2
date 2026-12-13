\set ON_ERROR_STOP on
set search_path = public;

-- Uma linha por tabela, gravada como dono (bypassa RLS).
insert into public.activity_comments (user_id, content) values ('11111111-1111-1111-1111-111111111111', 'comentario');
insert into public.activity_reactions (user_id) values ('11111111-1111-1111-1111-111111111111');
insert into public.announcement_reactions (user_id) values ('11111111-1111-1111-1111-111111111111');
insert into public.quiz_scores (user_id, score) values ('11111111-1111-1111-1111-111111111111', 42);
insert into public.user_avatar_config (user_id) values ('11111111-1111-1111-1111-111111111111');
insert into public.user_avatar_items (user_id, item_key) values ('11111111-1111-1111-1111-111111111111', 'chapeu');

do $t$
declare
  v_t text;
  v_n bigint;
begin
  -- 1. Nenhuma das seis tabelas de dado de usuario aceita leitura anonima.
  foreach v_t in array array[
    'activity_comments', 'activity_reactions', 'announcement_reactions',
    'quiz_scores', 'user_avatar_config', 'user_avatar_items'
  ] loop
    -- A policy tem que ser TO authenticated (nao public, nao anon).
    select count(*) into v_n
      from pg_policies
     where schemaname = 'public' and tablename = v_t and cmd = 'SELECT'
       and roles::text[] && array['public', 'anon']::text[];
    if v_n <> 0 then
      raise exception 'FALHOU: % ainda tem policy de SELECT aberta a anon/public', v_t;
    end if;
  end loop;
end $t$;

-- 2. Ao vivo: anon ve zero linha mesmo tendo GRANT SELECT.
set role anon;
do $t$
declare
  v_t text;
  v_n bigint;
begin
  foreach v_t in array array[
    'activity_comments', 'activity_reactions', 'announcement_reactions',
    'quiz_scores', 'user_avatar_config', 'user_avatar_items'
  ] loop
    execute format('select count(*) from public.%I', v_t) into v_n;
    if v_n <> 0 then
      raise exception 'FALHOU: anon leu % linha(s) de %', v_n, v_t;
    end if;
  end loop;
end $t$;
reset role;

-- 3. Ao vivo: quem esta logado continua vendo tudo (nada de tela vazia).
set role authenticated;
do $t$
declare
  v_t text;
  v_n bigint;
begin
  foreach v_t in array array[
    'activity_comments', 'activity_reactions', 'announcement_reactions',
    'quiz_scores', 'user_avatar_config', 'user_avatar_items'
  ] loop
    execute format('select count(*) from public.%I', v_t) into v_n;
    if v_n <> 1 then
      raise exception 'FALHOU: authenticated viu % linha(s) de % (esperado 1)', v_n, v_t;
    end if;
  end loop;
end $t$;
reset role;

-- 4. As quatro policies que nao sao de avatar sobreviveram aos nomes novos.
do $t$
declare
  v_n integer;
begin
  select count(*) into v_n
    from pg_policies
   where schemaname = 'public'
     and policyname in (
       'Authenticated users can view comments',
       'Authenticated users can view reactions',
       'Authenticated users can view announcement reactions',
       'Authenticated users can view scores',
       'Authenticated users can view any avatar config',
       'Authenticated users can view others avatar items for display',
       'Authenticated users can view own avatar items'
     );
  if v_n <> 7 then
    raise exception 'FALHOU: esperadas 7 policies novas, encontradas %', v_n;
  end if;
end $t$;

select '=== TODOS OS CASOS PASSARAM ===' as resultado;
