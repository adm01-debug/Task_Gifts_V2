-- 07-fato-forjavel-pelo-cliente, parte 5: o placar do quiz sai do cliente.
--
-- `quizService.saveScore` inseria direto em `quiz_scores` com `score`,
-- `correct_answers`, `total_questions` e `streak_bonus` escolhidos pelo
-- navegador. A policy de INSERT so conferia `user_id`, entao qualquer sessao
-- autenticada podia gravar 999999 pontos sem jogar e subir ao topo de
-- `getDailyRanking` (a UI mostra o placar do dia como competicao).
--
-- A resposta individual ja e decidida no servidor desde 20261269000000:
-- `grade_quiz_answer` (clique) e `quiz_registrar_resposta` (tempo esgotado)
-- gravam em `quiz_answers` com `is_correct` vindo de `quiz_options`. A funcao
-- abaixo deriva o placar dessa tabela e reaplica a regra de cada jogo:
--   magic_cards -> soma dos `points` das questoes acertadas mais o bonus de
--                  sequencia (10% dos pontos por acerto consecutivo a partir do
--                  terceiro acerto, igual a `MagicCardQuiz.handleAnswer`);
--   millionaire  -> premio da escada (`PRIZE_LADDER`) pelos acertos
--                  consecutivos iniciais, porque a partida para no primeiro erro.
--
-- Resposta duplicada da mesma questao no dia (jogador repetiu a rodada) conta
-- pela ultima resposta registrada.

CREATE OR REPLACE FUNCTION public.quiz_registrar_score(
  p_quiz_type text,
  p_question_ids uuid[]
) RETURNS public.quiz_scores
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  v_ladder integer[] := array[100, 200, 300, 500, 1000, 2000, 4000, 8000, 16000, 32000, 64000, 125000, 250000, 500000, 1000000];
  v_total integer := coalesce(cardinality(p_question_ids), 0);
  v_vistas integer := 0;
  v_corretas integer := 0;
  v_consecutivas integer := 0;
  v_parou boolean := false;
  v_streak integer := 0;
  v_pontos_base integer := 0;
  v_score integer := 0;
  v_checkpoint integer;
  v_cp integer;
  r record;
  v_linha public.quiz_scores;
begin
  if v_uid is null then
    raise exception 'sessao ausente' using errcode = '28000';
  end if;

  if p_quiz_type not in ('magic_cards', 'millionaire') then
    raise exception 'tipo de quiz invalido' using errcode = '22023';
  end if;

  if v_total = 0 then
    raise exception 'nenhuma questao informada' using errcode = '22023';
  end if;

  for r in
    with ultima as (
      select distinct on (a.question_id)
             a.question_id, a.is_correct, a.created_at
        from public.quiz_answers a
       where a.user_id = v_uid
         and a.question_id = any (p_question_ids)
         and (a.created_at at time zone 'America/Sao_Paulo')::date = v_hoje
       order by a.question_id, a.created_at desc
    )
    select u.question_id, u.is_correct, coalesce(q.points, 0) as points
      from ultima u
      join public.quiz_questions q on q.id = u.question_id
     order by u.created_at
  loop
    v_vistas := v_vistas + 1;

    if r.is_correct then
      v_corretas := v_corretas + 1;
      v_pontos_base := v_pontos_base + r.points;
      if p_quiz_type = 'magic_cards' then
        v_score := v_score + r.points
          + case when v_streak >= 2 then floor(r.points * 0.1 * v_streak)::integer else 0 end;
      end if;
      if not v_parou then
        v_consecutivas := v_consecutivas + 1;
      end if;
      v_streak := v_streak + 1;
    else
      v_parou := true;
      v_streak := 0;
    end if;
  end loop;

  if v_vistas = 0 then
    raise exception 'nenhuma resposta registrada hoje' using errcode = '22023';
  end if;

  -- `MillionaireQuiz` so garante premio quando o jogador para por conta propria
  -- (`Parar`) ou chega ao fim; terminar por erro deixa apenas o ultimo
  -- checkpoint da escada (niveis 4, 9 e 14), igual a `guaranteedPrize`.
  if p_quiz_type = 'millionaire' then
    if v_consecutivas = 0 then
      v_score := 0;
    elsif not v_parou then
      v_score := v_ladder[least(v_vistas, array_length(v_ladder, 1))];
    else
      v_checkpoint := null;
      foreach v_cp in array array[4, 9, 14] loop
        if v_cp < v_consecutivas then
          v_checkpoint := v_cp;
        end if;
      end loop;
      v_score := case when v_checkpoint is null then 0 else v_ladder[v_checkpoint + 1] end;
    end if;
  end if;

  insert into public.quiz_scores
    (user_id, quiz_type, score, correct_answers, total_questions, streak_bonus, time_bonus, played_at)
  values
    (v_uid,
     p_quiz_type,
     greatest(v_score, 0),
     case when p_quiz_type = 'millionaire' then v_consecutivas else v_corretas end,
     v_total,
     case when p_quiz_type = 'magic_cards' then greatest(v_score - v_pontos_base, 0) else 0 end,
     0,
     v_hoje)
  returning * into v_linha;

  return v_linha;
end;
$function$;

comment on function public.quiz_registrar_score(text, uuid[]) is
  'Grava o placar do quiz derivando acertos e pontos de quiz_answers (regra de magic_cards e millionaire no servidor).';

revoke all on function public.quiz_registrar_score(text, uuid[]) from public;
revoke all on function public.quiz_registrar_score(text, uuid[]) from anon;
grant execute on function public.quiz_registrar_score(text, uuid[]) to authenticated;

-- Escrita direta segue proibida: o fato e da RPC.
drop policy if exists "Users can insert their own scores" on public.quiz_scores;
revoke insert, update, delete on table public.quiz_scores from authenticated;
revoke insert, update, delete on table public.quiz_scores from anon;
