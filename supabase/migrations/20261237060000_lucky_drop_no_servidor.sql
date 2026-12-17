-- =============================================================================
-- Lucky drop decidido no servidor
-- -----------------------------------------------------------------------------
-- `ui/lucky-drop.tsx` sorteava a recompensa no navegador (`Math.random()`) e o
-- callback de resgate de `LuckyDropTrigger` tinha corpo vazio: o usuario
-- "ganhava" XP/moedas e nada era creditado. O sorteio no cliente tambem
-- permitiria escolher o premio com o console aberto.
--
-- Aqui o sorteio, o valor e o limite passam para o banco:
--   - catalogo fechado em `lucky_drop_rewards()` (valor e peso por raridade);
--   - limite de `lucky_drop_limite_diario()` aberturas por dia;
--   - `open_lucky_drop(p_request_id)` sorteia, grava a abertura, registra o
--     credito em `economy_grants` (extrato do usuario) e soma no perfil.
--     Repetir o mesmo `request_id` devolve a abertura original sem creditar.
--
-- Idempotente: CREATE TABLE/INDEX IF NOT EXISTS, CREATE OR REPLACE.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.lucky_drop_claims (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  request_id uuid,
  reward_type text NOT NULL CHECK (reward_type IN ('xp', 'coins')),
  amount integer NOT NULL CHECK (amount > 0),
  rarity text NOT NULL CHECK (rarity IN ('common', 'rare', 'epic', 'legendary')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS lucky_drop_claims_user_created_idx
  ON public.lucky_drop_claims (user_id, created_at DESC);

CREATE UNIQUE INDEX IF NOT EXISTS lucky_drop_claims_user_request_id_key
  ON public.lucky_drop_claims (user_id, request_id)
  WHERE request_id IS NOT NULL;

ALTER TABLE public.lucky_drop_claims ENABLE ROW LEVEL SECURITY;

-- O usuario enxerga as proprias aberturas; escrita so pela funcao abaixo.
DROP POLICY IF EXISTS "lucky_drop_claims_select_own" ON public.lucky_drop_claims;
CREATE POLICY "lucky_drop_claims_select_own"
  ON public.lucky_drop_claims FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

REVOKE ALL ON public.lucky_drop_claims FROM PUBLIC, anon;
GRANT SELECT ON public.lucky_drop_claims TO authenticated;

COMMENT ON TABLE public.lucky_drop_claims IS
  'Aberturas do lucky drop. O valor e a raridade sao decididos por open_lucky_drop, nunca pelo cliente.';

-- -----------------------------------------------------------------------------
-- 1) Catalogo do drop: unica fonte de valor e peso
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.lucky_drop_rewards()
RETURNS TABLE (reward_type text, amount integer, rarity text, weight integer)
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT * FROM (VALUES
    ('xp',       50, 'common',    50),
    ('coins',    25, 'common',    50),
    ('xp',      100, 'rare',      30),
    ('coins',    75, 'rare',      30),
    ('xp',      250, 'epic',      15),
    ('coins',   150, 'epic',      15),
    ('coins',   200, 'legendary',  5)
  ) AS t(reward_type, amount, rarity, weight);
$$;

REVOKE ALL ON FUNCTION public.lucky_drop_rewards() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.lucky_drop_rewards() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.lucky_drop_limite_diario()
RETURNS integer
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT 3;
$$;

REVOKE ALL ON FUNCTION public.lucky_drop_limite_diario() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.lucky_drop_limite_diario() TO authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 2) Abertura: sorteio, limite, credito e extrato numa transacao
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.open_lucky_drop(p_request_id uuid DEFAULT NULL)
RETURNS TABLE (
  claim_id uuid,
  reward_type text,
  amount integer,
  rarity text,
  coins integer,
  xp integer,
  level integer,
  daily_limit_hit boolean,
  already_processed boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user      uuid := auth.uid();
  v_hoje      integer;
  v_limite    integer;
  v_peso_total integer;
  v_sorte     integer;
  v_acumulado integer := 0;
  v_premio    record;
  v_claim     public.lucky_drop_claims%ROWTYPE;
  v_coins     integer;
  v_xp        integer;
  v_level     integer;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'sessao expirada';
  END IF;

  -- Repeticao da mesma operacao (resposta perdida, duas abas): devolve a
  -- abertura original sem creditar de novo.
  IF p_request_id IS NOT NULL THEN
    SELECT * INTO v_claim
      FROM public.lucky_drop_claims c
     WHERE c.user_id = v_user AND c.request_id = p_request_id;

    IF FOUND THEN
      RETURN QUERY
        SELECT v_claim.id, v_claim.reward_type, v_claim.amount, v_claim.rarity,
               pr.coins, pr.xp, pr.level, FALSE, TRUE
          FROM public.profiles pr WHERE pr.id = v_user;
      RETURN;
    END IF;
  END IF;

  v_limite := public.lucky_drop_limite_diario();

  SELECT count(*)::integer INTO v_hoje
    FROM public.lucky_drop_claims c
   WHERE c.user_id = v_user
     AND c.created_at >= date_trunc('day', now());

  IF v_hoje >= v_limite THEN
    RETURN QUERY
      SELECT NULL::uuid, NULL::text, 0, NULL::text, pr.coins, pr.xp, pr.level, TRUE, FALSE
        FROM public.profiles pr WHERE pr.id = v_user;
    RETURN;
  END IF;

  -- Sorteio ponderado no servidor.
  SELECT sum(r.weight)::integer INTO v_peso_total FROM public.lucky_drop_rewards() r;
  v_sorte := floor(random() * v_peso_total)::integer + 1;

  FOR v_premio IN
    SELECT r.reward_type, r.amount, r.rarity, r.weight
      FROM public.lucky_drop_rewards() r
     ORDER BY r.rarity, r.reward_type
  LOOP
    v_acumulado := v_acumulado + v_premio.weight;
    EXIT WHEN v_sorte <= v_acumulado;
  END LOOP;

  INSERT INTO public.lucky_drop_claims (user_id, request_id, reward_type, amount, rarity)
  VALUES (v_user, p_request_id, v_premio.reward_type, v_premio.amount, v_premio.rarity)
  RETURNING * INTO v_claim;

  -- Extrato: mesma tabela que add_xp/add_coins alimentam.
  INSERT INTO public.economy_grants (user_id, kind, source_id, credit, amount)
  VALUES (v_user, 'lucky', v_claim.id::text, v_claim.reward_type, v_claim.amount)
  ON CONFLICT (user_id, kind, source_id, credit) DO NOTHING;

  IF v_claim.reward_type = 'xp' THEN
    UPDATE public.profiles pr
       SET xp = pr.xp + v_claim.amount,
           level = GREATEST(pr.level, floor((pr.xp + v_claim.amount) / 1000) + 1)
     WHERE pr.id = v_user
     RETURNING pr.coins, pr.xp, pr.level INTO v_coins, v_xp, v_level;
  ELSE
    UPDATE public.profiles pr
       SET coins = pr.coins + v_claim.amount
     WHERE pr.id = v_user
     RETURNING pr.coins, pr.xp, pr.level INTO v_coins, v_xp, v_level;
  END IF;

  RETURN QUERY
    SELECT v_claim.id, v_claim.reward_type, v_claim.amount, v_claim.rarity,
           v_coins, v_xp, v_level, FALSE, FALSE;
END;
$$;

REVOKE ALL ON FUNCTION public.open_lucky_drop(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.open_lucky_drop(uuid) TO authenticated;
