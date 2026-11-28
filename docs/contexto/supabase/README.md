# Snapshot Supabase — contexto para agentes de IA

Gerado automaticamente a cada 10 min pelo workflow `contexto` (job `banco`). **Não edite manualmente.**

Última coleta concluída publicada: `manifest.json` → `gerado_em` (UTC), com erros e seções reaproveitadas. Última publicação: `git log -1 --format=%cI -- docs/contexto/supabase`. Mudanças estruturais estão em `CHANGELOG.md`.

## Protocolo para agentes

1. **Tabela**: leia só `tables/<schema>/<tabela>.md` (colunas, FKs, índices, RLS, triggers, grants). ER geral em `relationships.md`.
2. **Antes de mexer em RLS/functions/índices**: leia `lints.md` e `policies.md`. Não repita problemas já listados.
3. **DDL exato**: `schema.sql` (se habilitado). **Tipos TS**: `types.ts` (se habilitado). **Lógica no banco**: `functions.md` + `functions/`.
4. **Migrations**: `migrations.md` lista o que já foi aplicado; nunca crie migration duplicada. Dashboard não registra ali — confira `schema.sql`.
5. **Jobs e integrações**: `cron.md`, `queues.md`, `webhooks.md`, `edge-functions.md`, `realtime.md`, `storage.md`, `auth.md`.
6. **Acesso**: `grants.md` + `roles.md` (timeouts por role) + `project-config.md` (schemas expostos, max_rows, PITR).
7. **Volume/perf**: `stats.md` (tamanhos, linhas, índices sem uso, queries custosas) — aproximado, não use como contagem exata.
8. `snapshot.json` = tudo estrutural em JSON para busca programática; `stats.json` = métricas brutas.

## Resumo

| categoria | quantidade |
|---|---|
| tabelas | 238 |
| colunas | 2646 |
| views | 7 |
| functions | 287 |
| triggers | 146 |
| policies (RLS) | 552 |
| índices | 752 |
| tipos/enums | 19 |
| extensões | 9 |
| cron jobs | 35 |
| filas pgmq | 0 |
| migrations | 320 |
| buckets | 2 |
| edge functions | 0 |
| webhooks | 0 |
| lints ALTA | 6 |
| lints total | 580 |

## Estado das fontes do mapa de referências

Cada fonte é atualizada independentemente; referências anteriores não comprovam uso atual.

| fonte | estado |
|---|---|
| código do repo | coleta atual |
| cron | coleta anterior |
| triggers | coleta anterior |
| views | coleta anterior |
| outras funções | coleta anterior; corpos SQL não atualizados |



## Servidor

| propriedade | valor |
|---|---|
| Postgres | 17.6 |
| database | postgres |
| timezone |  |
| max_connections | 60 |
| statement_timeout (global) | 120000 |
| projeto |  |
| região |  |
| URL | https://eidsaqymojyuhprobfpn.supabase.co |


## Arquivos

| arquivo | conteúdo |
|---|---|
| `tables.md` / `tables/` | índice e um arquivo por tabela; `tables/_supabase_internal_triggers.md` = triggers em auth/storage |
| `relationships.md` | todas as FKs + diagrama ER (Mermaid) |
| `schema.sql` | desligado neste repo (PGDUMP=false) |
| `types.ts` | desligado neste repo (GEN_TYPES=false) |
| `lints.md` | RLS faltando, security definer sem search_path, views sem security_invoker, FK sem índice, RPC anon… |
| `policies.md` | todas as policies RLS (incl. storage e realtime) |
| `functions.md` / `functions/` | funções/procedures com corpo SQL e quem pode executar via RPC |
| `triggers.md`, `indexes.md`, `views.md`, `types-enums.md`, `sequences.md`, `schemas.md`, `extensions.md` | objetos do schema |
| `grants.md`, `roles.md` | privilégios (tabela, coluna, sequence, default privileges) e roles com config |
| `cron.md`, `cron-runs.md`, `queues.md` | pg_cron (definições / execuções) e pgmq |
| `migrations.md` / `migrations/` | migrations aplicadas e seu SQL |
| `storage.md`, `auth.md`, `realtime.md`, `webhooks.md`, `vault.md`, `foreign-servers.md` | serviços e integrações |
| `edge-functions.md` / `edge-functions/` | edge functions (versão, verify_jwt, URL) e nomes dos secrets |
| `project-config.md` | PostgREST, Postgres, pooler, rede, SSL, branches, backups (redigido) |
| `stats.md` / `stats.json` | métricas voláteis |
| `snapshot.json` | tudo estrutural em JSON |
| `manifest.json` | data UTC da coleta concluída, erros e seções reaproveitadas; usado pelo índice de contexto |
| `CHANGELOG.md` | diff semântico a cada mudança |
| `errors.md` | seções que falharam na última coleta |

## ⚠️ Problemas na última coleta

Seções reaproveitadas da coleta anterior: `server`, `schemas`, `tables`, `columns`, `constraints`, `indexes`, `views`, `functions`, `triggers`, `policies`, `types`, `extensions`, `sequences`, `grants`, `roles`, `realtime`, `cron`, `queues`, `migrations`, `storage`, `vault`, `foreign_servers`, `webhooks`, `lints`.

| seção | erro |
|---|---|
| server | HTTP Error 401: Unauthorized |
| schemas | HTTP Error 401: Unauthorized |
| tables | HTTP Error 401: Unauthorized |
| columns | HTTP Error 401: Unauthorized |
| constraints | HTTP Error 401: Unauthorized |
| indexes | HTTP Error 401: Unauthorized |
| views | HTTP Error 401: Unauthorized |
| functions | HTTP Error 401: Unauthorized |
| triggers | HTTP Error 401: Unauthorized |
| policies | HTTP Error 401: Unauthorized |
| types | HTTP Error 401: Unauthorized |
| extensions | HTTP Error 401: Unauthorized |
| sequences | HTTP Error 401: Unauthorized |
| grants | HTTP Error 401: Unauthorized |
| roles | HTTP Error 401: Unauthorized |
| realtime | HTTP Error 401: Unauthorized |
| cron | HTTP Error 401: Unauthorized |
| queues | HTTP Error 401: Unauthorized |
| migrations | HTTP Error 401: Unauthorized |
| storage | HTTP Error 401: Unauthorized |
| vault | HTTP Error 401: Unauthorized |
| foreign_servers | HTTP Error 401: Unauthorized |
| webhooks | HTTP Error 401: Unauthorized |
| lints | HTTP Error 401: Unauthorized |
| cron_runs | HTTP Error 401: Unauthorized |
| table_stats | HTTP Error 401: Unauthorized |
| index_stats | HTTP Error 401: Unauthorized |
| db_stats | HTTP Error 401: Unauthorized |
| api.project | HTTP 401 em /projects/eidsaqymojyuhprobfpn |
| api.edge_functions | HTTP 401 em /projects/eidsaqymojyuhprobfpn/functions |
| api.secrets | HTTP 401 em /projects/eidsaqymojyuhprobfpn/secrets |
| api.auth_config | HTTP 401 em /projects/eidsaqymojyuhprobfpn/config/auth |
| api.postgrest_config | HTTP 401 em /projects/eidsaqymojyuhprobfpn/postgrest |
| api.postgres_config | HTTP 401 em /projects/eidsaqymojyuhprobfpn/config/database/postgres |
| api.pooler_config | HTTP 401 em /projects/eidsaqymojyuhprobfpn/config/database/pooler |
| api.storage_config | HTTP 401 em /projects/eidsaqymojyuhprobfpn/config/storage |
| api.network_restrictions | HTTP 401 em /projects/eidsaqymojyuhprobfpn/network-restrictions |
| api.ssl_enforcement | HTTP 401 em /projects/eidsaqymojyuhprobfpn/ssl-enforcement |
| api.custom_hostname | HTTP 401 em /projects/eidsaqymojyuhprobfpn/custom-hostname |
| api.branches | HTTP 401 em /projects/eidsaqymojyuhprobfpn/branches |
| api.backups | HTTP 401 em /projects/eidsaqymojyuhprobfpn/database/backups |
| api.health | HTTP 401 em /projects/eidsaqymojyuhprobfpn/health?services=auth,db,pooler,realtime,rest,storage |
