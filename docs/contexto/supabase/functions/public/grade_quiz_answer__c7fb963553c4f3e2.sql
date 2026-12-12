CREATE OR REPLACE FUNCTION public.grade_quiz_answer(p_question_id uuid, p_option_id uuid, p_time_spent_ms integer DEFAULT NULL::integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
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
$function$
