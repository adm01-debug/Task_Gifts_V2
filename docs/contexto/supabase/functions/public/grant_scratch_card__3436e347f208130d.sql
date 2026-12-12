CREATE OR REPLACE FUNCTION public.grant_scratch_card(p_source text, p_source_ref text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user UUID := auth.uid();
  v_modulo UUID;
  v_key TEXT;
  v_key_antiga TEXT;
  v_id UUID;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Não autenticado'; END IF;
  IF p_source NOT IN ('task','training','quest','campaign','manual') THEN RAISE EXCEPTION 'origem inválida'; END IF;
  IF p_source <> 'training' THEN
    RAISE EXCEPTION 'raspadinha desta origem só é concedida pelo servidor' USING ERRCODE = '42501';
  END IF;

  BEGIN
    v_modulo := NULLIF(btrim(p_source_ref), '')::uuid;
  EXCEPTION WHEN invalid_text_representation THEN
    RAISE EXCEPTION 'referência de origem inválida' USING ERRCODE = '22023';
  END;

  IF v_modulo IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.module_progress mp
     WHERE mp.user_id = v_user AND mp.module_id = v_modulo AND mp.completed_at IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'módulo não concluído' USING ERRCODE = '42501';
  END IF;

  v_key := 'grant:' || v_user::text || ':training:' || v_modulo::text;
  v_key_antiga := 'grant:training:' || v_modulo::text;

  PERFORM pg_advisory_xact_lock(hashtext('scratch_card:' || v_user::text));
  SELECT id INTO v_id FROM public.scratch_cards
   WHERE user_id = v_user AND dedupe_key IN (v_key, v_key_antiga)
   LIMIT 1;
  IF FOUND THEN RETURN jsonb_build_object('success', true, 'replayed', true, 'card_id', v_id); END IF;

  INSERT INTO public.scratch_cards (user_id, source, source_ref, dedupe_key)
  VALUES (v_user, 'training', v_modulo::text, v_key)
  RETURNING id INTO v_id;
  RETURN jsonb_build_object('success', true, 'replayed', false, 'card_id', v_id);
END;
$function$
