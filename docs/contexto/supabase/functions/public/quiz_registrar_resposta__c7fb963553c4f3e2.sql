CREATE OR REPLACE FUNCTION public.quiz_registrar_resposta(p_question_id uuid, p_option_id uuid DEFAULT NULL::uuid, p_time_spent_ms integer DEFAULT 0)
 RETURNS quiz_answers
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_existe boolean;
  v_correto boolean;
  v_linha public.quiz_answers;
begin
  if v_uid is null then
    raise exception 'sessao ausente' using errcode = '28000';
  end if;

  select true into v_existe from public.quiz_questions q where q.id = p_question_id;
  if v_existe is null then
    raise exception 'questao inexistente' using errcode = '22023';
  end if;

  if p_option_id is not null then
    select o.is_correct into v_correto
      from public.quiz_options o
     where o.id = p_option_id
       and o.question_id = p_question_id;
    if v_correto is null then
      raise exception 'opcao nao pertence a questao' using errcode = '22023';
    end if;
  end if;

  insert into public.quiz_answers (user_id, question_id, selected_option_id, is_correct, time_spent_ms)
  values (v_uid, p_question_id, p_option_id, coalesce(v_correto, false), greatest(coalesce(p_time_spent_ms, 0), 0))
  returning * into v_linha;

  return v_linha;
end;
$function$
