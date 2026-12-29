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

  -- Um envio por vez por remetente: quem espera a trava já enxerga o anterior.
  PERFORM pg_advisory_xact_lock(hashtext('give_kudos'), hashtext(v_from::text));

  -- Vivos e apagados numa consulta só (mesmo retrato do banco).
  SELECT count(*) FILTER (WHERE e.created_at >= date_trunc('day', now() AT TIME ZONE 'America/Sao_Paulo') AT TIME ZONE 'America/Sao_Paulo'),
         count(*) FILTER (WHERE e.para = p_to_user_id::text)
    INTO v_hoje, v_par
    FROM (
      SELECT k.to_user_id::text AS para, k.created_at
        FROM public.kudos k
       WHERE k.from_user_id = v_from
      UNION ALL
      SELECT split_part(g.source_id, ':', 1), g.created_at
        FROM public.economy_grants g
       WHERE g.user_id = v_from AND g.kind = 'kudos_apagado'
         -- restaurado já conta como vivo
         AND NOT EXISTS (SELECT 1 FROM public.kudos k
                          WHERE k.id = split_part(g.source_id, ':', 2)::uuid)
    ) e
   WHERE e.created_at >= now() - interval '7 days';

  IF v_hoje >= c_limite_dia THEN
    RAISE EXCEPTION 'limite diario de kudos atingido (%)', c_limite_dia USING ERRCODE = '22023';
  END IF;

  IF v_par >= c_limite_par THEN
    RAISE EXCEPTION 'limite semanal de kudos para esta pessoa atingido (%)', c_limite_par USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.kudos (from_user_id, to_user_id, message, badge_id, is_public)
  VALUES (v_from, p_to_user_id, btrim(p_message), p_badge_id, COALESCE(p_is_public, true))
  RETURNING id INTO v_id;

  -- auth.uid() continua o remetente: é o que economy_reward_source exige para
  -- devolver o kudo, com o destinatário como dono do crédito. Se falhar, o kudo
  -- fica registrado e o XP pode ser creditado depois pelo mesmo sourceId.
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
$function$
