# 23 — Registro permanente de liberações de banco

**Data:** 2026-12-29 · **Estado:** aplicado em produção · **Migration:** `20261302100000_registro_liberacoes_de_banco.sql`

## O problema que existia

O repositório tem uma trava de banco (ruleset `30638758`, contexto de status `Liberacao de banco`). Na
prática, liberar uma migration significa publicar um status de commit no SHA da PR com uma descrição de até
140 caracteres dizendo qual foi a evidência ("quality pass", "sem banco", etc.).

Essa descrição era **a única prova** de que alguém autorizou a mudança de estrutura em produção. E ela
tem três defeitos como registro:

1. **Some.** Depois do squash-merge, o SHA da PR deixa de ser a `main` e o status não é mais exibido em
   lugar nenhum. Ninguém consulta um status de um commit antigo.
2. **Não se consulta.** Não existe "quais liberações houve em dezembro", "quem liberou mais", "esta
   migration foi liberada por quem". A API do GitHub tem os dados, mas espalhados por commit.
3. **Não tem motivo.** Cabe a evidência, não o porquê. Um mês depois, ninguém sabe se aquela migration era
   correção de bug, mudança de regra de negócio ou correção de emergência.

Resultado prático: a pergunta "quem liberou a migration que criou a tabela X e com qual prova?" não tinha
resposta no sistema.

## A solução

Tabela `public.liberacoes_de_banco`, imutável, com uma linha por liberação:

| Coluna | Para quê |
|---|---|
| `pr_numero` | Qual PR pediu a liberação |
| `commit_sha` | O commit exato liberado |
| `ambiente` | `producao`, `homologacao` ou `local` |
| `motivo` | Por que essa mudança foi necessária, em linguagem de negócio |
| `evidencia` | A prova: saída de CI, resultado de consulta, nome do workflow |
| `autor` / `autor_id` | Quem liberou |
| `migrations_aplicadas` | Quais arquivos `supabase/migrations/*.sql` a liberação cobre |

`UNIQUE (pr_numero, commit_sha)`: republicar o status não duplica a trilha.

### Segurança

| Regra | Como está implementado |
|---|---|
| Ninguém fora da administração lê | `REVOKE ALL` de `PUBLIC`/`anon`; `GRANT` só a `authenticated` e `service_role`; policy de `SELECT` exige `has_role(auth.uid(), 'admin')` |
| Só admin registra | Policy de `INSERT` exige admin **e** `autor_id = auth.uid()` — ninguém registra em nome de outro |
| Prova é obrigatória | `registrar_liberacao_de_banco()` recusa `motivo` ou `evidencia` vazios |
| Linha registrada não se altera | **Não existe policy de `UPDATE` nem de `DELETE`**. Correção de um registro errado é outro registro explicando |

### Função de registro

```sql
select public.registrar_liberacao_de_banco(
  1240,                              -- pr_numero
  'de39c58a35f3...',                 -- commit_sha
  'lembrete de ponto consultava tabela que nao existe',  -- motivo
  'quality pass 9m27s + send_checkin_reminders() devolveu {"avisos_criados": 8}'  -- evidencia
);
```

`SECURITY DEFINER` com `SET search_path`, exige sessão, exige admin, idempotente.

## Onde o admin consulta

**Painel de administração → "Liberações de banco"** (`/admin/liberacoes-de-banco`, só admin). Cada linha
mostra PR (com link), commit, ambiente, motivo, prova, autor e data. Buscável pelo atalho de busca do app
("liberacao", "migration", "ddl").

Registrada nas quatro camadas que o app exige para uma tela existir de verdade — `App.tsx`, `routes.ts`,
`routeChunks.ts` e `destinosDaBusca.ts` — mais o card no `AdminPanel.tsx`. O teste
`src/test/liberacoesDeBanco20261229.test.ts` falha se qualquer uma dessas ligações for removida.

## Verificação feita

Migration aplicada em Postgres descartável com schema mínimo (`auth.users`, `profiles`, `has_role`) e os
cinco cenários exercitados:

| Cenário | Resultado |
|---|---|
| Sem sessão (`anon`) registra | `ERROR: nao autenticado` |
| Usuário comum registra | `ERROR: somente admin registra liberacao de banco` |
| Admin registra sem evidência | `ERROR: evidencia obrigatoria: registre a prova da liberacao` |
| Admin registra com os quatro campos | Devolve o `id` da linha |
| Admin registra duas vezes o mesmo PR + commit | Continua com **1** linha |
| Admin tenta `DELETE` | `ERROR: permission denied for table liberacoes_de_banco` |
| `anon` tenta `SELECT` | `ERROR: permission denied for table liberacoes_de_banco` |

Typecheck (`tsconfig.json` e `tsconfig.tests.json`) → `EXIT=0`. Testes de navegação (10 arquivos) → 48
passando. O teste novo → 4 passando.

## O que fica pendente por decisão

A tabela registra a partir de agora. As liberações anteriores a esta migration (#1208, #1210, #1236, #1238,
#1239, #1240) continuam só no histórico de status do GitHub — dá para registrá-las retroativamente com
`select public.registrar_liberacao_de_banco(...)`, uma linha por PR, assim que alguém com papel de admin
abrir a tela. O registro retroativo precisa do autor real de cada liberação; inventar autor seria pior que
não ter a linha.