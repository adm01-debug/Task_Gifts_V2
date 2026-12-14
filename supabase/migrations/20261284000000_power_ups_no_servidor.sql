-- Power-ups: multiplicador temporario de XP comprado com moedas.
--
-- Contexto: `src/components/ui/power-ups.tsx` (322 linhas) e `ActivePowerUpBanner`
-- estavam no repositorio desde o template inicial e nunca foram ligados ? nao
-- existia catalogo, tabela, RPC nem regra de negocio de power-up. Este arquivo
-- cria o backend que faltava e o componente passa a ser renderizado na Loja.
--
-- Regra de negocio (nao aumenta a inflacao de XP):
--   * o multiplicador do power-up entra em `economy_credit` pelo MESMO teto do
--     combo: `GREATEST(combo, power-up)` e o bonus continua limitado a 1x a base
--     (`LEAST(bonus, v_base)`). O total maximo por evento segue 3x a base, como
--     era antes desta migration ? power-up nao empilha com combo, so garante um
--     piso de multiplicador para quem ainda nao tem combo alto;
--   * um usuario tem no maximo UM power-up ativo por vez (checado sob advisory
--     lock, senao dois cliques simultaneos debitariam duas vezes);
--   * o preco e debitado de `profiles.coins` na mesma transacao da ativacao.

-- 1) Catalogo -----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.power_ups (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug             text NOT NULL UNIQUE,
  name             text NOT NULL,
  description      text NOT NULL,
  icon             text NOT NULL,
  multiplier       numeric(4,2) NOT NULL CHECK (multiplier > 1 AND multiplier <= 2),
  duration_minutes integer NOT NULL CHECK (duration_minutes BETWEEN 5 AND 1440),
  cost_coins       integer NOT NULL CHECK (cost_coins > 0),
  color            text NOT NULL,
  gradient         text NOT NULL,
  is_active        boolean NOT NULL DEFAULT true,
  order_index      integer NOT NULL DEFAULT 0,
  created_at       timestamptz NOT NULL DEFAULT now()
);

-- 2) Ativacoes ------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.user_power_ups (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  power_up_id  uuid NOT NULL REFERENCES public.power_ups(id) ON DELETE RESTRICT,
  multiplier   numeric(4,2) NOT NULL,
  cost_coins   integer NOT NULL,
  activated_at timestamptz NOT NULL DEFAULT now(),
  expires_at   timestamptz NOT NULL
);

CREATE INDEX IF NOT EXISTS user_power_ups_user_expira_idx
  ON public.user_power_ups (user_id, expires_at DESC);

-- 3) RLS: catalogo e leitura do proprio historico; escrita so pela RPC ---------
ALTER TABLE public.power_ups       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_power_ups  ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "power_ups ativos para logado" ON public.power_ups;
CREATE POLICY "power_ups ativos para logado"
  ON public.power_ups FOR SELECT
  TO authenticated
  USING (is_active OR public.has_role(auth.uid(), 'admin'::public.app_role));

DROP POLICY IF EXISTS "user_power_ups do proprio usuario" ON public.user_power_ups;
CREATE POLICY "user_power_ups do proprio usuario"
  ON public.user_power_ups FOR SELECT
  TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'::public.app_role));

REVOKE ALL ON public.power_ups      FROM anon;
REVOKE ALL ON public.user_power_ups FROM anon;
GRANT SELECT ON public.power_ups      TO authenticated;
GRANT SELECT ON public.user_power_ups TO authenticated;
GRANT ALL    ON public.power_ups      TO service_role;
GRANT ALL    ON public.user_power_ups TO service_role;

-- 4) Ativacao sob transacao ----------------------------------------------------
CREATE OR REPLACE FUNCTION public.activate_power_up(_slug text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
DECLARE
  v_user  uuid := auth.uid();
  v_pu    public.power_ups;
  v_ativo public.user_power_ups;
  v_coins integer;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'sessao ausente' USING ERRCODE = '28000';
  END IF;

  SELECT * INTO v_pu
    FROM public.power_ups pu
   WHERE pu.slug = _slug AND pu.is_active;

  IF v_pu.id IS NULL THEN
    RAISE EXCEPTION 'power-up indisponivel' USING ERRCODE = '22023';
  END IF;

  -- Serializa as ativacoes do mesmo usuario dentro da transacao.
  PERFORM pg_advisory_xact_lock(hashtext('power_up:' || v_user::text));

  SELECT * INTO v_ativo
    FROM public.user_power_ups up
   WHERE up.user_id = v_user AND up.expires_at > now()
   ORDER BY up.expires_at DESC
   LIMIT 1;

  IF v_ativo.id IS NOT NULL THEN
    RAISE EXCEPTION 'ja existe power-up ativo'
      USING ERRCODE = '22023', HINT = 'aguarde o power-up atual expirar';
  END IF;

  UPDATE public.profiles AS pr
     SET coins = pr.coins - v_pu.cost_coins
   WHERE pr.id = v_user AND pr.coins >= v_pu.cost_coins
   RETURNING pr.coins INTO v_coins;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'moedas insuficientes' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.user_power_ups (user_id, power_up_id, multiplier, cost_coins, expires_at)
  VALUES (v_user, v_pu.id, v_pu.multiplier, v_pu.cost_coins,
          now() + make_interval(mins => v_pu.duration_minutes))
  RETURNING * INTO v_ativo;

  RETURN jsonb_build_object(
    'power_up',   to_jsonb(v_pu),
    'activated_at', v_ativo.activated_at,
    'expires_at',   v_ativo.expires_at,
    'multiplier',   v_ativo.multiplier,
    'coins',        v_coins
  );
END;
$fn$;

-- 5) Power-up vigente do usuario logado ----------------------------------------
CREATE OR REPLACE FUNCTION public.my_active_power_up()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
  SELECT to_jsonb(x)
    FROM (
      SELECT pu.slug, pu.name, pu.description, pu.icon, pu.color, pu.gradient,
             up.multiplier, pu.duration_minutes, up.expires_at,
             GREATEST(0, EXTRACT(EPOCH FROM (up.expires_at - now()))::integer) AS remaining_seconds
        FROM public.user_power_ups up
        JOIN public.power_ups pu ON pu.id = up.power_up_id
       WHERE up.user_id = auth.uid()
         AND up.expires_at > now()
       ORDER BY up.expires_at DESC
       LIMIT 1
    ) x;
$fn$;

REVOKE ALL ON FUNCTION public.activate_power_up(text)   FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.my_active_power_up()     FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.activate_power_up(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.my_active_power_up()   TO authenticated;

-- 6) Catalogo inicial ------------------------------------------------------------
INSERT INTO public.power_ups
  (slug, name, description, icon, multiplier, duration_minutes, cost_coins, color, gradient, order_index)
VALUES
  ('turbo-tatico', 'Turbo Tatico',
   'Garante +25% de XP por 1 hora em tudo que voce concluir.',
   'Zap', 1.25, 60, 120, 'primary', 'from-primary to-accent', 1),
  ('sobrecarga-neural', 'SobreCarga Neural',
   'Garante +50% de XP por 30 minutos. Bom para fechar uma sequencia de tarefas.',
   'Rocket', 1.50, 30, 250, 'secondary', 'from-secondary to-primary', 2),
  ('protocolo-overdrive', 'Protocolo Overdrive',
   'Dobra o XP recebido por 20 minutos, mesmo sem combo ativo.',
   'Sparkles', 2.00, 20, 600, 'accent', 'from-accent to-secondary', 3)
ON CONFLICT (slug) DO UPDATE
  SET name = EXCLUDED.name,
      description = EXCLUDED.description,
      icon = EXCLUDED.icon,
      multiplier = EXCLUDED.multiplier,
      duration_minutes = EXCLUDED.duration_minutes,
      cost_coins = EXCLUDED.cost_coins,
      color = EXCLUDED.color,
      gradient = EXCLUDED.gradient,
      order_index = EXCLUDED.order_index;

-- 7) economy_credit passa a considerar o power-up vigente ------------------------
-- Unica alteracao de comportamento: o multiplicador aplicado ao XP e o MAIOR
-- entre o combo do dia e o power-up ativo. O teto do bonus nao muda
-- (`LEAST(bonus, v_base)`), entao nenhum usuario passa a receber mais de 3x a
-- base por evento ? o power-up so garante um piso para quem nao tem combo alto.
CREATE OR REPLACE FUNCTION public.economy_credit(p_user_id uuid, p_kind text, p_source_id text, p_credit text, p_bonus integer DEFAULT 0)
 RETURNS TABLE(id uuid, xp integer, level integer, coins integer, amount integer, already boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_xp INTEGER;
  v_level INTEGER;
  v_coins INTEGER;
  v_amount INTEGER;
  v_base INTEGER;
  v_owner UUID;
  v_multiplicador NUMERIC := 1.0;
  v_multiplicador_power NUMERIC := 1.0;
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

    -- Power-up vigente do destinatario, tambem decidido aqui.
    SELECT LEAST(GREATEST(up.multiplier, 1.0), 2.0) INTO v_multiplicador_power
      FROM public.user_power_ups up
     WHERE up.user_id = p_user_id
       AND up.expires_at > now()
     ORDER BY up.expires_at DESC
     LIMIT 1;

    -- Nao empilha: combo e power-up dividem o mesmo teto de 2x.
    v_multiplicador := GREATEST(COALESCE(v_multiplicador, 1.0),
                                COALESCE(v_multiplicador_power, 1.0));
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
$function$;
