# 12 — A resposta do quiz nao era gravada e a estatistica ficava vazia

**Estado:** fechado e aplicado em producao — `20261269000000_quiz_resposta_no_servidor.sql`
(ledger 2026-12-13), PR #810 squash `d5230fdf`. Recuperado da PR #802, que estava CONFLICTING.

## Sintoma medido no banco

`quiz_answers` tinha **5 linhas** e `quiz_scores` 1, com **zero** respostas nos 7 dias anteriores —
num sistema em uso. As telas de estatistica do quiz (`quizStatsService`) liam essa tabela e mostravam
numeros vazios ou congelados.

## Causa

`quizStatsService.recordAnswer` fazia um `insert` direto em `quiz_answers` **e nunca era chamado** por
nenhum componente: `MagicCardQuiz` e `MillionaireQuiz` so chamavam `grade_quiz_answer`, que corrige a
alternativa mas nao guardava o tempo de resposta. Resultado: resposta respondida nao virava estatistica,
e a resposta em branco (tempo esgotado) nao virava nada.

## Correcao

- `20261269000000` cria `quiz_registrar_resposta(p_question_id, p_time_spent_ms)`, `SECURITY DEFINER`,
  que decide `is_correct` no servidor comparando com `quiz_options.is_correct` (gabarito segue fechado
  para o cliente, item 09) e revoga o INSERT direto de `authenticated` em `quiz_answers`.
- `quizStatsService.recordAnswer` passa a chamar a RPC, com `usuarioDaSessao` como identidade.
- `MillionaireQuiz` registra a **resposta em branco** quando `timeLeft` chega a zero, com
  `respostaEmBrancoRegistrada` (`useRef`) para nao duplicar no mesmo nivel; o ref e resetado em
  `useEffect [currentLevel]`.
- Nao ha duplicacao em `MagicCardQuiz`/`MillionaireQuiz` no caminho normal: `grade_quiz_answer` ja
  insere a linha com `time_spent_ms`, entao o registro pela RPC ficou restrito ao caso sem alternativa.

## Verificado em producao

- `pg_proc` tem `quiz_registrar_resposta`; ACL `authenticated` + `service_role`.
- `set role anon; select quiz_registrar_resposta(...)` → `permission denied`.
- Bundle servido em producao contem `quiz_registrar_resposta` (chunk `quizStatsService-*.js`).
- `vitest` de `quizStatsService.test.ts` + `MillionaireQuiz`: 41 testes passando.
