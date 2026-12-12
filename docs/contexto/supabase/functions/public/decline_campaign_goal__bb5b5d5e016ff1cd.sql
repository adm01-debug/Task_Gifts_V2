CREATE OR REPLACE FUNCTION public.decline_campaign_goal(p_campaign_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_uid UUID := auth.uid();
  v_row public.campaign_participants;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'nao autenticado';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.sales_campaigns WHERE id = p_campaign_id) THEN
    RAISE EXCEPTION 'campanha nao encontrada';
  END IF;

  INSERT INTO public.campaign_participants (campaign_id, user_id, declined_at, accepted_at)
  VALUES (p_campaign_id, v_uid, now(), NULL)
  ON CONFLICT (campaign_id, user_id) DO UPDATE
    SET declined_at = now(),
        accepted_at = NULL
  RETURNING * INTO v_row;

  RETURN jsonb_build_object('success', TRUE, 'participant', to_jsonb(v_row));
END;
$function$
