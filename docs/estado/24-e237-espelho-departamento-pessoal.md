# E237 — espelho do Departamento Pessoal (2026-12-04)

Departamentos, cargos e pessoas deixam de ser cadastrados no Task_Gifts e passam a ser **cópia de
leitura** alimentada pela rotina do Departamento Pessoal. A aplicação não cria, não edita e não exclui.

## Banco (migration `20261306090000_e237_espelho_dp_departamentos_cargos_colaboradores.sql`)

| Objeto | O que muda |
| --- | --- |
| `departments` | + `dp_departamento_id` (único), `origem`, `atualizado_em`; cai a policy `"Admins can manage departments"` (fica só a de leitura para todos); `INSERT/UPDATE/DELETE` revogados de `PUBLIC`, `anon` e `authenticated` |
| `dp_cargos` (nova) | cargo vindo do DP: `dp_cargo_id` único, `nome`, `ativo`, `origem`, `atualizado_em`; leitura só para admin e gestor |
| `colaboradores_sem_conta` | + `dp_cargo_id`, `atualizado_em`; índice parcial por cargo; escrita revogada da aplicação |
| `dp_espelho_execucoes` (nova) | registro de cada rodada: contagens informadas e gravadas, `vinculos_criados`, `resultado` (`ok`, `vazio`, `falhou`, `em_andamento`) e `erro` |
| `dp_espelho_atualizar(jsonb, text)` | rotina da carga: `SECURITY DEFINER`, só `service_role`, sem `auth.uid()`; tudo ou nada; grava linha de falha e devolve `ok:false` (não levanta exceção) |
| `dp_espelho_trava()` | trava de transação (`pg_advisory_xact_lock`) para duas rodadas ao mesmo tempo |
| `dp_espelho_retrato()` | leitura para a tela: origem, contagens, última execução e `atualizado_em`; só admin e gestor |

Regras da carga:

- lote vazio (`{}` ou tudo em branco) grava `vazio` e **não apaga nada**;
- pessoa só é ligada a um perfil por `colaborador_vinculo` (nunca por nome ou e-mail);
- colaborador com departamento inexistente aborta o lote inteiro (tudo ou nada);
- rodada repetida grava `0` e devolve `ok` (idempotente);
- a rotina grava a falha numa linha nova, porque o `EXCEPTION` desfaz o `INSERT` da execução.

Rollback: `supabase/rollbacks/20261306090000_e237_espelho_dp_departamentos_cargos_colaboradores.down.sql`
(aplicar → desfazer → reaplicar conferido em Postgres descartável).

## Tela

`src/components/admin/DepartmentsManager.tsx` — somente consulta. Mostra o selo **Origem: Departamento
Pessoal** e a **Última atualização** (de `dp_espelho_retrato`), sem "Novo departamento" nem botões de
editar/excluir. O vazio diz que os departamentos vêm do DP. A gestão de membros (adicionar, remover,
definir gestor) continua igual: isso é vínculo de pessoa com o departamento, não cadastro.

`departmentsService.create/update/delete` e `useCreateDepartment/useUpdateDepartment/useDeleteDepartment`
continuam exportados, mas recusam com "Departamentos são cadastrados pelo Departamento Pessoal." — nenhum
caminho pela metade. O hook novo é `useDpEspelhoRetrato` (`src/hooks/useDpEspelhoRetrato.ts`).

## Prova

- `bash scripts/db-tests/rodar.sh e237-espelho-dp.sql` — 10 casos (normal, alteração, erro, vazio, limite,
  sem permissão, repetido, dois ao mesmo tempo, sem correspondência, portas de leitura/escrita).
- `npx vitest run src/test/e237EspelhoDepartamentos.test.tsx src/test/departmentsService.test.ts`.