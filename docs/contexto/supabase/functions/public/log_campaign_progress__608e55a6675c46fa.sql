CREATE OR REPLACE FUNCTION public.log_campaign_progress(p_campaign_id uuid, p_delta numeric, p_user_id uuid DEFAULT NULL::uuid, p_source text DEFAULT 'manual'::text, p_reference_id uuid DEFAULT NULL::uuid, p_note text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_uid UUID := auth.uid();
  v_target_uid UUID;
  v_campaign public.sales_campaigns;
  v_row public.campaign_participants;
  v_prev NUMERIC;
  v_next NUMERIC;
  v_prev_pct NUMERIC := 0;
  v_new_pct NUMERIC := 0;
  v_was_completed BOOLEAN := FALSE;
  v_just BOOLEAN := FALSE;
  v_milestone INTEGER := NULL;
  v_rule JSONB;
  v_xp INTEGER := 0;
  v_coins INTEGER := 0;
  v_credited INTEGER;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'nao autenticado';
  END IF;

  v_target_uid := COALESCE(p_user_id, v_uid);
  IF v_target_uid <> v_uid
     AND NOT (public.has_role(v_uid, 'admin'::public.app_role)
              OR public.has_role(v_uid, 'manager'::public.app_role)) THEN
    RAISE EXCEPTION 'so o proprio participante pode registrar o seu progresso';
  END IF;

  SELECT * INTO v_campaign FROM public.sales_campaigns WHERE id = p_campaign_id;
  IF v_campaign.id IS NULL THEN
    RAISE EXCEPTION 'campanha nao encontrada';
  END IF;

  SELECT * INTO v_row
    FROM public.campaign_participants
   WHERE campaign_id = p_campaign_id AND user_id = v_target_uid;

  v_prev := COALESCE(v_row.progress, 0);
  v_next := GREATEST(0, v_prev + COALESCE(p_delta, 0));
  v_was_completed := v_row.completed_at IS NOT NULL;
  IF COALESCE(v_row.target_adjusted, 0) > 0 THEN
    v_prev_pct := LEAST(100, (v_prev / v_row.target_adjusted) * 100);
  END IF;

  INSERT INTO public.campaign_participants (campaign_id, user_id, progress, accepted_at, target_adjusted)
  VALUES (
    p_campaign_id,
    v_target_uid,
    v_next,
    COALESCE(v_row.accepted_at, now()),
    COALESCE(v_row.target_adjusted, v_campaign.target_individual_default)
  )
  ON CONFLICT (campaign_id, user_id) DO UPDATE
    SET progress = excluded.progress,
        accepted_at = COALESCE(public.campaign_participants.accepted_at, now())
  RETURNING * INTO v_row;

  INSERT INTO public.campaign_progress_events
    (campaign_id, user_id, delta, previous_value, new_value, source, reference_id, note)
  VALUES (
    p_campaign_id, v_target_uid, COALESCE(p_delta, 0), v_prev, v_next,
    COALESCE(NULLIF(p_source, ''), 'manual'), p_reference_id, p_note
  );

  PERFORM public.recalc_campaign_progress_impl(p_campaign_id);

  SELECT * INTO v_row FROM public.campaign_participants WHERE id = v_row.id;

  IF COALESCE(v_row.target_adjusted, 0) > 0 THEN
    v_new_pct := LEAST(100, (v_row.progress / v_row.target_adjusted) * 100);
  END IF;

  IF NOT v_was_completed AND COALESCE(v_row.target_adjusted, 0) > 0
     AND v_row.progress >= v_row.target_adjusted THEN
    v_just := TRUE;
    v_rule := COALESCE(v_campaign.split_rule, '{}'::jsonb);
    v_xp := GREATEST(
      COALESCE(v_campaign.xp_reward, 0),
      ROUND(COALESCE((v_rule ->> 'xp_per_unit')::numeric, 0) * v_row.progress)
    );
    v_coins := GREATEST(
      COALESCE(v_campaign.coin_reward, 0),
      ROUND(COALESCE((v_rule ->> 'coin_per_unit')::numeric, 0) * v_row.progress)
    );

    UPDATE public.campaign_participants
       SET xp_earned = v_xp,
           coins_earned = v_coins,
           completed_at = COALESCE(completed_at, now())
     WHERE id = v_row.id
    RETURNING * INTO v_row;

    IF v_xp > 0 THEN
      SELECT c.amount INTO v_credited
        FROM public.economy_credit(v_target_uid, 'campaign', v_row.id::text, 'xp') c;
      v_xp := COALESCE(v_credited, 0);
    END IF;
    IF v_coins > 0 THEN
      SELECT c.amount INTO v_credited
        FROM public.economy_credit(v_target_uid, 'campaign', v_row.id::text, 'coins') c;
      v_coins := COALESCE(v_credited, 0);
    END IF;
  ELSIF v_new_pct > v_prev_pct THEN
    -- Marco de 25/50/75% cruzado nesta chamada (o maior). O cliente so anima;
    -- a decisao de qual marco foi cruzado fica aqui.
    v_milestone := CASE
      WHEN v_prev_pct < 75 AND v_new_pct >= 75 THEN 75
      WHEN v_prev_pct < 50 AND v_new_pct >= 50 THEN 50
      WHEN v_prev_pct < 25 AND v_new_pct >= 25 THEN 25
      ELSE NULL
    END;
  END IF;

  RETURN jsonb_build_object(
    'success', TRUE,
    'participant', to_jsonb(v_row),
    'just_completed', v_just,
    'milestone_crossed', v_milestone,
    'xp_awarded', v_xp,
    'coins_awarded', v_coins
  );
END;
$function$
