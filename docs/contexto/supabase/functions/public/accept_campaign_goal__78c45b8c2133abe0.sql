CREATE OR REPLACE FUNCTION public.accept_campaign_goal(p_campaign_id uuid, p_target numeric DEFAULT NULL::numeric)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_uid UUID := auth.uid();
  v_campaign public.sales_campaigns;
  v_target NUMERIC;
  v_row public.campaign_participants;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'nao autenticado';
  END IF;

  SELECT * INTO v_campaign FROM public.sales_campaigns WHERE id = p_campaign_id;
  IF v_campaign.id IS NULL THEN
    RAISE EXCEPTION 'campanha nao encontrada';
  END IF;

  v_target := COALESCE(NULLIF(p_target, 0), v_campaign.target_individual_default);
  IF v_target IS NULL OR v_target <= 0 THEN
    v_target := v_campaign.target_individual_default;
  END IF;
  IF v_campaign.target_global > 0 AND v_target > v_campaign.target_global THEN
    v_target := v_campaign.target_global;
  END IF;

  INSERT INTO public.campaign_participants (campaign_id, user_id, target_adjusted, accepted_at, declined_at)
  VALUES (p_campaign_id, v_uid, v_target, now(), NULL)
  ON CONFLICT (campaign_id, user_id) DO UPDATE
    SET target_adjusted = excluded.target_adjusted,
        accepted_at = now(),
        declined_at = NULL
  RETURNING * INTO v_row;

  RETURN jsonb_build_object('success', TRUE, 'participant', to_jsonb(v_row));
END;
$function$
