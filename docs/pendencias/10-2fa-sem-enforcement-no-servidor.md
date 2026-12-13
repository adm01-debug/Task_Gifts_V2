# 10 — A verificação de 2FA roda no servidor, mas nenhuma porta exige o segundo fator

**Status:** ABERTO — depende de decisão do dono (arquitetura + risco de trancar contas).
**Severidade:** P1 (exige senha válida; não é exposição pré-autenticação).
**Verificado em:** 2026-12-13, contra `main` `56d4fd65` e o banco de produção
(`eidsaqymojyuhprobfpn`, migrations até `20261265000000`).

## Sintoma

O sistema anuncia "Autenticação de Dois Fatores (2FA)" em `TwoFactorSetup.tsx`, e o login
mostra a tela do código. Mas a sessão nasce **antes** do segundo fator:
`src/pages/Auth.tsx:152` chama `supabase.auth.signInWithPassword` e recebe um JWT válido.
Quem tem a senha chama a mesma API direto (a chave publicável está no bundle), ignora a tela
e usa a conta normalmente — inclusive como admin.

## O que já está correto (trabalho anterior, não desfazer)

- **Verificação é server-side.** `src/services/twoFactorService.ts:163` (`verifyToken`) chama a
  RPC `two_factor_verify`; ativação e desativação são `two_factor_confirm_setup` e
  `two_factor_disable`. O código nunca é conferido no cliente.
- **Fail-closed.** Erro de rede/RLS nega (`return false`); sem linha legível não libera
  (`padraoSem2FA`), e reautenticação usa `"negar"`.
- **Fail-open da tela foi fechado.** `Auth.tsx:174-177` marca a pendência **antes** do `signOut`
  (`src/lib/pendingTwoFactor`) para o remonte voltar à tela do código em vez do formulário.

## O que falta (a causa)

Nenhuma camada **exige** que a sessão tenha passado pelo segundo fator:

- `grep -rn "aal2|getAuthenticatorAssuranceLevel" src/` → **zero** ocorrências.
- Nenhuma policy de `supabase/migrations/20261228140000_congela_rls_e_grants_producao.sql` checa
  `auth.jwt()->>'aal'`; as policies são `auth.uid() = user_id` puro.
- O TOTP é uma tabela própria (`user_two_factor`), não o MFA nativo do Supabase, então o GoTrue
  não tem como emitir `aal2`.

Ou seja: a tela é um portão **de interface**, não um controle de acesso. Senha vazada = acesso
total.

## Correção proposta (duas fases, nesta ordem)

### Fase A — exigir `aal2` nas portas de valor (sem migrar o TOTP)

Policy RESTRICTIVE condicional nas tabelas/RPCs sensíveis — só para quem **tem** fator inscrito,
senão todo mundo sem 2FA perde acesso:

```sql
using (
  array[auth.jwt()->>'aal'] <@ (
    select case when count(id) > 0 then array['aal2'] else array['aal1','aal2'] end
    from auth.mfa_factors
    where user_id = auth.uid() and status = 'verified'
  )
)
```

Escopo mínimo: tabelas e RPCs de administração (`user_roles`, `rbac_*`, auditoria) e de valor
(resgates, loja, `economy_*`). **Não** o app inteiro — são centenas de policies congeladas e
qualquer erro tranca o dono.

Problema da Fase A pura: `auth.mfa_factors` só é populada pelo MFA nativo. Enquanto o TOTP for
`user_two_factor`, o `count(id)` é 0 e a policy cai em `['aal1','aal2']` — não protege nada.
Por isso a Fase A só passa a valer junto da Fase B.

### Fase B — migrar para o MFA nativo

`supabase.auth.mfa.enroll/challenge/verify` (TOTP do GoTrue), e então:
- `user_two_factor` desativada e, ao final, removida; quem já ativou **reenrola** o fator.
- `twoFactorService`/`useTwoFactor`/`TwoFactorSetup`/`ReauthProvider` passam a falar com
  `supabase.auth.mfa` e com `getAuthenticatorAssuranceLevel()`.

### Alternativa que realmente não emite sessão antes do TOTP

Edge function com `verify_jwt=false` que valida o TOTP e **só então** emite a sessão. É a única
variante que cumpre "nenhuma sessão antes do segundo fator" e exige entrada em
`VITE_DEPLOYED_EDGE_FUNCTIONS` e `supabase/config.toml`.

## Risco

Quem já ativou o 2FA legado precisa reenrolar; uma policy mal escrita tranca o administrador.
Testar com **conta de teste**, nunca a do dono. Rollback da Fase A = remover a policy.

## Aceite

Conta **com** fator verificado: `signInWithPassword` via curl devolve sessão `aal1` e a
tabela/RPC protegida responde 401/403. Conta **sem** fator: acesso normal continua funcionando
(prova de que a policy condicional não trancou ninguém).