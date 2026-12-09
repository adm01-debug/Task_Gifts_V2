# 06 — Secret `VITE_DEPLOYED_EDGE_FUNCTIONS` nao existe no repositorio

**Status:** CONCLUIDO em 2026-12-09 — o secret `VITE_DEPLOYED_EDGE_FUNCTIONS` foi criado no repositorio com os 16 nomes.
**Descoberto em:** 2026-12-07, ao revisar o achado A62.
**Revalidado em:** 2026-12-08, contra `gh secret list` e o bundle publicado.

## Estado real (2026-12-08)

```
$ gh secret list
SUPABASE_ACCESS_TOKEN        2026-11-07T21:39:52Z
VITE_SUPABASE_PUBLISHABLE_KEY 2026-09-05T16:14:38Z
VITE_SUPABASE_URL            2026-09-05T16:14:38Z
```

`VITE_SUPABASE_PUBLISHABLE_KEY` **existe** — a versao anterior deste documento
dizia que nao, o que estava errado. Só `VITE_DEPLOYED_EDGE_FUNCTIONS` continua
**ausente**, e por isso o `ci.yml` cai no fallback `ci-sem-edge` de proposito (o
job nao faz chamada real de edge).

## O Vercel NAO esta com a allowlist vazia (verificado)

O site publicado (`https://task-gifts-v2.vercel.app`, build de 2026-12-08) compila
a env dentro do bundle. Extraido de `/assets/requestId-BwsGmITt.js`:

```js
_=[`passkey-auth`];
function v(){let e=new Set(`verify-ip,admin-alerts,ai-course-builder,churn-prediction,
competency-alerts,detect-new-device,generate-quiz-questions,push-device-revoked,
push-public-key,reward-approval-review,send-campaign-push,trail-recommendations,
webhook-dispatcher,webhook-ping`.split(`,`).map(...))}
```

Ou seja: **14 nomes** na env do projeto Vercel — a lista de `.env.example` tem
**16**. Faltava `ai-coach` (e o piso ja cobria `passkey-auth`).

## Efeito que isso causava — funcionalidade invisivel

`ai-coach` esta **ACTIVE** no projeto Supabase (Management API
`/v1/projects/<ref>/functions`, 2026-12-08). Mas `src/hooks/useAICoach.ts:40` faz
`isFunctionDeployed("ai-coach")` antes de qualquer chamada; com a funcao fora da
allowlist compilada, o hook nunca chamava, e o recurso de AI Coach simplesmente
nao existia no site publicado — sem erro, sem aviso, so um botao a menos.

## Correcao aplicada no codigo (`VERIFIED_DEPLOYED`)

`src/lib/edgeAvailability.ts` mantem um piso de funcoes sabidamente deployadas,
que entra na allowlist independentemente da env. `passkey-auth` ja estava la;
`ai-coach` foi adicionada em 2026-12-08 com a evidencia acima. Teste de regressao:
`src/test/edgeAvailability.test.ts` (allowlist vazia continua bloqueando tudo).

Adicionar ao piso é seguro para as duas pontas: se a funcao sair do ar, o 404 ja
e tratado por `markEdgeUnavailable` e a chamada nao se repete na sessao.

## O que ja foi feito

A PR #544 (branch `claude/feat-resgate-lote-i-261207-0730`) aplica A62:

- `scripts/ci/check-supabase-env.mjs` passa a **falhar** quando
  `VITE_DEPLOYED_EDGE_FUNCTIONS` esta vazia ou so com virgulas;
- `ci.yml` usa `'ci-sem-edge'` como fallback, para o PR nao quebrar o build e o
  guard continuar protegendo contra allowlist vazia de verdade.

Mergeada. O item "aprovar o merge da #544" que estava aqui **saiu**.

## O que falta (decisao do dono)

Nada bloqueante. Fechado em 2026-12-09:

1. ~~Criar o secret `VITE_DEPLOYED_EDGE_FUNCTIONS` no repositorio~~ — **criado**
   (`gh secret set`, 2026-12-09T17:50Z) com os 16 nomes de `.env.example`,
   incluindo `ai-coach` e `passkey-auth`. O CI deixa de cair em `ci-sem-edge`.
2. Opcional, no painel do Vercel: incluir `ai-coach` na variavel de Production
   para o bundle parar de depender do piso. **O piso ja resolve hoje** —
   `src/lib/edgeAvailability.ts:44` tem `VERIFIED_DEPLOYED = ["passkey-auth", "ai-coach"]`,
   aplicado em `getDeployedAllowlist()`, entao `useAICoach` chega a chamar a funcao
   no site publicado. Nao e funcionalidade invisivel; e redundancia de config.
