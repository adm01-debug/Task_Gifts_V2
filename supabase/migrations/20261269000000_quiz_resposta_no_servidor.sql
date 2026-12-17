-- 07-fato-forjavel-pelo-cliente, parte 4: a resposta do quiz volta a ser gravada.
--
-- `quizStatsService.recordAnswer` inseria direto em `quiz_answers`, mas a tabela
-- nunca teve GRANT de INSERT para `authenticated` nem policy de INSERT: a
-- gravacao falhava sempre e o servico devolvia `null` em silencio. Resultado
-- medido em producao: 5 linhas na tabela (todas de `service_role`) enquanto
-- `quiz_scores` ja tinha registro do mesmo periodo. Consequencia visivel:
-- `get_quiz_category_stats`, `getQuestionStats` e `getHardestQuestions`
-- devolviam zero para sempre, e as tres telas que dependem disso
-- (`QuizCategoryStats`, `QuestionStatsInline`, `HardestQuestionsRanking`)
-- mostravam estatistica vazia.
--
-- O patch ingenuo (abrir GRANT/policy de INSERT) manteria o cliente decidindo
-- `is_correct`, ou seja, o mesmo fato forjavel dos casos anteriores. A funcao
-- abaixo decide o acerto no servidor a partir de `quiz_options.is_correct` e
-- continua fechando a escrita direta.
--
-- `selected_option_id` nulo (tempo esgotado) e uma resposta em branco valida:
-- grava com `is_correct = false`, que e o que a UI conta como erro.

CREATE OR REPLACE FUNCTION public.quiz_registrar_resposta(
  p_question_id uuid,
  p_option_id uuid DEFAULT NULL,
  p_time_spent_ms integer DEFAULT 0
) RETURNS public.quiz_answers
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
$function$;

comment on function public.quiz_registrar_resposta(uuid, uuid, integer) is
  'Grava a resposta do quiz decidindo o acerto no servidor (quiz_options.is_correct).';

revoke all on function public.quiz_registrar_resposta(uuid, uuid, integer) from public;
revoke all on function public.quiz_registrar_resposta(uuid, uuid, integer) from anon;
grant execute on function public.quiz_registrar_resposta(uuid, uuid, integer) to authenticated;

-- Escrita direta segue proibida: o fato e da RPC.
revoke insert, update, delete on table public.quiz_answers from authenticated;
