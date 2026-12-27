-- Esquema mínimo para 20261300900000_kudos_so_pela_rpc.sql: tabela kudos com
-- as policies e grants de produção, papel authenticated de verdade e a
-- give_kudos real (copiada de 20261232060000). economy_credit é um stub.
create schema if not exists auth;
create or replace function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
create role anon nologin;
create role authenticated nologin;
grant usage on schema public, auth to anon, authenticated;

create table public.kudos (
  id uuid primary key default gen_random_uuid(),
  from_user_id uuid not null,
  to_user_id uuid not null,
  message text not null,
  badge_id uuid,
  is_public boolean not null default true,
  created_at timestamptz not null default now());
alter table public.kudos enable row level security;
create policy "Authenticated users can give kudos" on public.kudos
  for insert to public with check (auth.uid() = from_user_id);
create policy "Public kudos are viewable by all" on public.kudos
  for select to public using (is_public or from_user_id = auth.uid() or to_user_id = auth.uid());
create policy "Users can delete kudos they gave" on public.kudos
  for delete to public using (auth.uid() = from_user_id);
grant select, insert, update, delete on public.kudos to authenticated;

create function public.economy_credit(p_user_id uuid, p_kind text, p_source_id text, p_credit text, p_bonus integer default 0)
returns table(amount integer, already boolean) language sql as $$ select 10, false $$;

CREATE FUNCTION public.give_kudos(
  p_to_user_id uuid,
  p_message text,
  p_badge_id uuid DEFAULT NULL,
  p_is_public boolean DEFAULT true
)
RETURNS TABLE (kudos_id uuid, enviados_hoje integer, xp_creditado integer, xp_repetido boolean)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  -- Limites: 5 kudos por dia por remetente e 2 por semana para a mesma pessoa.
  -- Valores conservadores para conter uso em massa sem atrapalhar o uso normal;
  -- mover para configuração da organização é follow-up.
  c_limite_dia  constant integer := 5;
  c_limite_par  constant integer := 2;
  v_from  uuid := auth.uid();
  v_hoje  integer;
  v_par   integer;
  v_id    uuid;
  v_xp    integer := 0;
  v_already boolean := false;
  v_anterior uuid;
BEGIN
  IF v_from IS NULL THEN
    RAISE EXCEPTION 'nao autenticado' USING ERRCODE = '28000';
  END IF;

  IF p_to_user_id IS NULL OR p_to_user_id = v_from THEN
    RAISE EXCEPTION 'destinatario invalido' USING ERRCODE = '22023';
  END IF;

  IF p_message IS NULL OR length(btrim(p_message)) < 3 THEN
    RAISE EXCEPTION 'mensagem muito curta' USING ERRCODE = '22023';
  END IF;

  IF length(p_message) > 500 THEN
    RAISE EXCEPTION 'mensagem muito longa' USING ERRCODE = '22023';
  END IF;

  SELECT count(*) INTO v_hoje
    FROM public.kudos k
   WHERE k.from_user_id = v_from
     AND k.created_at >= date_trunc('day', now() AT TIME ZONE 'America/Sao_Paulo') AT TIME ZONE 'America/Sao_Paulo';

  IF v_hoje >= c_limite_dia THEN
    RAISE EXCEPTION 'limite diario de kudos atingido (%)', c_limite_dia USING ERRCODE = '22023';
  END IF;

  SELECT count(*) INTO v_par
    FROM public.kudos k
   WHERE k.from_user_id = v_from
     AND k.to_user_id = p_to_user_id
     AND k.created_at >= now() - interval '7 days';

  IF v_par >= c_limite_par THEN
    RAISE EXCEPTION 'limite semanal de kudos para esta pessoa atingido (%)', c_limite_par USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.kudos (from_user_id, to_user_id, message, badge_id, is_public)
  VALUES (v_from, p_to_user_id, btrim(p_message), p_badge_id, COALESCE(p_is_public, true))
  RETURNING id INTO v_id;

  -- economy_reward_source só entrega o valor do kudo ao remetente
  -- (auth.uid()); o crédito é do destinatário. Troca o dono dentro da
  -- transação e restaura no fim, inclusive em erro. Se falhar, o kudo fica
  -- registrado e o XP pode ser creditado depois pelo mesmo sourceId (a trava
  -- de economia_grants garante que não dobra).
  v_anterior := current_setting('request.jwt.claim.sub', true)::uuid;
  PERFORM set_config('request.jwt.claim.sub', p_to_user_id::text, true);
  PERFORM set_config('request.jwt.claims',
                     jsonb_set(COALESCE(nullif(current_setting('request.jwt.claims', true), '')::jsonb, '{}'::jsonb),
                               '{sub}', to_jsonb(p_to_user_id::text))::text, true);
  BEGIN
    SELECT c.amount, c.already INTO v_xp, v_already
      FROM public.economy_credit(p_to_user_id, 'kudos', v_id::text, 'xp', 0) c;
  EXCEPTION WHEN OTHERS THEN
    v_xp := 0;
    v_already := true;
    RAISE WARNING 'give_kudos: credito de XP falhou para o kudo %: %', v_id, SQLERRM;
  END;
  PERFORM set_config('request.jwt.claim.sub', COALESCE(v_anterior::text, ''), true);
  PERFORM set_config('request.jwt.claims',
                     jsonb_set(COALESCE(nullif(current_setting('request.jwt.claims', true), '')::jsonb, '{}'::jsonb),
                               '{sub}', to_jsonb(COALESCE(v_anterior::text, '')))::text, true);

  RETURN QUERY SELECT v_id, v_hoje + 1, COALESCE(v_xp, 0), COALESCE(v_already, false);
END;
$$;

COMMENT ON FUNCTION public.give_kudos(uuid, text, uuid, boolean) IS
  'Envia kudos com limite diário por remetente (5) e semanal por par (2) e credita o XP do badge na mesma chamada, devolvendo o valor efetivo.';

REVOKE ALL ON FUNCTION public.give_kudos(uuid, text, uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.give_kudos(uuid, text, uuid, boolean) TO authenticated;
