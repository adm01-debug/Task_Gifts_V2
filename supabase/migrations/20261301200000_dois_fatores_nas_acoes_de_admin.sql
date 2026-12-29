-- =============================================================================
-- Verificação em duas etapas também nas ações de administração
-- -----------------------------------------------------------------------------
-- 20261275000000 passou a exigir o segundo fator em seis tabelas. Fora delas,
-- com a senha e sem o código, a API ainda lia dados e executava ações de admin
-- e gestor (permissões de papel, promoções, certificações, reset de senha).
--
-- Todas essas portas perguntam has_role(auth.uid(), ...), em RPC ou em policy.
-- O papel de admin/gestor do próprio chamador passa a valer só com a sessão
-- verificada. Quem não ativou o 2FA não muda em nada; consulta sobre o papel de
-- OUTRA pessoa, cron e service_role também não.
--
-- Corrigido junto, em give_kudos: ela trocava o sub do JWT para o destinatário
-- antes de creditar. economy_reward_source só reconhece o kudo quando
-- auth.uid() é o REMETENTE, então o XP nunca era creditado a ninguém (ficava
-- revogado como 'sem_fato_previo'); com 2FA no destinatário a guarda ainda
-- conferia a conta dele contra a sessão do remetente. A troca saiu. O XP passa
-- a chegar nos kudos novos; os já enviados não são recalculados.
--
-- Idempotente. Não altera dado existente.
-- =============================================================================

CREATE OR REPLACE FUNCTION public._two_factor_sessao_liberada()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
  SELECT auth.uid() IS NULL
      OR NOT EXISTS (
           SELECT 1 FROM public.user_two_factor
            WHERE user_id = auth.uid() AND is_enabled)
      OR EXISTS (
           SELECT 1 FROM public.two_factor_sessions
            WHERE user_id = auth.uid()
              AND session_id = public._two_factor_sessao_atual()
              AND expires_at > now());
$$;

REVOKE ALL ON FUNCTION public._two_factor_sessao_liberada() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.two_factor_exigir_sessao_verificada()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
BEGIN
  IF public._two_factor_sessao_liberada() THEN
    RETURN;
  END IF;

  RAISE EXCEPTION 'verificação em duas etapas necessária para esta sessão'
    USING ERRCODE = '42501',
          HINT = 'Confirme o código do aplicativo autenticador para continuar.';
END;
$$;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  )
  -- Papel privilegiado do próprio chamador exige o segundo fator, se ele tiver.
  AND (
    _role NOT IN ('admin', 'manager')
    OR _user_id IS DISTINCT FROM auth.uid()
    OR public._two_factor_sessao_liberada()
  )
$$;

CREATE OR REPLACE FUNCTION public.is_org_admin(_user_id uuid, _org_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.org_members
    WHERE user_id = _user_id AND org_id = _org_id AND role = 'admin'
  )
  AND (_user_id IS DISTINCT FROM auth.uid() OR public._two_factor_sessao_liberada());
$$;

-- O ramo do gestor de equipe não passa por has_role (team_members.is_manager).
CREATE OR REPLACE FUNCTION public.pode_revisar_reset_senha(p_alvo uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT auth.uid() IS NOT NULL
     AND p_alvo IS NOT NULL
     AND public._two_factor_sessao_liberada()
     AND (
       public.has_role(auth.uid(), 'admin'::app_role)
       OR (
             p_alvo <> auth.uid()
         AND NOT public.has_role(p_alvo, 'admin'::app_role)
         AND NOT public.has_role(p_alvo, 'manager'::app_role)
         AND NOT EXISTS (
               SELECT 1 FROM public.team_members tx
                WHERE tx.user_id = p_alvo AND tx.is_manager = true)
         AND EXISTS (
               SELECT 1
                 FROM public.team_members tm1
                 JOIN public.team_members tm2 ON tm2.department_id = tm1.department_id
                WHERE tm1.user_id = auth.uid()
                  AND tm1.is_manager = true
                  AND tm2.user_id = p_alvo)
       )
     );
$$;

-- Portas que não passam por has_role: três têm policy de admin lendo user_roles
-- direto, e nine_box_evaluations aceita gravação do gestor por
-- team_members.is_manager.
DO $$
DECLARE
  v_tabela text;
BEGIN
  FOREACH v_tabela IN ARRAY ARRAY['goal_templates', 'geo_settings', 'geo_allowed_countries', 'nine_box_evaluations'] LOOP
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

-- Só troca o corpo que ainda tem o defeito (a troca do sub). Uma give_kudos mais
-- nova, já sem ele (20261301300000 traz trava e contagem de elogio apagado), não
-- é sobrescrita quando este arquivo é aplicado ou reaplicado depois dela.
DO $guarda$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_proc
     WHERE oid = to_regprocedure('public.give_kudos(uuid,text,uuid,boolean)')
       AND prosrc LIKE '%request.jwt.claim.sub%'
  ) THEN
    EXECUTE $ddl$
CREATE OR REPLACE FUNCTION public.give_kudos(p_to_user_id uuid, p_message text, p_badge_id uuid DEFAULT NULL::uuid, p_is_public boolean DEFAULT true)
 RETURNS TABLE(kudos_id uuid, enviados_hoje integer, xp_creditado integer, xp_repetido boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
BEGIN
  IF v_from IS NULL THEN
    RAISE EXCEPTION 'nao autenticado' USING ERRCODE = '28000';
  END IF;

  -- Antes de gravar: a guarda de economy_grants também recusaria, mas dentro do
  -- bloco que engole o erro, e o kudo ficaria sem XP.
  PERFORM public.two_factor_exigir_sessao_verificada();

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

  -- O chamador continua sendo o remetente: é a ele que economy_reward_source
  -- entrega o fato; o crédito vai para p_to_user_id. Se falhar, o kudo fica
  -- registrado (a trava de economy_grants impede creditar em dobro).
  BEGIN
    SELECT c.amount, c.already INTO v_xp, v_already
      FROM public.economy_credit(p_to_user_id, 'kudos', v_id::text, 'xp', 0) c;
  EXCEPTION WHEN OTHERS THEN
    v_xp := 0;
    v_already := true;
    RAISE WARNING 'give_kudos: credito de XP falhou para o kudo %: %', v_id, SQLERRM;
  END;

  RETURN QUERY SELECT v_id, v_hoje + 1, COALESCE(v_xp, 0), COALESCE(v_already, false);
END;
$function$;
    $ddl$;
  END IF;
END
$guarda$;
