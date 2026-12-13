-- =============================================================================
-- 20261268000000 — quiz_options: o gabarito deixa de ser legivel pelo cliente
-- -----------------------------------------------------------------------------
-- A `20261257000000` (bloco 2, S21) tirou o gabarito de `wager_questions` e criou
-- a RPC `get_quiz_options_admin` para a tela `/quiz/admin`, mas deixou a parte B
-- explicitamente pendente ("so depois do deploy do front que le o gabarito por
-- get_quiz_options_admin"). O front novo nunca foi ligado: `getQuestionsWithOptions`
-- e `getQuestionWithOptions` ainda liam `quiz_options.select('*')`.
--
-- Medido em producao antes desta migration: `authenticated=arwdm` (ACL de TABELA,
-- ou seja SELECT em todas as colunas) e a policy "Everyone can view options of
-- active questions" e `{public}`. Qualquer colaborador logado lia o gabarito de
-- todas as questoes ativas com um select direto no PostgREST.
--
-- Correcao: revoga o SELECT de tabela e reconcede SELECT apenas nas colunas que a
-- tela precisa. O gabarito sai so por `get_quiz_options_admin` (SECURITY DEFINER,
-- admin/manager). INSERT/UPDATE seguem intactos: o formulario de admin grava as
-- alternativas direto na tabela e a policy de escrita ja exige admin/manager.
--
-- ATENCAO: REVOKE de COLUNA nao resolve enquanto existir o grant de tabela, porque
-- o grant de tabela cobre todas as colunas. O REVOKE de tabela abaixo e o que
-- efetivamente fecha o gabarito.
-- Idempotente: REVOKE/GRANT de privilegio nao falham se repetidos.
-- =============================================================================

REVOKE SELECT ON public.quiz_options FROM authenticated, anon;
GRANT SELECT (id, question_id, text, order_index, created_at)
  ON public.quiz_options TO authenticated;
REVOKE SELECT (is_correct) ON public.quiz_options FROM authenticated, anon;

COMMENT ON COLUMN public.quiz_options.is_correct IS
  'Gabarito. Sem SELECT para anon/authenticated desde 20261268000000: o admin le pela RPC get_quiz_options_admin e o jogador nunca recebe a resposta certa antes de responder.';

INSERT INTO supabase_migrations.schema_migrations (version, name, statements)
VALUES ('20261268000000', 'quiz_options_sem_gabarito_aberto', ARRAY[]::text[])
ON CONFLICT (version) DO NOTHING;