CREATE OR REPLACE FUNCTION public.bulk_enroll_campaign(p_campaign_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_uid UUID := auth.uid();
  v_campaign public.sales_campaigns;
  v_count INTEGER := 0;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'nao autenticado';
  END IF;
  IF NOT (public.has_role(v_uid, 'admin'::public.app_role)
          OR public.has_role(v_uid, 'manager'::public.app_role)) THEN
    RAISE EXCEPTION 'somente admin ou gestor pode inscrever a equipe';
  END IF;

  SELECT * INTO v_campaign FROM public.sales_campaigns WHERE id = p_campaign_id;
  IF v_campaign.id IS NULL THEN
    RAISE EXCEPTION 'campanha nao encontrada';
  END IF;

  WITH alvo AS (
    SELECT tm.user_id
      FROM public.team_members tm
     WHERE v_campaign.department_id IS NOT NULL
       AND tm.department_id = v_campaign.department_id
       AND tm.user_id IS NOT NULL
    UNION
    SELECT pr.id
      FROM public.profiles_public pr
     WHERE v_campaign.department_id IS NULL
  ), inseridos AS (
    INSERT INTO public.campaign_participants (campaign_id, user_id, target_adjusted, accepted_at, declined_at)
    SELECT p_campaign_id, a.user_id, v_campaign.target_individual_default, now(), NULL
      FROM alvo a
    ON CONFLICT (campaign_id, user_id) DO UPDATE
      SET target_adjusted = excluded.target_adjusted,
          accepted_at = now(),
          declined_at = NULL
    RETURNING user_id
  )
  SELECT count(*) INTO v_count FROM inseridos;

  RETURN jsonb_build_object('success', TRUE, 'enrolled', v_count);
END;
$function$
