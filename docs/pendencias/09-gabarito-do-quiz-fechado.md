# 09 — O gabarito do quiz estava aberto para qualquer colaborador logado

**Status**: FECHADO e aplicado em produção — `20261268000000_quiz_options_sem_gabarito_aberto.sql`
(ledger 2026-12-13). Provado no banco: `set role authenticated; select is_correct from quiz_options`
→ `permission denied`.
**Origem**: divida deixada pela `20261257000000_segunda_leva_seguranca.sql` (bloco 2, S21).

## Sintoma

Qualquer pessoa com sessao no sistema (`authenticated`, nao precisa ser admin) lia a resposta certa de
todas as questoes ativas com um select direto no PostgREST:

```sql
select id, text, is_correct from quiz_options;
```

Nao e hipotese: medido em producao antes da correcao, `has_column_privilege` e o ACL:

- `relacl` de `public.quiz_options` = `{postgres=arwdDxtm/postgres,authenticated=arwdm/postgres,service_role=arwdDxtm/postgres}`
- `authenticated` com SELECT/INSERT/UPDATE/DELETE **de tabela** (portanto em `is_correct`)
- policy `Everyone can view options of active questions` com `roles = {public}`

Efeito no negocio: a resposta certa ficava a um `curl` de distancia durante qualquer quiz
(Milhao, Lightning, Magic Card, trilha do board), o que permitiria ganhar XP/moedas sem saber a materia.

## Causa

A `20261257000000` fez a "parte A" (tirou o gabarito de `wager_questions`, criou a RPC
`get_quiz_options_admin(uuid[])` e tornou o 50/50 deterministico) e escreveu na propria migration que a
"parte B" — revogar `SELECT (is_correct)` e migrar o front para a RPC — ficaria **"para PR posterior ao
deploy do front"**. Essa PR nunca existiu:

- `quizQuestionsService.getQuestionWithOptions` e `getQuestionsWithOptions` continuavam com
  `quiz_options.select('*')` (`src/services/quizQuestionsService.ts`);
- a RPC `get_quiz_options_admin` tinha `GRANT ... TO authenticated` e **nenhum chamador** em `src/`.

## Correcao

**Front** (`src/services/quizQuestionsService.ts`):

- as duas leituras passam a pedir colunas explicitas sem o gabarito
  (`id, question_id, text, order_index`);
- o gabarito vem de `get_quiz_options_admin`, aplicado por id de alternativa;
- se a RPC falhar (42501 para quem nao e admin/manager, 42883 em ambiente com RPC antiga), a tela
  continua funcionando **sem** o gabarito em vez de quebrar — quem so mostra o texto da alternativa nao
  perde nada.

**Banco** (`supabase/migrations/20261268000000_quiz_options_sem_gabarito_aberto.sql`):

```sql
REVOKE SELECT ON public.quiz_options FROM authenticated, anon;
GRANT SELECT (id, question_id, text, order_index, created_at)
  ON public.quiz_options TO authenticated;
REVOKE SELECT (is_correct) ON public.quiz_options FROM authenticated, anon;
```

Detalhe que quase passou: **REVOKE de coluna nao resolve enquanto existir o grant de tabela**, porque o
grant de tabela cobre todas as colunas. O REVOKE de tabela e o que fecha o gabarito; o REVOKE de coluna
fica como cinto de seguranca caso alguem reconceda a tabela.

`INSERT`/`UPDATE` de `is_correct` continuam de proposito: o formulario de admin grava as alternativas
direto na tabela e a policy de escrita ja exige admin/manager. `service_role` intacto.

## Verificacao

Postgres 16 descartavel (`pg268`), ACL reproduzindo producao (`authenticated` = grant de tabela):

| Teste | Resultado |
| --- | --- |
| antes: `authenticated` le `is_correct` | `t` (bug reproduzido) |
| depois: `authenticated` le `is_correct` | `f` |
| depois: `anon` le `is_correct` | `f` |
| alternativa criada pelo admin (`INSERT` com `is_correct`) | passa |
| `UPDATE`/`DELETE` de alternativa | preservados |
| select do service (5 colunas) como `authenticated` | 2 linhas |
| `SELECT is_correct` como `authenticated` | `permission denied for table quiz_options` |
| `service_role` continua lendo | `t` |

Suite: `src/test/quizQuestionsService.test.ts` 30/30 verde, com 3 casos novos — colunas pedidas nao
incluem `is_correct`, gabarito aplicado quando a RPC responde, e tela segue sem gabarito quando a RPC
nega. `tsc -p tsconfig.tests.json` limpo. As 17 falhas restantes da suite (`sentry*`,
`movimentoReduzido`, `chunkComRetry`, `codigoSuporte192`) sao herdadas — reproduzidas iguais no worktree
da PR #807, que nao toca nesses arquivos.

## Risco aceito

A RPC exige admin/manager. Se um dia existir tela de jogador que dependa do gabarito para colorir o
feedback (verde/vermelho), ela tera que receber isso do servidor **depois** da resposta
(`grade_quiz_answer`, `answer_lightning_question`) — nunca de um select em `quiz_options`.

## Achado vizinho, corrigido junto

`MagicCardQuiz` e `MillionaireQuiz` chamavam `quizStatsService.recordAnswer` **depois** de
`grade_quiz_answer` (que já grava em `quiz_answers`). Como a `20261257000000` revogou o INSERT direto,
cada resposta gerava um `42501` engolido e um evento no Sentry (`quizStatsService.ts:46-49`); e o
`is_correct` enviado era o do próprio bundle, ou seja, a gravação de estatística era forjável.

O que mudou:

- `quizStatsService.recordAnswer` **removido** (era o único insert em `quiz_answers`);
- `useRecordAnswer` removido junto (só era usado por essas duas telas);
- `gradeAnswer(questionId, optionId, timeSpentMs?)` passa `p_time_spent_ms` na própria RPC, então o tempo
  da resposta continua sendo registrado, agora pelo servidor;
- `types.ts` ganhou o parâmetro `p_time_spent_ms` de `grade_quiz_answer` e a entrada
  `get_quiz_options_admin`, que faltavam nos tipos gerados.

Regressão: caso novo provando que `quizStatsService` não expõe mais gravação e dois casos de
`gradeAnswer` (com e sem tempo).