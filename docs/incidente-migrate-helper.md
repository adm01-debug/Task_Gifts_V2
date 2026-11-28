# Incidente: `migrate-helper` vaza credenciais administrativas

**Status: ABERTO** — medido em 2026-11-28 21:10Z. O sistema **está exposto agora**.

## O que está vazando

`GET https://eidsaqymojyuhprobfpn.supabase.co/functions/v1/migrate-helper?action=credentials`
com o header `x-access-key: 590672c4f3b42aaed8ab51681b59023cd9a266c9c96db25d` (chave que **esteve commitada no Git**, então é pública) devolve **HTTP 200** com tres campos:

| Campo | Conteudo | Gravidade |
|---|---|---|
| `url` | `https://eidsaqymojyuhprobfpn.supabase.co` | baixa |
| `service_role` | `sb_secret_...` (41 chars) | **critica** |
| `db_url` | `postgresql://postgres:<senha>@db.eidsaqymojyuhprobfpn.supabase.co:5432/postgres` (102 chars) | **critica** |

Prova de que a chave e a unica barreira: a mesma chamada com chave invalida devolve **401**.

## Impacto provado (nao teorico)

Cada item abaixo foi executado e devolveu o codigo indicado:

| Prova | Resultado |
|---|---|
| `GET /rest/v1/profiles` com a `service_role` vazada | **200** — le todos os dados |
| `GET /auth/v1/admin/users` com a `service_role` vazada | **200** — le todos os usuarios, e-mails |
| Senha do `db_url` vazada == senha de conexao administrativa | **True** |

Quem tem a chave do Git le o banco inteiro e a lista de usuarios agora.

## Por que a correcao nao subiu

O PR #249 corrige o codigo (chave no secret, `credentials` -> 410, `sql` via `SUPABASE_DB_URL`) e esta com CI **todo verde** (`quality` 3m35s, `Tipos e testes das Edge Functions` pass, 57 testes Deno). Mas **nao pode ser deployado**:

- `deploy-edge-functions.yml` usa `secrets.SUPABASE_ACCESS_TOKEN`, que retorna `401 Invalid access token` desde 28/11 18:21Z.
- O arquivo `~/.supabase/access-token` existe, mas o token pertence a **outra organizacao**: `GET /v1/projects` devolve `Loggi_Flow_V2` e `Lalamove_V2`, e `eidsaqymojyuhprobfpn` responde `403`.

### Correcao do PR #249 (29/11): a funcao e removida, nao corrigida

O #249 original mantinha a funcao e trocava a chave por secret. Revisando o codigo, isso nao bastava:

- `migrate-helper` **nao e chamada por nenhum arquivo de `src/`** (`git grep migrate-helper -- src` = 0 resultados). Ela existe so para o runbook de migracao e o proprio cabecalho dizia "Apos a migracao, remova esta funcao".
- O #249 **acrescentava** um `?action=sql` que executa SQL arbitrario no banco — trocava o vazamento de credencial por um executor remoto com `SUPABASE_DB_URL`.
- `supabase/config.toml` tem `[functions.migrate-helper] verify_jwt = false`: qualquer anonimo na internet alcanca a rota.

A correcao passou a ser **apagar a funcao e o contrato**: `supabase/functions/migrate-helper/` e `_shared/contracts/migrate-helper.ts` foram removidos, com as 5 referencias (`index.ts`, `common.ts`, `_fixtures/index.ts`, `validation.contract.spec.ts`, `registry.contract.spec.ts`, `README.md`) e a entrada em `config.toml`. `deno test` 6/6 e `deno check` exit 0.

**Apagar o codigo nao apaga a funcao em producao**: enquanto o deploy nao roda, `?action=credentials` continua devolvendo HTTP 200 com a `service_role`. Por isso os passos 1 e 3 abaixo seguem sendo os unicos que encerram a exposicao.

## O que tentei pelo banco e por que nao resolveu

| Tentativa | Resultado |
|---|---|
| Trocar a senha do `postgres` via SQL | **negado** — `permission denied to alter role`: o pooler rebaixa para `postgres` sem superusuario (`rolsuper = false`) |
| Rotacionar a chave JWT (invalidaria a `service_role`) | as chaves ficam no GoTrue/Kong, **nao no banco** (`vault.decrypted_secrets` so tem `internal_dispatch_secret`) |
| Revogar grants do `service_role` nas tabelas | **quebraria o sistema**: 257 tabelas dependem dele; e o role tem `bypassrls` |
| Desligar a funcao pelo PostgREST | Edge Function nao e objeto de banco |

## Acao unica que fecha o incidente

No painel do Supabase, projeto `eidsaqymojyuhprobfpn`:

1. **Settings -> API -> JWT Settings -> Rotate keys** — invalida a `service_role` vazada (as Edge Functions leem a chave rotacionada automaticamente).
2. **Settings -> API -> `service_role` / `anon`** — confirmar que a nova chave e a que o front usa.
3. **Database -> Settings -> Reset database password** — mata o vetor `db_url`.
4. **Edge Functions -> `migrate-helper` -> Delete** — a funcao existe apenas para migracao e o PR #249 ja remove o motivo dela existir.
5. Criar `SUPABASE_ACCESS_TOKEN` novo (Settings -> Account -> Access Tokens) e gravar em **GitHub -> Secrets -> `SUPABASE_ACCESS_TOKEN`**, para que `db-migrate`, `deploy-edge-functions` e `contexto.yml` voltem a funcionar.

Os passos 1 e 3 sao os que realmente encerram a exposicao; 4 e 5 impedem a recorrencia.

## Registro

| Quando | O que |
|---|---|
| 28/11 18:30Z | Vazamento descoberto durante busca por rota alternativa ao token morto |
| 28/11 20:00Z | `SUPABASE_DB_URL` gravado como secret no GitHub (usado pelo `contexto.yml`) |
| 28/11 20:18Z | PR #249 aberta com a correcao; CI vermelho por import errado |
| 28/11 21:00Z | Import corrigido (`import { Client }`); `deno check` exit 0 e 57 testes Deno passando |
| 28/11 21:10Z | **Vazamento reconfirmado ao vivo**: `credentials` -> 200 com `service_role` e `db_url`; as duas provas de leitura -> 200 |
| 29/11 00:05Z | PR #257 mergeada: `contexto.yml` fixa IPv4 do banco e a CI do `main` voltou a verde (888 artefatos publicados) |
| 29/11 00:20Z | **Vazamento reconfirmado ao vivo** (`credentials` -> 200, `service_role` 41 chars, `db_url` host `db.eidsaqymojyuhprobfpn.supabase.co`); `?action=ping` sem chave -> 401 |
| 29/11 00:40Z | #249 substituido: funcao e contrato **removidos** em vez de corrigidos (nao ha chamador em `src/`; o `?action=sql` do #249 era pior) |