-- 10 — a verificação em duas etapas passa a valer para a sessão, não só na tela
--
-- Sintoma medido em 2026-12-13: com a senha, qualquer pessoa chama
-- `auth/v1/token?grant_type=password` direto (a chave publicável está no bundle),
-- recebe um JWT válido e usa a conta inteira — economia, loja e `user_roles`
-- inclusive. A tela do código em `Auth.tsx` era portão de interface: nenhuma
-- policy nem RPC olhava o segundo fator.
--
-- Correção que preserva o que já existe: o TOTP próprio continua sendo a
-- autoridade do código (é server-side, aplica bloqueio por tentativas e guarda
-- os códigos de recuperação — o MFA nativo do GoTrue não tem backup codes, então
-- migrar para ele perderia essa função). O que muda é que um código aceito passa
-- a liberar **a sessão** em `two_factor_sessions`, e um trigger nas portas de
-- valor exige essa liberação.
--
-- Conta sem fator inscrito segue byte a byte como antes: a guarda sai cedo.
-- Ver `docs/pendencias/10-2fa-sem-enforcement-no-servidor.md`.

-- ── 1. Sessões que já apresentaram o segundo fator ─────────────────────────
CREATE TABLE IF NOT EXISTS public.two_factor_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  session_id text NOT NULL,
  verified_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  UNIQUE (user_id, session_id)
);

COMMENT ON TABLE public.two_factor_sessions IS
  'Sessões de auth que já apresentaram o segundo fator. Escrita só por RPC SECURITY DEFINER; sem policy, logo nenhum cliente lê ou grava direto.';

CREATE INDEX IF NOT EXISTS two_factor_sessions_expira_idx
  ON public.two_factor_sessions (expires_at);

ALTER TABLE public.two_factor_sessions ENABLE ROW LEVEL SECURITY;
-- Sem policy: ninguém além de SECURITY DEFINER/service_role toca nesta tabela.
REVOKE ALL ON TABLE public.two_factor_sessions FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.two_factor_sessions TO service_role;

-- ── 2. Identificador da sessão de auth atual ───────────────────────────────
-- `session_id` vem assinado no JWT do Supabase e sobrevive ao refresh do token.
-- Sem o claim (JWT antigo ou conexão sem request.jwt), cai no id do usuário:
-- fecha pior que a ausência total de controle e não tranca conta existente.
CREATE OR REPLACE FUNCTION public._two_factor_sessao_atual()
RETURNS text
LANGUAGE sql
STABLE
SET search_path TO 'public', 'pg_temp'
AS $$
  SELECT coalesce(
    nullif(auth.jwt() ->> 'session_id', ''),
    'uid:' || coalesce(auth.uid()::text, '')
  );
$$;

-- ── 3. A porta ─────────────────────────────────────────────────────────────
-- Sai cedo (sem custo) para: conexão sem usuário (cron/edge/service_role) e
-- conta sem fator inscrito. Só quem tem fator precisa da liberação da sessão.
CREATE OR REPLACE FUNCTION public.two_factor_exigir_sessao_verificada()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_sess text;
BEGIN
  IF v_uid IS NULL THEN
    RETURN;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.user_two_factor
     WHERE user_id = v_uid AND is_enabled
  ) THEN
    RETURN;
  END IF;

  v_sess := public._two_factor_sessao_atual();

  IF EXISTS (
    SELECT 1 FROM public.two_factor_sessions
     WHERE user_id = v_uid
       AND session_id = v_sess
       AND expires_at > now()
  ) THEN
    RETURN;
  END IF;

  RAISE EXCEPTION 'verificação em duas etapas necessária para esta sessão'
    USING ERRCODE = '42501',
          HINT = 'Confirme o código do aplicativo autenticador para continuar.';
END;
$$;

-- ── 4. Trigger das portas de valor ─────────────────────────────────────────
CREATE OR REPLACE FUNCTION public._two_factor_guarda_porta_de_valor()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
BEGIN
  PERFORM public.two_factor_exigir_sessao_verificada();
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

-- Escopo mínimo: onde o dano acontece se alguém entrar só com a senha.
--   economy_grants        -> XP, moedas e a trava anti-duplicação da economia
--   shop_purchases        -> resgate de recompensa
--   shop_rewards          -> preço/estoque do catálogo da loja
--   purchase_approvals    -> aprovação de compra pelo gestor
--   boss_battle_rewards   -> prêmio de evento
--   user_roles            -> virar administrador
-- O app inteiro fica de fora: são centenas de policies congeladas e qualquer
-- erro ali tranca o acesso de quem não tem fator.
DO $$
DECLARE
  v_tabela text;
BEGIN
  FOREACH v_tabela IN ARRAY ARRAY[
    'economy_grants',
    'shop_purchases',
    'shop_rewards',
    'purchase_approvals',
    'boss_battle_rewards',
    'user_roles'
  ] LOOP
    IF to_regclass('public.' || v_tabela) IS NULL THEN
      CONTINUE;
    END IF;
    EXECUTE format('DROP TRIGGER IF EXISTS dois_fatores_guarda_valor ON public.%I', v_tabela);
    EXECUTE format(
      'CREATE TRIGGER dois_fatores_guarda_valor
         BEFORE INSERT OR UPDATE OR DELETE ON public.%I
         FOR EACH ROW EXECUTE FUNCTION public._two_factor_guarda_porta_de_valor()',
      v_tabela
    );
  END LOOP;
END;
$$;

-- ── 5. O código aceito passa a liberar a sessão ────────────────────────────
CREATE OR REPLACE FUNCTION public._two_factor_limpar_sessoes(
  p_uid uuid,
  p_manter_atual boolean DEFAULT false
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_sess text;
BEGIN
  -- Sem DELETE: a linha nao some, mas deixa de valer (o gate exige
  -- expires_at > now()). Vencimento e' reversivel e nao perde historico.
  IF to_regclass('public.two_factor_sessions') IS NULL THEN
    RETURN;
  END IF;

  v_sess := public._two_factor_sessao_atual();

  UPDATE public.two_factor_sessions
     SET expires_at = now()
   WHERE user_id = p_uid
     AND expires_at > now()
     AND (NOT p_manter_atual OR session_id IS DISTINCT FROM v_sess);
END;
$$;

CREATE OR REPLACE FUNCTION public._two_factor_registrar_sessao(p_uid uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
BEGIN
  INSERT INTO public.two_factor_sessions (user_id, session_id, expires_at)
  VALUES (p_uid, public._two_factor_sessao_atual(), now() + interval '12 hours')
  ON CONFLICT (user_id, session_id) DO UPDATE
    SET verified_at = now(),
        expires_at  = now() + interval '12 hours';

  -- Limpeza oportunista: sem cron próprio, a cada codigo aceito.
  PERFORM public._two_factor_limpar_sessoes(p_uid, true);
END;
$$;

CREATE OR REPLACE FUNCTION public.two_factor_verify(p_code text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_row public.user_two_factor%ROWTYPE;
  v_state text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'não autenticado' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_row FROM public.user_two_factor WHERE user_id = v_uid;
  -- Conta sem 2FA não é erro: quem chamou decide o padrão (login libera,
  -- reautenticação nega).
  IF NOT FOUND OR NOT v_row.is_enabled THEN
    RETURN jsonb_build_object('ok', true, 'two_factor_active', false, 'valid', false);
  END IF;

  v_state := public._two_factor_consume(v_uid, p_code);
  IF v_state = 'locked' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'locked', 'two_factor_active', true, 'valid', false);
  END IF;

  -- Aqui está a diferença para a versão anterior: código aceito libera a
  -- sessão, que é o que as portas de valor passam a exigir.
  IF v_state = 'ok' THEN
    PERFORM public._two_factor_registrar_sessao(v_uid);
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'two_factor_active', true,
    'valid', v_state = 'ok'
  );
END;
$$;

-- Quem acabou de ativar já provou o código: a sessão em curso fica liberada.
CREATE OR REPLACE FUNCTION public.two_factor_confirm_setup(p_code text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_state text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'não autenticado' USING ERRCODE = '42501';
  END IF;

  v_state := public._two_factor_consume(v_uid, p_code);
  IF v_state = 'none' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'not_configured');
  END IF;
  IF v_state = 'locked' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'locked');
  END IF;
  IF v_state <> 'ok' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_code');
  END IF;

  UPDATE public.user_two_factor
     SET is_enabled = true, verified_at = now()
   WHERE user_id = v_uid;

  PERFORM public._two_factor_registrar_sessao(v_uid);

  RETURN jsonb_build_object('ok', true, 'is_enabled', true);
END;
$$;

-- Desativar apaga as liberações: sem fator não há o que exigir.
CREATE OR REPLACE FUNCTION public.two_factor_disable(p_code text DEFAULT NULL::text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_row public.user_two_factor%ROWTYPE;
  v_state text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'não autenticado' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_row FROM public.user_two_factor WHERE user_id = v_uid;
  IF NOT FOUND OR NOT v_row.is_enabled THEN
    RETURN jsonb_build_object('ok', true, 'was_enabled', false);
  END IF;

  -- Desativar 2FA é ação sensível: uma sessão roubada não pode desligar o
  -- segundo fator sozinha. Aceita duas provas, na ordem:
  --   a) o código agora (`p_code`) — uso direto pela API;
  --   b) código válido nos últimos 5 minutos — a tela de desativar já passa
  --      pela reautenticação, que consome o código; pedir de novo seria atrito
  --      sem ganho de segurança.
  IF p_code IS NOT NULL AND p_code <> '' THEN
    v_state := public._two_factor_consume(v_uid, p_code);
    IF v_state = 'locked' THEN
      RETURN jsonb_build_object('ok', false, 'error', 'locked');
    END IF;
    IF v_state <> 'ok' THEN
      RETURN jsonb_build_object('ok', false, 'error', 'invalid_code');
    END IF;
  ELSIF v_row.last_verified_at IS NULL
        OR v_row.last_verified_at < now() - interval '5 minutes' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'reauth_required');
  END IF;

  UPDATE public.user_two_factor
     SET is_enabled = false,
         verified_at = NULL,
         totp_secret = NULL,
         backup_codes = '{}',
         recovery_codes_hashed = '{}',
         failed_attempts = 0,
         locked_until = NULL,
         last_verified_at = NULL
   WHERE user_id = v_uid;

  -- Sem fator inscrito a sessao registrada nao vale mais nada.
  PERFORM public._two_factor_limpar_sessoes(v_uid, false);

  RETURN jsonb_build_object('ok', true, 'was_enabled', true);
END;
$$;

-- ── 6. A tela precisa saber que a sessão ainda não foi liberada ────────────
CREATE OR REPLACE FUNCTION public.two_factor_status()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_row public.user_two_factor%ROWTYPE;
  v_sess text;
  v_liberada boolean := false;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'não autenticado' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_row FROM public.user_two_factor WHERE user_id = v_uid;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', true, 'is_enabled', false, 'verified_at', NULL,
                              'recovery_codes_left', 0, 'session_verified', true);
  END IF;

  v_sess := public._two_factor_sessao_atual();
  v_liberada := EXISTS (
    SELECT 1 FROM public.two_factor_sessions
     WHERE user_id = v_uid AND session_id = v_sess AND expires_at > now()
  );

  RETURN jsonb_build_object(
    'ok', true,
    'is_enabled', v_row.is_enabled,
    'verified_at', v_row.verified_at,
    'recovery_codes_left', coalesce(array_length(v_row.recovery_codes_hashed, 1), 0),
    'locked_until', v_row.locked_until,
    -- Conta sem fator ativo não tem o que liberar: `true` mantém a UI quieta.
    'session_verified', (NOT v_row.is_enabled) OR v_liberada
  );
END;
$$;

-- ── 7. Exposição mínima ────────────────────────────────────────────────────
REVOKE ALL ON FUNCTION public._two_factor_sessao_atual() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._two_factor_registrar_sessao(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._two_factor_guarda_porta_de_valor() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.two_factor_exigir_sessao_verificada() FROM PUBLIC, anon;

REVOKE ALL ON FUNCTION public.two_factor_status() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.two_factor_verify(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.two_factor_confirm_setup(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.two_factor_disable(text) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.two_factor_exigir_sessao_verificada() TO authenticated;
GRANT EXECUTE ON FUNCTION public.two_factor_status() TO authenticated;
GRANT EXECUTE ON FUNCTION public.two_factor_verify(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.two_factor_confirm_setup(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.two_factor_disable(text) TO authenticated;
