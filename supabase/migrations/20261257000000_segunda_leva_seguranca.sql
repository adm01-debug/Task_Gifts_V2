-- Segunda leva de seguranca: S10 (reset de senha), S15/S21/S22 (gabaritos dos
-- jogos, parte A) e S16 (bloqueio de login). Idempotente: rodar 2x nao falha.
--
-- Bloco 1 - S10: gestor de time (team_members.is_manager) so aprova, rejeita e
--   ve pedido de reset de membro comum do proprio departamento. Pedido de admin,
--   de app_role manager, de outro gestor ou o proprio so um admin revisa. O
--   cliente perde INSERT/UPDATE direto na tabela, e anon perde
--   request_password_reset(uuid) (o fluxo anonimo e o por e-mail).
-- Bloco 2 - S15/S22/S21 (parte A): authenticated deixa de ler
--   wager_questions.correct_option/explanation e sequence_steps; o gabarito do
--   quiz para /quiz/admin passa a ter RPC propria (get_quiz_options_admin);
--   50/50 e ajudas ficam deterministicas; grade_quiz_answer grava a resposta
--   em quiz_answers e o INSERT direto do cliente acaba. A parte B (quiz_options
--   sem is_correct) fica para PR posterior ao deploy do front.
-- Bloco 3 - S16: log_login_attempt e check_login_lockout so para service_role.
--   O aviso de tentativas passa a ser calculado no navegador
--   (src/hooks/useLoginLockout.ts). Ordem de deploy: front primeiro.
--
-- Provas: scripts/db-tests/segunda-leva.sql (esquema esquema-segunda-leva.sql).

-- =====================================================================
-- BLOCO 1 - S10: redefinicao de senha
-- =====================================================================
-- 1) Regra única de quem pode revisar (aprovar, rejeitar ou ver) o pedido de reset de um alvo.
--    Admin: qualquer alvo (admin só é revisado por admin).
--    Gestor de time: só membro comum do mesmo departamento, ou seja, alvo sem app_role
--    admin/manager, que não é gestor de nenhum time e não é ele mesmo.
CREATE OR REPLACE FUNCTION public.pode_revisar_reset_senha(p_alvo uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT auth.uid() IS NOT NULL
     AND p_alvo IS NOT NULL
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
$function$;

REVOKE ALL ON FUNCTION public.pode_revisar_reset_senha(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pode_revisar_reset_senha(uuid) TO authenticated, service_role;

-- 2) approve: corpo idêntico ao de produção; só a guarda de autorização muda.
CREATE OR REPLACE FUNCTION public.approve_password_reset(p_request_id uuid, p_notes text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid;
  v_expires_at timestamptz;
  v_reset_token uuid := gen_random_uuid();
  v_updated integer;
BEGIN
  SELECT user_id, expires_at INTO v_user_id, v_expires_at
  FROM password_reset_requests
  WHERE id = p_request_id;

  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Solicitação não encontrada');
  END IF;

  -- S10: gestor não aprova alvo de papel igual ou superior (admin, manager, outro gestor, ele mesmo).
  IF NOT public.pode_revisar_reset_senha(v_user_id) THEN
    RETURN jsonb_build_object('success', false, 'error', 'Sem permissão para aprovar esta solicitação');
  END IF;

  IF v_expires_at < now() THEN
    UPDATE password_reset_requests
       SET status = 'expired', updated_at = now()
     WHERE id = p_request_id
       AND status = 'pending';
    RETURN jsonb_build_object('success', false, 'error', 'Solicitação expirada');
  END IF;

  UPDATE password_reset_requests
     SET status = 'approved',
         reviewed_by = auth.uid(),
         reviewed_at = now(),
         review_notes = p_notes,
         reset_token = v_reset_token,
         reset_token_expires_at = now() + INTERVAL '1 hour',
         updated_at = now()
   WHERE id = p_request_id
     AND status = 'pending';

  GET DIAGNOSTICS v_updated = ROW_COUNT;

  IF v_updated = 0 THEN
    RETURN jsonb_build_object('success', false, 'error', 'Solicitação não está mais pendente');
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'reset_token', v_reset_token,
    'user_id', v_user_id
  );
END;
$function$;

-- 3) reject: mesma guarda (corpo de produção, só a autorização muda).
CREATE OR REPLACE FUNCTION public.reject_password_reset(p_request_id uuid, p_notes text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid;
  v_updated integer;
BEGIN
  SELECT user_id INTO v_user_id
  FROM password_reset_requests
  WHERE id = p_request_id;

  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Solicitação não encontrada');
  END IF;

  IF NOT public.pode_revisar_reset_senha(v_user_id) THEN
    RETURN jsonb_build_object('success', false, 'error', 'Sem permissão para rejeitar esta solicitação');
  END IF;

  UPDATE password_reset_requests
     SET status = 'rejected',
         reviewed_by = auth.uid(),
         reviewed_at = now(),
         review_notes = p_notes,
         updated_at = now()
   WHERE id = p_request_id
     AND status = 'pending';

  GET DIAGNOSTICS v_updated = ROW_COUNT;

  IF v_updated = 0 THEN
    RETURN jsonb_build_object('success', false, 'error', 'Solicitação não está mais pendente');
  END IF;

  RETURN jsonb_build_object('success', true);
END;
$function$;

-- 4) Lista de pendentes: o gestor só vê o que pode aprovar (mesma assinatura e colunas).
CREATE OR REPLACE FUNCTION public.get_pending_password_reset_requests()
 RETURNS TABLE(id uuid, user_id uuid, email text, display_name text, requested_at timestamp with time zone, expires_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT r.id,
         r.user_id,
         u.email::text AS email,
         COALESCE(
           NULLIF(p.display_name, ''),
           NULLIF(split_part(coalesce(u.email, ''), '@', 1), '')
         ) AS display_name,
         r.requested_at,
         r.expires_at
  FROM public.password_reset_requests r
  LEFT JOIN public.profiles p ON p.id = r.user_id
  LEFT JOIN auth.users u ON u.id = r.user_id
  WHERE r.status = 'pending'
    AND public.pode_revisar_reset_senha(r.user_id)
  ORDER BY r.requested_at ASC;
END;
$function$;

-- CREATE OR REPLACE preserva os ACLs; reafirmo o estado esperado.
REVOKE ALL ON FUNCTION public.approve_password_reset(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.reject_password_reset(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_pending_password_reset_requests() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.approve_password_reset(uuid, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.reject_password_reset(uuid, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_pending_password_reset_requests() TO authenticated, service_role;

-- 5) Pedido por uuid sem login: o fluxo anônimo é request_password_reset_by_email (5/h, resposta cega).
REVOKE EXECUTE ON FUNCTION public.request_password_reset(uuid) FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION public.request_password_reset(uuid) TO authenticated, service_role;

-- 6) Escrita direta via PostgREST. O grant é da tabela inteira (attacl nulo em todas as colunas),
--    então revogar só a coluna reset_token não teria efeito. Todas as escritas legítimas passam
--    pelas RPCs SECURITY DEFINER (dono postgres, dono da tabela, RLS não forçada).
REVOKE INSERT, UPDATE ON public.password_reset_requests FROM authenticated, anon;
DROP POLICY IF EXISTS "Managers can update team password reset requests" ON public.password_reset_requests;
-- A policy "Users can create own password reset requests" (INSERT) fica inerte sem o grant de INSERT.

-- 7) Leitura: o gestor deixa de ler (inclusive o reset_token de) pedidos de alvo que não pode revisar.
--    A policy "Users can view own password reset requests" continua: o titular lê o próprio pedido.
DROP POLICY IF EXISTS "Managers can view team password reset requests" ON public.password_reset_requests;
CREATE POLICY "Managers can view team password reset requests"
  ON public.password_reset_requests
  AS PERMISSIVE FOR SELECT TO authenticated
  USING (public.pode_revisar_reset_senha(user_id));

-- Verificação pós-aplicação (só leitura):
-- SELECT has_table_privilege('authenticated','public.password_reset_requests','UPDATE'),   -- esperado false
--        has_table_privilege('authenticated','public.password_reset_requests','INSERT'),   -- esperado false
--        has_table_privilege('authenticated','public.password_reset_requests','SELECT'),   -- esperado true
--        has_function_privilege('anon','public.request_password_reset(uuid)','EXECUTE'),  -- esperado false
--        has_function_privilege('anon','public.request_password_reset_by_email(text)','EXECUTE'), -- esperado true
--        has_function_privilege('anon','public.reset_password_with_token(uuid,text)','EXECUTE'),   -- esperado true
--        has_function_privilege('anon','public.pode_revisar_reset_senha(uuid)','EXECUTE');        -- esperado false
-- SELECT policyname, cmd FROM pg_policies WHERE tablename='password_reset_requests';
--   esperado: 'Managers can view team…' (SELECT), 'Users can view own…' (SELECT), 'Users can create own…' (INSERT, inerte)

-- =====================================================================
-- BLOCO 2 - S15/S22/S21 (parte A): gabaritos dos jogos
-- Compativel com o front atual. A parte B (REVOKE SELECT de
-- quiz_options.is_correct) NAO entra aqui: so depois do deploy do front que le
-- o gabarito por get_quiz_options_admin.
-- =====================================================================
-- ---------- S15: Pergunta do Dia (wager_questions) ----------
-- Jogador: gabarito só via get_daily_wager, depois de apostar.
-- Admin/manager: lê via list_wager_questions. Ambas são SECURITY DEFINER (dono postgres).
-- Pendente (fora daqui): manager ainda pode ler o gabarito de hoje por list_wager_questions e apostar.
REVOKE SELECT ON TABLE public.wager_questions FROM authenticated;
REVOKE SELECT (correct_option, explanation) ON public.wager_questions FROM authenticated;
GRANT SELECT (id, question, options, difficulty, base_multiplier, max_stake,
              scheduled_date, is_active, created_by, created_at, updated_at)
  ON public.wager_questions TO authenticated;

-- ---------- S22: Sequência (sequence_steps) ----------
-- Jogador: etapas só via get_sequence_play_set (SECURITY DEFINER, sem position).
-- Admin (/sequencia/admin, role="admin"): continua lendo pela policy sequence_steps_admin_all.
DROP POLICY IF EXISTS sequence_steps_user_select ON public.sequence_steps;

-- ---------- S21: Quiz ----------
-- 1) Leitura do gabarito para /quiz/admin (gestor ou admin), usada pelo front novo.
CREATE OR REPLACE FUNCTION public.get_quiz_options_admin(p_question_ids uuid[])
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Não autenticado' USING ERRCODE = '42501'; END IF;
  IF NOT (public.has_role(v_uid, 'admin'::app_role) OR public.has_role(v_uid, 'manager'::app_role)) THEN
    RAISE EXCEPTION 'Sem permissão' USING ERRCODE = '42501';
  END IF;
  RETURN COALESCE((
    SELECT jsonb_agg(jsonb_build_object(
             'id', o.id, 'question_id', o.question_id, 'text', o.text,
             'is_correct', o.is_correct, 'order_index', o.order_index, 'created_at', o.created_at)
           ORDER BY o.question_id, o.order_index)
      FROM public.quiz_options o
     WHERE o.question_id = ANY (COALESCE(p_question_ids, ARRAY[]::uuid[]))
  ), '[]'::jsonb);
END;
$function$;
REVOKE ALL ON FUNCTION public.get_quiz_options_admin(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_quiz_options_admin(uuid[]) TO authenticated, service_role;

-- 2) 50/50 determinístico por (usuário, alternativa): chamar de novo devolve as mesmas 2 erradas.
CREATE OR REPLACE FUNCTION public.quiz_fifty_fifty(p_question_id uuid)
 RETURNS uuid[]
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT COALESCE(array_agg(x.id), ARRAY[]::uuid[])
    FROM (SELECT o.id
            FROM public.quiz_options o
            JOIN public.quiz_questions qq ON qq.id = o.question_id AND qq.is_active
           WHERE o.question_id = p_question_id AND o.is_correct = false AND auth.uid() IS NOT NULL
           ORDER BY md5(o.id::text || auth.uid()::text)
           LIMIT 2) x;
$function$;

-- 3) Plateia/ligação determinísticas por (usuário, pergunta, ajuda): sem voto de maioria.
--    Saída igual à da versão em produção.
CREATE OR REPLACE FUNCTION public.get_quiz_lifeline(p_question_id uuid, p_kind text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_uid uuid := auth.uid(); v_seed text;
  v_correct uuid; v_ids uuid[]; v_result jsonb := '[]'::jsonb;
  v_correct_pct integer; v_rest integer; v_id uuid; v_share integer; v_used integer := 0;
  v_others uuid[]; v_i integer := 0;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Não autenticado'; END IF;
  IF p_kind NOT IN ('audience', 'phone') THEN RAISE EXCEPTION 'Ajuda inválida'; END IF;
  v_seed := v_uid::text || ':' || p_question_id::text || ':' || p_kind || ':';
  SELECT array_agg(o.id ORDER BY o.order_index) INTO v_ids
    FROM public.quiz_options o JOIN public.quiz_questions qq ON qq.id = o.question_id AND qq.is_active
   WHERE o.question_id = p_question_id;
  IF v_ids IS NULL OR array_length(v_ids, 1) IS NULL THEN RAISE EXCEPTION 'Pergunta inválida'; END IF;
  SELECT o.id INTO v_correct FROM public.quiz_options o WHERE o.question_id = p_question_id AND o.is_correct LIMIT 1;
  -- 20% de chance de a ajuda "errar", agora fixa pela semente
  IF (('x' || substr(md5(v_seed || 'erro'), 1, 8))::bit(32)::bigint)::numeric / 4294967296 < 0.2 THEN
    SELECT o.id INTO v_correct FROM public.quiz_options o
     WHERE o.question_id = p_question_id AND o.id <> v_correct
     ORDER BY md5(o.id::text || v_seed) LIMIT 1;
  END IF;
  IF p_kind = 'phone' THEN
    RETURN jsonb_build_object('suggested_option_id', v_correct,
      'confidence', (60 + floor((('x' || substr(md5(v_seed || 'conf'), 1, 8))::bit(32)::bigint)::numeric / 4294967296 * 35))::int);
  END IF;
  v_correct_pct := 45 + floor((('x' || substr(md5(v_seed || 'pct'), 1, 8))::bit(32)::bigint)::numeric / 4294967296 * 35)::int;
  v_rest := 100 - v_correct_pct;
  SELECT array_agg(x) INTO v_others FROM unnest(v_ids) x WHERE x <> v_correct;
  FOREACH v_id IN ARRAY COALESCE(v_others, ARRAY[]::uuid[]) LOOP
    v_i := v_i + 1;
    IF v_i = array_length(v_others, 1) THEN
      v_share := v_rest - v_used;
    ELSE
      v_share := GREATEST(0, floor((('x' || substr(md5(v_seed || 'parte' || v_i), 1, 8))::bit(32)::bigint)::numeric / 4294967296 * (v_rest - v_used))::int);
    END IF;
    v_used := v_used + v_share;
    v_result := v_result || jsonb_build_array(jsonb_build_object('option_id', v_id, 'percent', v_share));
  END LOOP;
  v_result := v_result || jsonb_build_array(jsonb_build_object('option_id', v_correct, 'percent', v_correct_pct));
  RETURN jsonb_build_object('distribution', v_result);
END;
$function$;

-- 4) grade_quiz_answer grava a resposta (verdade do servidor) ANTES de revelar o gabarito.
--    Os parâmetros nomeados antigos (p_question_id, p_option_id) continuam valendo, porque o 3º tem DEFAULT.
--    As duas versões NÃO podem coexistir (a chamada com 2 args ficaria ambígua), daí o DROP.
DROP FUNCTION IF EXISTS public.grade_quiz_answer(uuid, uuid);
CREATE OR REPLACE FUNCTION public.grade_quiz_answer(p_question_id uuid, p_option_id uuid, p_time_spent_ms integer DEFAULT NULL)
 RETURNS jsonb
 LANGUAGE plpgsql
 VOLATILE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_uid uuid := auth.uid(); v_correct_id uuid; v_explanation text;
  v_is_correct boolean; v_answer_id uuid;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Não autenticado'; END IF;
  SELECT qq.explanation INTO v_explanation FROM public.quiz_questions qq
   WHERE qq.id = p_question_id AND qq.is_active = true;
  IF NOT FOUND THEN RAISE EXCEPTION 'Pergunta inválida'; END IF;
  IF p_option_id IS NULL OR NOT EXISTS (
       SELECT 1 FROM public.quiz_options o WHERE o.id = p_option_id AND o.question_id = p_question_id) THEN
    RAISE EXCEPTION 'Alternativa inválida';
  END IF;
  SELECT o.id INTO v_correct_id FROM public.quiz_options o
   WHERE o.question_id = p_question_id AND o.is_correct LIMIT 1;
  v_is_correct := COALESCE(p_option_id = v_correct_id, false);
  INSERT INTO public.quiz_answers (user_id, question_id, selected_option_id, is_correct, time_spent_ms)
  VALUES (v_uid, p_question_id, p_option_id, v_is_correct,
          CASE WHEN p_time_spent_ms IS NULL THEN NULL ELSE LEAST(GREATEST(p_time_spent_ms, 0), 3600000) END)
  RETURNING id INTO v_answer_id;
  RETURN jsonb_build_object('is_correct', v_is_correct, 'correct_option_id', v_correct_id,
                            'explanation', v_explanation, 'answer_id', v_answer_id);
END;
$function$;
REVOKE ALL ON FUNCTION public.grade_quiz_answer(uuid, uuid, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.grade_quiz_answer(uuid, uuid, integer) TO authenticated, service_role;

-- 5) quiz_answers deixa de aceitar INSERT direto do cliente (is_correct forjável).
--    Quem grava é a RPC acima: SECURITY DEFINER, dono postgres com BYPASSRLS, e a tabela não tem FORCE RLS.
--    O recordAnswer do bundle atual recebe 42501 e engole o erro (quizStatsService.ts:46-49): sem toast e sem duplicar,
--    mas gera um evento no Sentry por resposta (loggingService.ts, captureException).
DROP POLICY IF EXISTS "Users can insert own answers" ON public.quiz_answers;
REVOKE INSERT ON TABLE public.quiz_answers FROM authenticated;

-- =====================================================================
-- BLOCO 3 - S16: bloqueio de login sem anon
-- =====================================================================
-- S16: impedir que terceiros bloqueiem o login de outra pessoa.
-- Antes (prod 2026-12-12): log_login_attempt e check_login_lockout com EXECUTE
-- para anon e authenticated (vindo de 20261226120000..., lista anon_ok).
-- Qualquer pessoa sem login gravava falhas para qualquer e-mail (a tela da
-- vitima travava 5/15/30 min, renovavel), lia quantas falhas um e-mail teve e,
-- escolhendo p_ip_address, criava 1 blocked_ips + 1 security_alert 'medium'
-- por IP inventado (poluia painel, top_blocked_ips e digest semanal).
-- O bloqueio nunca foi controle de servidor: o Supabase Auth confere a senha e
-- blocked_ips nao e aplicado em lugar nenhum. O aviso de tentativas passa a ser
-- calculado no navegador (src/hooks/useLoginLockout.ts).
-- service_role mantem EXECUTE (caminho futuro: edge/Auth hook com IP real).
-- check_login_lockout continua sendo chamada por dentro de log_login_attempt
-- (SECURITY DEFINER, dono postgres), o que nao depende de grant de anon.
-- ATENCAO: pg_default_acl do schema public da EXECUTE a anon/authenticated em
-- toda funcao nova. Se alguem fizer DROP + CREATE destas funcoes, repetir o REVOKE.
-- Idempotente: REVOKE/GRANT/COMMENT repetidos nao falham; funcao ausente e pulada.
DO $$
DECLARE
  v_fn text;
  v_comentario text;
BEGIN
  FOR v_fn, v_comentario IN
    SELECT lista.fn, lista.comentario
    FROM (VALUES
      ('public.log_login_attempt(text,inet,text,text,text)',
       'S16: so service_role. O navegador nao registra mais tentativa (e-mail/IP vinham do cliente e permitiam bloquear terceiros e forjar blocked_ips).'),
      ('public.check_login_lockout(text)',
       'S16: so service_role (e chamada interna de log_login_attempt). O aviso de bloqueio da tela e local ao navegador.')
    ) AS lista(fn, comentario)
  LOOP
    IF to_regprocedure(v_fn) IS NULL THEN
      RAISE NOTICE 'S16: % nao existe, pulando', v_fn;
      CONTINUE;
    END IF;

    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon, authenticated', v_fn);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', v_fn);
    EXECUTE format('COMMENT ON FUNCTION %s IS %L', v_fn, v_comentario);

    -- Trava: se algum grant sobrou (ex.: via outro papel herdado), aborta a migration.
    IF has_function_privilege('anon', v_fn, 'EXECUTE')
       OR has_function_privilege('authenticated', v_fn, 'EXECUTE') THEN
      RAISE EXCEPTION 'S16: % ainda executavel por anon/authenticated', v_fn;
    END IF;
  END LOOP;
END
$$;

-- Conferencia pos-aplicacao (esperado: false, false, false, false, true, true, true):
-- SELECT has_function_privilege('anon','public.log_login_attempt(text,inet,text,text,text)','EXECUTE'),
--        has_function_privilege('authenticated','public.log_login_attempt(text,inet,text,text,text)','EXECUTE'),
--        has_function_privilege('anon','public.check_login_lockout(text)','EXECUTE'),
--        has_function_privilege('authenticated','public.check_login_lockout(text)','EXECUTE'),
--        has_function_privilege('service_role','public.log_login_attempt(text,inet,text,text,text)','EXECUTE'),
--        has_function_privilege('service_role','public.check_login_lockout(text)','EXECUTE'),
--        has_function_privilege('authenticated','public.reset_login_attempts(text)','EXECUTE');
--
-- Reversao (se precisar):
-- GRANT EXECUTE ON FUNCTION public.log_login_attempt(text,inet,text,text,text) TO anon, authenticated;
-- GRANT EXECUTE ON FUNCTION public.check_login_lockout(text) TO anon, authenticated;
NOTIFY pgrst, 'reload schema';
