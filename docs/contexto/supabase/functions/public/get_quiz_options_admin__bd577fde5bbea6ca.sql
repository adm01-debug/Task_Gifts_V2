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
$function$
