-- =============================================================================
-- Combo decidido no banco, crédito legível pelo front e kudos numa chamada
-- -----------------------------------------------------------------------------
-- O cliente calculava o multiplicador de combo (comboService.registerAction),
-- gravava em user_combos e mostrava "+X XP de bônus" em toast/notificação — mas
-- add_xp nunca mandava bônus, então o valor creditado era só o de domínio. Aqui
-- o banco passa a ser a fonte única:
--
-- 1) economy_credit lê o combo VIGENTE (user_combos.max_multiplier_reached do
--    dia, mesma data gravada pelo cliente na tabela user_combos), aplica o bônus limitado a 2x o valor autorizado
--    (mesmo teto de p_bonus, que veio do cliente e continua limitado) e conta a
--    ação do dia no mesmo statement, serializado pelo UPDATE da linha.
-- 2) add_xp devolve `amount` (creditado agora) e `already` (evento repetido) de
--    economy_credit, para o front mostrar o XP real em vez de calcular.
-- 3) give_kudos devolve o XP efetivo do kudo na mesma transação. O ramo 'kudos'
--    de economy_reward_source exige auth.uid() = remetente, então o crédito é
--    feito numa chamada interna com auth.uid() ajustado temporariamente ao
--    destinatário (e restaurado no fim, mesmo em erro).
--
-- Idempotente: CREATE OR REPLACE; onde o RETURNS TABLE muda (add_xp, give_kudos),
-- a assinatura antiga é derrubada antes, porque o Postgres recusa trocar o tipo de
-- retorno (42P13). Não altera dado existente.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1) economy_credit — combo vigente lido no servidor
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.economy_credit(p_user_id uuid, p_kind text, p_source_id text, p_credit text, p_bonus integer DEFAULT 0)
RETURNS TABLE(id uuid, xp integer, level integer, coins integer, amount integer, already boolean)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_xp INTEGER;
  v_level INTEGER;
  v_coins INTEGER;
  v_amount INTEGER;
  v_base INTEGER;
  v_owner UUID;
  v_multiplicador NUMERIC := 1.0;
  v_bonus_combo INTEGER := 0;
  v_bonus_cliente INTEGER := GREATEST(COALESCE(p_bonus, 0), 0);
BEGIN
  IF p_credit NOT IN ('xp', 'coins') THEN
    RAISE EXCEPTION 'credito invalido: %', p_credit;
  END IF;

  -- Trava de idempotencia: a linha so existe uma vez por evento/credito.
  INSERT INTO public.economy_grants (user_id, kind, source_id, credit, amount)
  VALUES (p_user_id, p_kind, p_source_id, p_credit, 0)
  ON CONFLICT (user_id, kind, source_id, credit) DO NOTHING;

  IF NOT FOUND THEN
    RETURN QUERY
      SELECT pr.id, pr.xp, pr.level, pr.coins, 0, TRUE
        FROM public.profiles pr WHERE pr.id = p_user_id;
    RETURN;
  END IF;

  SELECT s.owner_id,
         CASE WHEN p_credit = 'xp' THEN s.xp_amount ELSE s.coin_amount END
    INTO v_owner, v_base
    FROM public.economy_reward_source(p_kind, p_source_id) s;

  IF v_owner IS NULL OR v_owner <> p_user_id THEN
    -- Sem fato previo para este usuario: nao credita e desfaz a trava.
    DELETE FROM public.economy_grants
     WHERE user_id = p_user_id AND kind = p_kind
       AND source_id = p_source_id AND credit = p_credit;
    RETURN QUERY
      SELECT pr.id, pr.xp, pr.level, pr.coins, 0, TRUE
        FROM public.profiles pr WHERE pr.id = p_user_id;
    RETURN;
  END IF;

  IF COALESCE(v_base, 0) <= 0 THEN
    UPDATE public.economy_grants g SET amount = 0
     WHERE g.user_id = p_user_id AND g.kind = p_kind
       AND g.source_id = p_source_id AND g.credit = p_credit;
    RETURN QUERY
      SELECT pr.id, pr.xp, pr.level, pr.coins, 0, TRUE
        FROM public.profiles pr WHERE pr.id = p_user_id;
    RETURN;
  END IF;

  v_amount := v_base;

  IF p_credit = 'xp' THEN
    -- Combo vigente do destinatario, decidido aqui (o cliente nao escolhe).
    UPDATE public.user_combos uc
       SET actions_count = uc.actions_count + 1,
           last_action_at = now()
     WHERE uc.user_id = p_user_id
       AND uc.combo_date = CURRENT_DATE
    RETURNING LEAST(GREATEST(uc.max_multiplier_reached, 1.0), 2.0) INTO v_multiplicador;

    v_multiplicador := COALESCE(v_multiplicador, 1.0);
    v_bonus_combo := ROUND(v_base * (v_multiplicador - 1));

    -- Bonus de combo limitado a 2x o valor autorizado; o bonus vindo do
    -- cliente (p_bonus) mantem o mesmo teto.
    v_amount := v_base
              + LEAST(v_bonus_combo, v_base)
              + LEAST(v_bonus_cliente, v_base);

    IF LEAST(v_bonus_combo, v_base) + LEAST(v_bonus_cliente, v_base) > 0 THEN
      UPDATE public.user_combos uc
         SET total_bonus_xp = uc.total_bonus_xp
                              + LEAST(v_bonus_combo, v_base)
                              + LEAST(v_bonus_cliente, v_base)
       WHERE uc.user_id = p_user_id
         AND uc.combo_date = CURRENT_DATE;
    END IF;

    UPDATE public.profiles AS pr
       SET xp = pr.xp + v_amount,
           level = GREATEST(pr.level, floor((pr.xp + v_amount) / 1000) + 1)
     WHERE pr.id = p_user_id
     RETURNING pr.id, pr.xp, pr.level, pr.coins INTO id, v_xp, v_level, v_coins;
  ELSE
    UPDATE public.profiles AS pr
       SET coins = pr.coins + v_amount
     WHERE pr.id = p_user_id
     RETURNING pr.id, pr.xp, pr.level, pr.coins INTO id, v_xp, v_level, v_coins;
  END IF;

  IF id IS NULL THEN
    RAISE EXCEPTION 'perfil nao encontrado';
  END IF;

  UPDATE public.economy_grants g SET amount = v_amount
   WHERE g.user_id = p_user_id AND g.kind = p_kind
     AND g.source_id = p_source_id AND g.credit = p_credit;

  RETURN QUERY SELECT id, v_xp, v_level, v_coins, v_amount, FALSE;
END;
$$;

COMMENT ON FUNCTION public.economy_credit(uuid, text, text, text, integer) IS
  'Credita uma vez por evento (economy_grants). O XP leva o bonus do combo vigente do dia, decidido no servidor e limitado a 2x o valor autorizado.';

REVOKE ALL ON FUNCTION public.economy_credit(uuid, text, text, text, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.economy_credit(uuid, text, text, text, integer) TO authenticated, service_role;


-- -----------------------------------------------------------------------------
-- 2) add_xp — devolve o valor creditado e a marca de repeticao
-- -----------------------------------------------------------------------------
-- RETURNS TABLE ganha `amount` e `already`: a versão anterior é derrubada antes,
-- porque CREATE OR REPLACE recusa mudar o tipo de retorno (42P13). É o passo que
-- faltava — sem ele a migration aborta em qualquer banco que já tenha add_xp de
-- 3 colunas, e é exatamente o estado de produção.
DROP FUNCTION IF EXISTS public.add_xp(uuid, text, text, integer);

CREATE OR REPLACE FUNCTION public.add_xp(p_user_id uuid, p_kind text, p_source_id text, p_bonus integer DEFAULT 0)
RETURNS TABLE(id uuid, xp integer, level integer, amount integer, already boolean)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  -- Só credita a própria economia, salvo eventos que premiam terceiro
  -- (kudos recebido, vitória em desafio semanal).
  IF auth.uid() IS DISTINCT FROM p_user_id
     AND p_kind NOT IN ('kudos', 'weekly') THEN
    RAISE EXCEPTION 'add_xp so credita na propria economia'
      USING HINT = 'use o evento de kudos para o remetente creditar terceiro';
  END IF;

  RETURN QUERY
    SELECT c.id, c.xp, c.level, c.amount, c.already
      FROM public.economy_credit(p_user_id, p_kind, p_source_id, 'xp',
                                 GREATEST(COALESCE(p_bonus, 0), 0)) c;
END;
$$;

COMMENT ON FUNCTION public.add_xp(uuid, text, text, integer) IS
  'Credita XP pelo evento (kind + sourceId) e devolve amount (creditado agora) e already (evento repetido).';

REVOKE ALL ON FUNCTION public.add_xp(uuid, text, text, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.add_xp(uuid, text, text, integer) TO authenticated;


-- -----------------------------------------------------------------------------
-- 3) give_kudos — envia e credita na mesma chamada, devolvendo o XP efetivo
-- -----------------------------------------------------------------------------
-- Muda o RETURNS TABLE: a assinatura antiga é removida aqui, porque o
-- Postgres recusa CREATE OR REPLACE quando muda o resultado.
DROP FUNCTION IF EXISTS public.give_kudos(uuid, text, uuid, boolean);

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
