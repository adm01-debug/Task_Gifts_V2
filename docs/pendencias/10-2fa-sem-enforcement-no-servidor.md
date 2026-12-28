# 10 — 2FA sem enforcement no servidor

**Estado:** fechado **e aplicado em produção** — migration
`20261275000000_two_factor_exige_sessao_verificada.sql`, presente no ledger de produção,
com aceite verificado no banco real em 2026-12-15 (ver § "Aceite em produção" no fim).

## Diagnóstico (medido em produção)

Nenhuma camada **exigia** que a sessão tivesse passado pelo segundo fator:

- `grep -rn "aal2|getAuthenticatorAssuranceLevel" src/` → **zero** ocorrências.
- Nenhuma policy checa `auth.jwt()->>'aal'`; as policies são `auth.uid() = user_id` puro.
- O TOTP é uma tabela própria (`user_two_factor`), não o MFA nativo, então o GoTrue
  não emite `aal2`.

A validação do código **já era** server-side (`two_factor_verify` → `_two_factor_consume`
→ `_totp_validate` → `_totp_code` com `extensions.hmac`). O buraco era outro: uma vez que a
sessão existia, nada no servidor ligava "esta sessão apresentou o código" a "esta sessão
pode resgatar prêmios e trocar papéis". A tela era portão de interface.

Medição: `user_two_factor` tinha 0 linhas e `auth.mfa_factors` 0 linhas — ninguém com fator
ativo, e o MFA nativo nunca foi usado.

## O que foi implementado

`supabase/migrations/20261275000000_two_factor_exige_sessao_verificada.sql`

**Tabela de controle** `public.two_factor_sessions (user_id, session_id, verified_at, expires_at)`,
com RLS ligada e **sem policy**, `REVOKE ALL` de `PUBLIC`/`anon`/`authenticated` e `GRANT ALL`
só para `service_role`. Só função `SECURITY DEFINER` escreve nela.

**Chave da sessão:** `_two_factor_sessao_atual()` usa o claim `session_id` assinado no JWT, que
sobrevive ao refresh. Sem o claim (JWT antigo, conexão sem `request.jwt`) cai em
`'uid:'||auth.uid()` — fecha mais do que o controle anterior e não tranca conta existente.

**Guarda** `two_factor_exigir_sessao_verificada()` — sai cedo se não há `auth.uid()` ou se o
usuário **não tem** fator ativo (`is_enabled`); senão exige linha válida em
`two_factor_sessions` com `expires_at > now()`, senão `RAISE EXCEPTION` com `ERRCODE 42501`.

**Portas de valor cobertas** (trigger `BEFORE INSERT OR UPDATE OR DELETE` via
`_two_factor_guarda_porta_de_valor()`): `economy_grants`, `shop_purchases`, `shop_rewards`,
`purchase_approvals`, `boss_battle_rewards`, `user_roles`.

**Liberação:** `two_factor_verify` e `two_factor_confirm_setup` registram a sessão via
`_two_factor_registrar_sessao()` (12h, com limpeza oportunista de linhas expiradas há 7 dias).
`two_factor_disable` apaga as sessões do usuário. `two_factor_status` passou a devolver
`session_verified`.

**Frontend:** `src/components/auth/SegundoFatorGate.tsx`, montado dentro de `ProtectedRoute`,
pede o código quando `is_enabled && !session_verified` (código TOTP ou de recuperação, com
`padraoSem2FA="negar"`); oferece sair. Conta sem fator passa direto.

## Por que não as alternativas do diagnóstico original

- **Migrar para `supabase.auth.mfa` (Fase B original)** — rejeitada: o MFA nativo não tem
  códigos de recuperação, e `two_factor_disable`/`_two_factor_consume` dependem de
  `recovery_codes_hashed`. A migração **perderia** funcionalidade que já funciona.
- **Edge function que só emite sessão após o TOTP** — rejeitada: reescreveria o login e
  exigiria `verify_jwt=false` + entrada em `VITE_DEPLOYED_EDGE_FUNCTIONS` e `supabase/config.toml`,
  trocando um controle de acesso por outro com mais superfície.
- **Policy com `auth.jwt()->>'aal'`** — não se aplica: `aal2` só existe no MFA nativo.

## Escopo deliberado

Só as 6 portas de valor. O app inteiro ficou de fora: são centenas de policies congeladas e
qualquer erro trancaria o dono. Conta **sem** fator percorre caminho idêntico ao anterior (a
guarda sai no primeiro `IF NOT EXISTS`).

## Verificação (Postgres 17 descartável + harness com `auth` fake)

- Migrations aplicam limpas: `M1_OK`, `M2_OK`; triggers presentes nas 6 tabelas; ACL final:
  helpers só `postgres`, RPCs públicas `postgres|authenticated`, `anon` recebe
  `permission denied for function two_factor_verify`.
- T1 conta sem fator escreve → passa.
- T2/T3 conta com fator e sessão nova → `42501`.
- T5 `two_factor_verify` com código válido → `valid=true`; T6 escreve → passa.
- T4/T7 `two_factor_status.session_verified` = `false` antes, `true` depois.
- T8 outra sessão do mesmo usuário continua barrada.
- T9 sessão expirada volta a barrar.
- T10 `two_factor_disable` → `was_enabled=true` e 0 sessões.
- E1–E7 repetem o ciclo com uma segunda volta: novo código renova a liberação; só as
  gravações legítimas entram.
- Frontend: `bun vitest run` 80/80 nas suítes de 2FA/`ProtectedRoute`/`Auth`; teste novo
  `src/test/segundoFatorGate.test.tsx` (5 casos).

## Ações de admin e gestor (`20261301200000`)

O escopo de 6 tabelas deixava o resto da administração aberto a quem tivesse só a senha.
`has_role()` passa a negar `admin`/`manager` **do próprio chamador** enquanto a sessão dele não
estiver verificada, o que cobre as RPCs e policies que perguntam por ele; `pode_revisar_reset_senha`,
`is_org_admin`, as três tabelas com policy lendo `user_roles` direto (`goal_templates`,
`geo_settings`, `geo_allowed_countries`) e a gravação de `nine_box_evaluations` pelo gestor de equipe
foram tratadas à parte. Consulta sobre o papel de outra pessoa, cron e `service_role` não mudam.
**Fica de fora:** edge functions que leem `user_roles` com `service_role`, e a **leitura** de gestor
decidida só por `team_members.is_manager` (`development_plans`, `engagement_snapshots`,
`nine_box_evaluations`, `team_members`). Prova: `scripts/db-tests/dois-fatores-admin.sql`.

## Risco e rollback

Hoje não há fator ativo em produção (0 linhas), então aplicar a migration não tranca ninguém.
Rollback: `DROP TRIGGER` nas 6 tabelas + `DROP TABLE two_factor_sessions` e restaurar as 4 RPCs
da migration `20261250000000_two_factor_no_servidor.sql`.

## Aceite em produção (verificado em 2026-12-15)

Medições no banco real (`psql`, transação com `ROLLBACK`, nada gravado):

- Ledger: `20261275000000` presente em `supabase_migrations.schema_migrations`
  (ledger com 382 versões = 382 arquivos do repo).
- Triggers `dois_fatores_guarda_valor` presentes e `enabled = 'O'` nas 6 tabelas
  (`economy_grants`, `shop_purchases`, `shop_rewards`, `purchase_approvals`,
  `boss_battle_rewards`, `user_roles`).
- `two_factor_sessions`: `relrowsecurity = true` e **0 policies** (só `SECURITY DEFINER`
  escreve — como projetado).
- ACL: `_two_factor_registrar_sessao` só `postgres`/`service_role`;
  `two_factor_exigir_sessao_verificada` `postgres`/`authenticated`/`service_role`.
- `user_two_factor` = **0 linhas** hoje: nenhum fator ativo, a guarda sai no primeiro `IF`.

Prova de bloqueio real (conta com fator, sessão nova, JWT de `authenticated` via
`set_config('request.jwt.claims', ...)`):

| Passo | Resultado medido |
| --- | --- |
| `INSERT INTO user_roles (user_id, role)` | **barrado** — `ERROR: verificação em duas etapas necessária para esta sessão`, `ERRCODE 42501`, levantado em `two_factor_exigir_sessao_verificada()` chamado por `_two_factor_guarda_porta_de_valor()` |
| `two_factor_status()` antes | `session_verified: false` |
| `_two_factor_registrar_sessao(uid)` | cria a sessão (12h) |
| `two_factor_status()` depois | `session_verified: true` |
| mesmo `INSERT` outra vez | **grava** |
| `ROLLBACK` | `user_two_factor = 0`, `two_factor_sessions = 0` — nenhum dado persistido |

A conta **sem** fator continua passando direto (guarda retorna antes da checagem) — caminho
inalterado, confirmado pelo `0` de linhas em `user_two_factor`.

Observação de operação: `user_roles.role` é o enum `app_role` (`admin|manager|employee`) e a
tabela **não** tem `role_id`; o teste acima usa `(user_id, role)`.
