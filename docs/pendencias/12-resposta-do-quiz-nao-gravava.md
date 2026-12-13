# 12 — A resposta em branco do quiz nao era gravada e a escrita direta estava quebrada

**Estado:** fechado e aplicado em producao — `20261269000000_quiz_resposta_no_servidor.sql`
(ledger 2026-12-13), PR #810 squash `d5230fdf`. Recuperado da PR #802, que estava CONFLICTING.

## Sintoma medido no banco

`quiz_answers` tinha **5 linhas**, `quiz_scores` **1 linha**, ambas de **2026-08-07** e do mesmo usuario
(`69cd2b25-...`): uma unica partida `magic_cards`, 4/5, 420 pontos. Zero respostas depois disso.
As telas de estatistica (`QuizCategoryStats`, `QuestionStatsInline`, `HardestQuestionsRanking`) mostram
o retrato acumulado dessa tabela — e o retrato ficou congelado em agosto.

## Causa (corrigida a leitura do diagnostico original)

O caminho normal **sempre gravou**: `grade_quiz_answer` e `SECURITY DEFINER` e insere em `quiz_answers`
com `is_correct` decidido em `quiz_options.is_correct` e `time_spent_ms`. As 5 linhas existentes sao
desse caminho.

O que estava quebrado eram tres coisas:

1. `quizStatsService.recordAnswer` fazia `insert` **direto** em `quiz_answers`. A tabela nunca deu
   INSERT para `authenticated` nem policy de INSERT — ou seja, se fosse chamado, falharia e o servico
   devolveria `null` em silencio.
2. **Nenhum componente chamava `recordAnswer`**: era codigo morto, e o `insert` direto ficou como uma
   porta que um dia alguem reabriria com um GRANT ingenuo, devolvendo ao cliente a decisao de `is_correct`.
3. A **resposta em branco** (tempo esgotado no `MillionaireQuiz`) nao era registrada por ninguem: a
   questao simplesmente desaparecia do total, entao `total_questions` subcontava.

Nao ha bug de perda de estatistica no caminho com alternativa — o dado congelado em agosto reflete
que **so uma partida de quiz foi jogada** no sistema, nao que a gravacao falhava.

## Correcao

- `20261269000000` cria `quiz_registrar_resposta(p_question_id, p_option_id, p_time_spent_ms)`,
  `SECURITY DEFINER`, que decide `is_correct` no servidor e aceita `p_option_id` nulo (resposta em
  branco = erro), e **revoga** `insert/update/delete` de `authenticated` em `quiz_answers`.
- `quizStatsService.recordAnswer` passa a chamar a RPC (com `usuarioDaSessao`).
- `MillionaireQuiz` registra a resposta em branco quando `timeLeft` chega a zero, com
  `respostaEmBrancoRegistrada` (`useRef`) para nao duplicar no mesmo nivel; o ref e resetado em
  `useEffect [currentLevel]`.
- `MagicCardQuiz` segue com `grade_quiz_answer` (que ja grava); chamar a RPC no caminho normal
  duplicaria a linha.

## Verificado em producao

- `pg_proc` tem `quiz_registrar_resposta`; ACL `authenticated` + `service_role`.
- `set role anon; select quiz_registrar_resposta(...)` → `permission denied`.
- Bundle servido em producao contem `quiz_registrar_resposta` (chunk `quizStatsService-*.js`).
- `vitest` de `quizStatsService.test.ts` + `MillionaireQuiz`: 41 testes passando.

## Prova de execucao como usuario real (2026-12-13, transacao desfeita)

Ate aqui a RPC tinha ACL conferida e chamador no bundle, mas nenhuma execucao registrada: `quiz_answers`
seguia congelado em 5 linhas de 07/08. Rodei o caminho completo dentro de `begin ... rollback`, como
`role authenticated` com claim do usuario `69cd2b25-...` (zero escrita permanente):

| Tentativa | `is_correct` |
| --- | --- |
| alternativa correta `8a8ba1c8` | `true` |
| alternativa errada `45daf4b1` | `false` |
| em branco (`p_option_id` = null, 30s) | `false` |

`quiz_answers` passou de 5 para 8 linhas dentro da transacao, todas com `user_id = 69cd2b25`
(o `auth.uid()` do claim, nao um id vindo do cliente), e voltou a 5 no `rollback`.

Isso fecha o ciclo: a funcao esta no ar, aceita resposta em branco, decide o acerto no servidor e atribui
a linha ao usuario autenticado. O que ainda falta e uma partida de verdade jogada por alguem — nao e
defeito de codigo, e ausencia de uso.

## Impacto honesto

Hoje o efeito visivel e pequeno (uma partida no sistema). O ganho e estrutural: a resposta em branco
passa a contar, o acerto deixa de poder vir do cliente e a escrita direta fica fechada.
