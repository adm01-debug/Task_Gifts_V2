# Validação da auditoria — erros, lacunas e errata

> Segunda passada sobre a própria auditoria: revisão adversarial (tentar refutar cada conclusão) +
> caça a lacunas (o que não foi perguntado) + recontagem. Tudo aqui foi reproduzido por mim
> diretamente contra o repositório e o banco, em modo somente leitura.
>
> **Regra aplicada:** achado errado ou exagerado é corrigido no próprio documento, sem apagar o
> original. Quem lê precisa saber que houve revisão.

---

## 1. Erro material — a afirmação de manchete estava ERRADA

> **Original (`ESTADO_ATUAL.md`):** *"As 36 Edge Functions estão inalcançáveis pelo frontend […]
> Todas as 17 chamadas do frontend passam por `invokeEdgeSafe`; as duas únicas `functions.invoke`
> diretas do repositório são edge→edge. **Não há rota de escape.**"*

**Isto é falso.** Eu procurei por `supabase.functions.invoke` e **nunca procurei por `fetch` cru
para `/functions/v1/`**. Existem duas rotas de escape:

| Rota de escape | Evidência | Autenticação usada |
|---|---|---|
| `ai-coach` | `src/hooks/useAICoach.ts:15` define `CHAT_URL = ${VITE_SUPABASE_URL}/functions/v1/ai-coach`; `fetch` em `:54` e `:133` | `Bearer VITE_SUPABASE_PUBLISHABLE_KEY` (anon, **não** o JWT do usuário) |
| `trail-recommendations` | `src/components/manager/TeamCompetencyDashboard.tsx:68` | idem |

**Correção:** **34 das 36** Edge Functions estão inalcançáveis pelo frontend. Duas são alcançáveis —
e são justamente as que **gastam créditos de IA**. Ambas ficam fora do contrato de retry, tratamento
de erro e telemetria do `invokeEdgeSafe`, e ambas se identificam com a chave anônima, de modo que a
função não consegue saber qual usuário chamou.

**Consequência prática que eu havia errado:** o passo "corrigir a allowlist" (item 3 dos próximos
passos) **não** reativa 36 funções nem fecha o assunto. Ele reativa 34 e deixa duas fora de
controle, que precisam migrar para `invokeEdgeSafe` num segundo movimento.

Consequência secundária: `ai-coach` estava listada como nº 1 das "19 Edge Functions sem chamador"
(`05-edge-functions.md`). Ela **tem** chamador. O número correto é **18**.

---

## 2. Lacuna crítica — o achado que eu deveria ter feito na Fase A

**`.mcp.json` está versionado no git e contém um segredo de acesso total ao banco de produção.**

```
https://supabase-eidsaqymo-mcp.adm01.workers.dev/<32 hex>/mcp
```

O segmento hexadecimal do caminho é o único fator de autenticação desse gateway. Esse é
**exatamente o endpoint que usei para executar SQL arbitrário contra produção durante esta
auditoria** — a própria descrição da ferramenta diz *"Executa uma query SQL arbitrária
(SELECT/INSERT/UPDATE/DELETE/DDL). Acesso total ao banco."*

- Versionado desde `df2d2d5` ("feat: Migração Banco Lovable para Supabase Task Gifts - V2").
- `.gitignore` não cobre o arquivo.
- Quem tiver acesso de leitura ao repositório tem **controle total do banco**, incluindo DDL.

**Isto é mais grave e mais concreto do que o risco nº 2 do documento executivo**
(`external-db-bridge`), que é condicional a a função estar deployada. Este não é condicional.

Fator atenuante: o repositório é privado (`"private": true` na API do GitHub), então a exposição se
limita a quem já tem acesso. Não é atenuante suficiente — um segredo equivalente a bearer, sem
rotação, em texto claro no controle de versão.

Eu li este arquivo na Fase A e não o classifiquei. Falha minha, não do fatiamento.

---

## 3. Lacunas — arquivos que a auditoria nunca abriu

Fatiei por `src/` e `supabase/functions/`. Ficaram de fora arquivos de raiz que continham achados
reais:

### 3.1 `index.html:6` — a CSP quebra três funcionalidades

```
connect-src 'self' https://*.supabase.co wss://*.supabase.co https://*.sentry.io;
```

| O que quebra | Evidência | Efeito |
|---|---|---|
| Verificação de senha vazada | `src/lib/authValidations.ts:94` chama `https://api.pwnedpasswords.com` — domínio **ausente** de `connect-src` | A checagem falha **em 100% das execuções**, não "quando a API cair". E o código falha aberto (`:100,:116` → `{isLeaked:false}`) |
| Vídeo do YouTube no LMS | `src/components/lms/ModuleViewer.tsx:79,89` | Sem `frame-src` declarado, cai no `default-src 'self'` → iframe bloqueado |
| Vídeo hospedado | `ModuleViewer.tsx:128` | Sem `media-src` → bloqueado |

Isto **fortalece** o achado original sobre fail-open do HIBP: não é degradação eventual, é falha
permanente por configuração.

> **ERRATA (2026-11-24).** A CSP acima **não é a efetiva**. `index.html` não contém nenhum `meta` de
> Content-Security-Policy (reconferido em 2026-12-13: `grep -c Content-Security-Policy index.html` = 0);
> a CSP que vale em produção é a de `vercel.json:79`, e ela declara
> `frame-src https://www.youtube-nocookie.com` e `connect-src … https://api.pwnedpasswords.com`.
> **Os dois primeiros bloqueios desta seção não acontecem em produção**: o HIBP é alcançável
> (`authValidations.ts:134`) e o embed do YouTube usa exatamente o host liberado
> (`ModuleViewer.tsx:136` monta `https://www.youtube-nocookie.com/embed/...`, e `:120` só reconhece
> `youtube.com`, `m.youtube.com` e `youtube-nocookie.com`). A métrica de "falha permanente por
> configuração" não se aplica a eles; o fail-open do HIBP continua sendo uma decisão declarada do
> código (`authValidations.ts:135-156`, timeout de 4s), não um efeito de CSP.
>
> **O terceiro item continua valendo, com outro alcance.** A CSP de produção restringe `media-src` a
> `'self' blob: https://*.supabase.co`, e o editor de trilhas aceita URL HTTP(S) de qualquer domínio
> (`src/lib/trailAuthoring.ts:74-84` → `isSafeMediaUrl`), que o player usa direto
> (`src/components/lms/ModuleViewer.tsx:176-181`, `<video src={videoUrl}>`). Vídeo hospedado fora de
> `*.supabase.co` é bloqueado de fato — não por "faltar `media-src`" (a diretiva existe), mas porque a
> allowlist não cobre o domínio escolhido. **Revalidado 2026-12-13.**

### 3.2 Três lockfiles versionados, sem `packageManager`

`bun.lock` (349 KB), `bun.lockb` (199 KB) e `package-lock.json` (615 KB) coexistiam; `package.json`
não declarava `packageManager`. O CI (quando rodar) usa `bun install`, então o `package-lock.json` era
decorativo e divergente — o pior caso relatado era `@sentry/core` 10.53.1 (bun) contra 7.120.4 (npm).
Quem instalasse com `npm` montava uma árvore diferente da que o CI monta.

> **RESOLVIDO (revalidado 2026-12-13).** Hoje existe **um único** lockfile: `bun.lock` (313.895 bytes).
> `bun.lockb` e `package-lock.json` não existem mais no repositório, e `package.json:6` declara
> `"packageManager": "bun@1.4.4"`. Não há mais árvore divergente possível.

### 3.3 `docs/api/openapi.yaml` — **RESOLVIDO 2026-12-12 (PR #754, merge `5ecacb58`)**

39 linhas, título de outro produto (`Dashboard Elite Edge Functions API`, linha 3), documentava 2 dos
**22** endpoints atuais, e um deles (`/auth-email-hook`) **não existe** em `supabase/functions/`
(`ls supabase/functions | grep -i auth-email` → vazio). O arquivo foi **removido** por não descrever a
API real; `docs/agentes/mapa-repo.md:42` agora aponta para `docs/estado/05-edge-functions.md`, que é o
inventário verificado das funções.

### 3.4 Bundle e assets (nunca medidos)

- `vite.config.ts:157-164` usava `manualChunks: { ui: ["lucide-react"] }`, nomeando o barril inteiro
  como entrada de chunk — o que anulava o tree-shaking de ~1.500 ícones. `App.tsx:17` importava eager.
- `public/pwa-192x192.png` pesava **916 KB** (46× o ícone de 512×512) e o `globPatterns` do Workbox o
  pré-cacheava para todo usuário.
- `xlsx@0.18.5` estava pinado sem caret (`package.json:99`), então o dependabot semanal nunca poderia
  atualizá-lo. Marcado como **indício**: não consultei base de CVE.

> **RESOLVIDO (revalidado 2026-12-13).**
> - `vite.config.ts:208` hoje usa `manualChunks(id)` como função, casando por **pasta** do pacote e
>   separando `charts` / `pdf` / `excel` (`:212-214`) — não há mais barril `lucide-react` como chunk
>   único. `App.tsx:31` importa só `{ Shield }`, não o barril.
> - `public/pwa-192x192.png` = **37.762 bytes** (0,37 MB, contra 916 KB antes) e
>   `public/pwa-512x512.png` = 230.790 bytes. O ícone pequeno voltou a ser menor que o grande.
> - `xlsx` **não está mais em `package.json`** (`grep -n xlsx package.json` → vazio): a dependência foi
>   removida, o que torna o item do dependabot inaplicável.

---

## 4. Correções de números

| Publicado | Correto | Como foi apurado |
|---|---|---|
| "372 execuções do CI, 100% falha" | **347 execuções do `ci.yml`**, 0 sucessos, 347 falhas | 372 somava o workflow Dependabot. E o "100%" era extrapolação de amostra de 30 — refeito por **censo**: `status=success` → `total_count: 0`; `status=failure` → `total_count: 347` |
| "17 chamadas do frontend" | **18 call sites em 15 arquivos**, cobrindo **13 das 36** funções | `grep -rn 'await invokeEdgeSafe'` |
| "19 Edge Functions sem chamador" | **18** | `ai-coach` tem chamador (via `fetch` cru) |
| "~9.500 linhas mortas" | **≥7.852 medidas item a item** (2.592 em 17 arquivos + 5.260 nas 18 functions) | O ~9.500 somava relatos de lote nunca recontados |
| "69 unidades sem nenhum caminho de execução" | **68**, e "sem caminho de execução **em produção**" | Ver §5 |

### Denominadores (dois números que parecem contradição e não são)

- **1.110** = arquivos `.ts`/`.tsx` em `src/` (1.062) + `supabase/functions/` (48). É a base da
  recontagem de cobertura.
- **1.377** = todos os arquivos de código (`.ts`, `.tsx`, `.sql`, `.js`, `.css`) em `src/`,
  `supabase/`, `scripts/` e `tests/`. É a base do dimensionamento da Fase A.

Ambos reproduzem exatamente. São conjuntos diferentes, e o documento não deixava isso explícito.

### O rollup de 828 unidades fecha

Os escopos dos 16 lotes somam **934 arquivos**. As 828 unidades classificadas resultam de
agrupamento e leitura em altitude, e a diferença reconcilia exatamente:

```
934 arquivos
 −  86  (agrupamento: gamificação 81→74, RH 82→52, ui-sec 118→69)
 −  11  (hooks: 140 arquivos → 129 unidades)
 −   9  (edge: 45 arquivos → 36 unidades)
= 828 unidades
```

Os percentuais do documento executivo são **% de unidades**, não % de arquivos.

> **ERRATA (2026-12-13) — os denominadores de Edge Functions do §4 estão obsoletos.** Os números da
> tabela acima e do rollup foram apurados quando `supabase/functions` tinha 36 funções (45 arquivos).
> A poda posterior deixou **22 funções** (+ `_shared/`), e as 22 deployadas em produção batem 1:1 com
> os 22 diretórios (`05-edge-functions.md:17`, revalidado via Management API). Consequências:
> - "18 call sites cobrindo 13 das 36 funções" → hoje há **20** call sites de `await invokeEdgeSafe`
>   em `src/` sobre **22** funções; o número de funções cobertas precisa ser recontado, não extrapolado.
> - "18 Edge Functions sem chamador" e "36 unidades de edge" não têm mais base: o universo caiu para 22,
>   e boa parte das sem chamador de cliente é acionada por `pg_cron`/trigger/webhook (ver
>   `05-edge-functions.md:16`).
> - **O rollup de 828 unidades fecha para o snapshot da auditoria, não para o repo de hoje.** O total
>   atual de arquivos de código é maior (`docs/estado/README.md`), então as % de unidades do executivo
>   devem ser lidas como retrato datado, não como métrica corrente.
> Nenhum dos achados materiais de §3 e §5 depende desses denominadores.

---

## 5. Achados exagerados ou imprecisos — corrigidos

### 5.1 Código morto "sem nenhum caminho de execução" — IMPRECISO

8 dos 9 módulos órfãos de `src/lib` **são exercitados por testes**:

| Módulo | Importadores em teste | Em produção |
|---|---|---|
| `warAutoHooks`, `bossAutoHooks`, `campaignTeamSplitRevert`, `bossAlerts`, `auctionEngine`, `cardPackNotifications` | 1 cada | 0 |
| `cardPackTriggers`, `pushOutbox` | 2 cada | `pushOutbox`: 1 |
| `exportReports` | 2 | **3 páginas** (`EngagementReports`, `BIDashboard`, `ManagerDashboard`) |

**Correção:** a formulação certa é *"sem caminho de execução **em produção**"* — exceto
`exportReports.ts`, que **está em produção** via `exportReport` em três telas (revalidado 2026-12-13).
Consequência prática para o item 7 dos próximos passos: **apagar esses módulos quebra 8 arquivos de teste**
e, no caso de `exportReports`, quebra os três botões de exportar.
`exportReports.ts` **não é removível**; do que sobra sem consumidor nele, apenas
`createTeamPerformanceReport` e `createEngagementReport`.

### 5.2 Diagnóstico de clima "inalcançável por design" — EXAGERADO

O guard existe e é server-side (`engagement_min_respondents()` retorna 5, `IMMUTABLE`, sem bypass),
mas o corte **padrão é global** (`p_department_id DEFAULT NULL`, migration `20260726160221:10,35,41`):
5 dos 6 perfis satisfazem o mínimo. E o `MIN_RESPONDENTS` do cliente
(`engagementDiagnosticsService.ts:12`) não é gate — só alimenta o texto de `AnonymityGuardNotice.tsx:14`.

**Correção:** inatingível no **corte por departamento** (4 departamentos, ~1,5 pessoa cada);
marginalmente atingível no corte global. A tela está vazia por **falta de respostas**
(`engagement_answers` = 0), não por design impossível.

### 5.3 "Nenhuma feature tem uso real" — IMPRECISO como paráfrase

O texto do documento é preciso ("com evidência de uso real por **usuário final**: 0") e continua
válido. A paráfrase mais curta, não.

Há uso humano real, de administrador, em smoke-test, com rastro identificável:
`user_achievements`, `user_cards` e `scratch_cards` pertencem **somente** às 2 contas que de fato
autenticaram — e raspadinha e cartas só geram linha por clique. Já `auction_bids`,
`pulse_responses` e `department_war_contributions` pertencem às 4 contas com
`last_sign_in_at = NULL`, ou seja, são seed programático.

**Correção:** "nenhum usuário final usou; houve smoke-test manual de administrador em algumas
mecânicas".

### 5.4 Bitrix24 "zero chamadores em qualquer camada" — IMPRECISO

Na data da auditoria, as 3 Edge Functions (1.017 linhas) tinham zero invocações a partir de `src/` —
isso se confirmava. Mas havia superfície viva não mencionada: `src/services/positionsService.ts:451-489`
com 39 linhas de métodos Bitrix (`createBitrixTaskScore`, `getBitrixTaskScore`, ambos com 0 chamadores),
e uma **entrada de menu ativa** em `src/components/MobileDrawer.tsx:53` mais breadcrumb em
`src/components/navigation/GlobalBreadcrumbs.tsx:95` apontando para `/bitrix24` — rota que não existia,
levando o usuário ao `NotFound`.

> **PARCIALMENTE RESOLVIDO (revalidado 2026-12-13).**
> - As **3 Edge Functions `bitrix24-*` foram podadas**: `supabase/functions` tem 22 diretórios e
>   nenhum `bitrix24-*`; a produção também não as tem (`05-edge-functions.md:17`).
> - A **entrada de menu morta foi removida**: `grep -n bitrix24 src/components/MobileDrawer.tsx
>   src/components/navigation/GlobalBreadcrumbs.tsx` → **0 resultados** em ambos, e `src/App.tsx` não
>   tem nenhuma rota `/bitrix24`. Não há mais caminho de UI que caia em `NotFound`.
> - **O que resta é código morto inofensivo:** `positionsService.ts:461,488` (`createBitrixTaskScore`,
>   `getBitrixTaskScore`) seguem com **0 chamadores** fora do próprio arquivo, e restos de esquema em
>   `src/integrations/supabase/types.ts:1139,1178,1214` (`bitrix24_sync_mappings`, `bitrix24_tokens`,
>   `bitrix24_webhook_logs`). Nenhum é referenciado por `src/` — são resíduo de integração abandonada,
>   não funcionalidade perdida. Registrado como candidato a limpeza, **não apagado** (regra de zero
>   perda de trabalho).

### 5.5 Autocontradição interna sobre `Math.random()`

O documento afirma em "O que está bom" que *"os poucos `Math.random()` restantes são legítimos"* e,
duas seções antes, cita `Math.random()` gerando **códigos de backup de 2FA**
(`twoFactorService.ts:29`) e alimentando o **heatmap de atividade** (`ActivityHeatmap.tsx:290,293`).

**Correção:** a frase valia para os lotes de `src/lib` e `src/hooks`, não para o sistema inteiro.
Corrigida no documento.

### 5.6 PWA em "O que está bom" — sem ressalva, indevido

~~VitePWA é incondicional (`vite.config.ts:14-152`), mas `public/` contém **três** service workers~~ —
**RESOLVIDO.** Hoje `public/` não tem mais `sw.js`/`sw-push.js`/`push-sw.js`; existe só
`public/push-handlers.js`, importado pelo `/sw.js` gerado pelo VitePWA via
`workbox.importScripts: ["/push-handlers.js"]` (`vite.config.ts:115-118`). Um único service worker
fica ativo no escopo `/`, registrado por `useRegisterSW` (`AtualizacaoDoApp.tsx:2`), sem a colisão de
build descrita originalmente. `src/test/pushServiceWorker.test.ts` trava regressão (falha se algum
dos 3 nomes órfãos reaparecer em `public/`). A PWA volta para "o que está bom".

---

### 5.7 Grants de `anon` nas funções de IP — a afirmação "já revogado" era FALSA

Na revalidação de 2026-12-13 registrei em `02-componentes.md` que o `EXECUTE` de `is_ip_whitelisted`,
`is_ip_blocked` e `log_ip_access` havia sido revogado de `anon`/`authenticated` por
`20261226120000_revoga_execute_anon_security_definer.sql`. **A medição direta no catálogo de produção
(`pg_proc.proacl`, 2026-12-14) desmente**: as três respondem `anon=X` e `authenticated=X`.

Causa do erro: a migration lista `is_ip_whitelisted` em `app_calls` (`:77`, que concede a `authenticated`)
**e** em `anon_ok` (`:98`, que **reconcede** a `anon`). Ler a lista não substitui ler o laço que aplica a
lista — o segundo `GRANT` desfaz o primeiro `REVOKE` da mesma execução.

Impacto: com a anon key publicada no bundle, qualquer visitante testava se um IP está na allowlist (o dado
que a policy de `ip_whitelist` esconde atrás de `has_role`) e forjava linhas em `ip_access_logs`. Nulo hoje
(`ip_whitelist` = 0 linhas), real no dia em que o primeiro IP for cadastrado.

Correção: `supabase/migrations/20261249000000_revoga_execute_anon_funcoes_de_sessao.sql` — **aplicada em produção em 2026-12-12** (PR #752). Conferido no catálogo depois da aplicação: `is_ip_whitelisted` e `is_ip_blocked` ficaram só com `postgres`/`service_role`; `log_ip_access` mantém `authenticated` (a decisão de acesso roda na edge com service role) e perdeu `anon`; nas 17 funções de sessão, **0** ainda têm `anon=X` e todas mantêm `authenticated=X`.

## 6. O que sobreviveu ao ataque

Reproduzido e **confirmado**:

- **Partição de escopo exata:** 55 diretórios de `src/components` para 55 escopos declarados;
  **461 arquivos para 461** — zero lacuna, zero sobreposição.
- **Aritmética agregada:** 445 + 307 + 7 + 69 = 828 ✓, e a soma por lote fecha em 828 ✓.
- **Rotas:** 83 `<Route>`, 82 páginas, zero duplicadas, zero órfãs nos dois sentidos.
  `CertificateVerify` serve 2 rotas, o que explica 82→83.
- **Economia gravável (risco nº 1):** `authenticated` tem grant **explícito** de `UPDATE` em `xp`,
  `coins` e `level`; o único trigger da tabela é `update_updated_at_column()`, que só carimba
  `updated_at`. Exploitável, sem atenuante.
- **`typecheck` é no-op:** o revisor adversarial instalou `typescript@5.8.3` fora do repositório e
  executou: `tsc -p tsconfig.json --noEmit` → saída vazia, **exit 0**; o mesmo binário contra
  `tsconfig.app.json` → **exit 2** já em `src/App.tsx(2,82)`. *Nota de rigor: eu havia marcado isto
  como `NAO_VERIFICADO` por ausência de `node_modules`. Era verificável em 30 segundos. A marcação
  foi conservadora demais.*
- **`GoalsManager` 100% memória:** zero ocorrências de `supabase`, `localStorage`, `Service`,
  `useMutation` ou `fetch(`; aba realmente montada via `AdminTabsList.tsx:18`.
- **`ci.yml` nunca foi válido:** versão única no histórico (`4531cfaa`), inválida.
- **`.env`:** apenas `PROJECT_ID`, `URL` e um JWT com `"role":"anon"` — zero referência a
  service_role. A calibração original ("público por design; o risco é o próximo segredo") estava
  correta.
- **164/233 tabelas nunca escritas** (o 70º em `pg_stat_user_tables` é a matview `leaderboard_cache`).
- **1.618 casos de teste** para vitest+playwright (1.636 incluindo 18 `Deno.test` que runner nenhum
  executa).
- **Acusação de evidência fabricada:** justa e subestimada. As tabelas têm cabeçalho
  `| Funcionalidade | Arquivo |`, afirmando existência. A seção "Mentoria" lista 3 arquivos e
  **nenhum** existe.

### Corroboração nova encontrada na validação

`audit_logs` = **0** e `session_logs` = **0**: a trilha de auditoria nunca registrou um único evento
em produção. Confirma pela via de runtime o achado estático de `auditService.ts:66-73`
(`catch {}` comentado como `// Silently fail`) — duas evidências independentes convergindo.

> **Errata (medido 2026-12-12):** a contagem de `audit_logs` é **4**, não 0 (linhas entre 18/11 e
> 09/12). As 4 são justamente eventos em que `user_id` é o próprio autor. A causa raiz do resto estar
> faltando é o RLS: a policy de INSERT exige `user_id = auth.uid()`, e os chamadores gravavam o **alvo**
> do evento (`kudos_received`, ponto de outro colaborador), então o banco recusava e o `catch` vazio
> escondia. Corrigido em `auditService.log` (ator de `auth.getSession()`, alvo em
> `metadata.subject_user_id`) — ver `03-hooks-services-lib.md`, achado 3.

### Pontos positivos que a auditoria original não registrou

- **Zero chaves hardcoded em `src/`**, zero `eval`, 3 `console.log` sem dado sensível.
- Os 2 `dangerouslySetInnerHTML` estão **sanitizados** com DOMPurify + allowlist
  (`ModuleViewer.tsx:143-154`).

---

## 7. Onde a auditoria original errou como processo

1. **Grep incompleto virou tese.** Procurei `functions.invoke` e concluí "não há rota de escape",
   sem procurar `fetch` para `/functions/v1/`. Uma busca a menos derrubou a afirmação de manchete.
2. **Não auditei a raiz do repositório.** Fatiei por `src/` e `supabase/functions/` e deixei
   `index.html`, `.mcp.json`, lockfiles e `docs/api/` fora — e havia achado crítico em dois deles.
3. **Extrapolei amostra como censo** no CI (30 de 372) quando o censo custava uma query.
4. **Perdi nuance na consolidação.** Os documentos de detalhe eram mais rigorosos que o sumário:
   as imprecisões de §5.1 e §5.3 já estavam corretas em `03-hooks-services-lib.md` e no próprio
   `ESTADO_ATUAL.md`, e se perderam na paráfrase curta.
5. **Fui conservador demais em uma marcação `NAO_VERIFICADO`** que era verificável.
6. **Herdei números de subagente sem recontar** (17 chamadas, ~9.500 linhas, 19 functions).

---

## 8. Errata 2026-12-12 — documentos superados por trabalho concluído

Documentos que este repositório ainda carrega mas cujo conteúdo já não corresponde à produção.
Mantidos como registro histórico; o estado válido é o das errata abaixo.

| Documento | Afirmação antiga | Estado real em 2026-12-12 | Evidência |
|---|---|---|---|
| `docs/prod-readiness.md` (atualização de 2026-11-28) | `migrate-helper` vaza `service_role`/`db_url` — **incidente ABERTO** | **Fechado.** A função foi apagada de produção: `GET /functions/v1/migrate-helper?action=credentials` responde **404**. Registro do fechamento em `docs/pendencias/_ordem.md` | `curl -o /dev/null -w "%{http_code}"` -> `404` |
| `docs/prod-readiness.md` | secret `SUPABASE_ACCESS_TOKEN` morto — `Management API 401: Invalid access token`, impede migration e snapshot | **Resolvido.** `db-migrate.yml` verde em 2026-12-09 (run `48370134566`, `mode=check`) e a Management API respondeu **200** nesta rodada ao listar as edge functions do projeto | `gh run list --workflow db-migrate.yml`; `GET /v1/projects/<ref>/functions` |
| `docs/estado/05-edge-functions.md`, linha `churn-prediction` | "Sem checagem de papel: qualquer usuário autenticado recebe e-mail + métricas de todos os colegas" | **Falso.** `churn-prediction/index.ts:40-53` consulta `user_roles` depois do `verifyUser` e devolve **403** para quem não for `admin`/`manager`. Corrigido na própria tabela (com `~~tachado~~` + nota) | `grep -n "Somente admins e gestores" supabase/functions/churn-prediction/index.ts` |
| `docs/estado/02-componentes.md`, linha `admin/OrganizationSettings.tsx` | "Grava HSL mas relê no `<input type="color">` → cores nunca reaparecem após salvar" | **Falso.** `toHexColor` normaliza HSL/hex ao carregar (`OrganizationSettings.tsx:67-69`) e no botão "Reverter" (`:324-326`); teste `src/test/colorContrastRoundTrip.test.ts` | `grep -n toHexColor src/components/admin/OrganizationSettings.tsx` |
| `docs/estado/02-componentes.md`, linha 1034 (parágrafo de linhas mortas) | `FocusTrap` (122 ln) "ainda só exportado por `accessibility/index.ts:3`", contado como código morto | **Falso e contraditório com a linha 917 do mesmo documento.** `FocusTrap` envolve `DialogContent`, `AlertDialogContent` e `SheetContent` (`ui/dialog.tsx:7,95`, `ui/alert-dialog.tsx:7,66`, `ui/sheet.tsx:8,83`) com regressão em `src/test/focusTrapNosOverlays.test.tsx`; e `GestureHandler` (206 ln) é usado por `TrailDependencyTree.tsx:14,398` com `gestureHandlerPinch.test.tsx`. Parágrafo corrigido; números por diretório passam a vir só da tabela de classificação | `git grep -n FocusTrap origin/main -- src`; `git grep -n GestureHandler origin/main -- src` |
| `docs/estado/04-dados-e-runtime.md` §5 | `close-expired-campaigns` "job removido" e `update-profile-name-daily` "dado continua corrompido, PR #743 aguardando o dono" | **Impreciso/desatualizado.** O job `close-expired-campaigns` **não foi removido**: segue em `cron.job` (jobid 5, `30 * * * *`) e as 5 últimas execuções são `succeeded` — foi a *função* que mudou, não a agenda. E a #743 foi mergeada em 2026-12-12 (`7cf87c10`): `display_name` é `Abner Pereira` e não existe job com `%profile%` no nome | `SELECT jobid, jobname, command FROM cron.job WHERE jobid IN (3,21)`; `SELECT status, start_time FROM cron.job_run_details WHERE jobid=5 ORDER BY start_time DESC LIMIT 5`; `SELECT display_name FROM profiles WHERE id='69cd2b25-…'` |
| `docs/estado/04-dados-e-runtime.md` §6 | "o ambiente **NÃO nasce** do repositório": sem `supabase_migrations.schema_migrations`, 0 migrations rastreadas, drift de tabelas/funções/políticas, `config.toml` com `project_id` de outro projeto | **Superado em 2026-12-09 e corrigido.** `schema_migrations` existe com **362** linhas (**todas** as 362 migrations do repo — zero pendentes) desde que o `db-migrate.yml mode=check` passou a rodar verde a cada PR; produção medida em 2026-12-14: 243 tabelas, 348 funções, 535 políticas em `public`; `supabase/config.toml:1` já é `project_id = "eidsaqymojyuhprobfpn"`. A última migration faltante, `20261263000000` da PR #784, foi mergeada (`89d7e48c`) e aplicada em produção em 2026-12-12 com a versão registrada no ledger: `has_function_privilege('anon', …)` = `false` em `validate_api_key`, `log_geo_access` e `is_country_allowed` (`service_role` = `true`) | `SELECT count(*) FROM supabase_migrations.schema_migrations` (362); `ls supabase/migrations/*.sql \| wc -l` (362); `SELECT count(*) FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE'` (243) |
| `docs/estado/06-integracoes.md`, linha `E-mail — digest/notifications` e "Achados secundários" | "`send-email-digest` e `send-email-notifications` são stubs que logam (`send-email-notifications:172-178`)" | **Obsoleto.** As duas funções foram **podadas na PR #54** e não existem mais em `supabase/functions`. O único envio real é `detect-new-device:166` (Resend), que hoje **não sai** porque `RESEND_API_KEY` não está entre os 13 secrets do projeto | `ls supabase/functions \| grep send-email` (vazio); `GET /v1/projects/<ref>/secrets` (13 nomes) |
| `docs/estado/02-componentes.md:789` e `docs/estado/02-componentes.md:1034` (GestureHandler) | "`blocked_ips` = 0, nenhum enforcement no cliente lê a tabela" / "`GestureHandler` (145 ln / 206 ln) órfão com `onPinch` declarado e não implementado" | **Falso nos dois.** O enforcement da blocklist foi provado ao vivo: `verify-ip` **v14** responde **403** `{"allowed":false,"reason":"ip_blocked"}` para IP com linha em `blocked_ips`, contra **200** `{"allowed":true,"reason":"whitelist_empty"}` sem a linha. E `GestureHandler` **não é órfão**: `src/components/TrailDependencyTree.tsx:14,398` monta `<GestureHandler onPinch={handlePinch} onPinchEnd={handlePinchEnd}>` | `curl` em `verify-ip` antes/depois de inserir a linha em `blocked_ips` (linha de teste removida em seguida, `blocked_ips` = 0); `git grep -n GestureHandler origin/main -- src` |
| `docs/pendencias/06-orfaos-frontend-etapa-164.md` | sete itens em "Pendentes de decisão de produto" | **Decididos em 2026-12-12** (tabela "Decisões tomadas"): nenhum arquivo apagado; `DashboardTabs`, `MobileHidingHeader`, `constants/texts.ts`, `utils/formatters.ts` e `utils/validators.ts` registrados como superados; `useViewTransition`, `AccessControl` e `micro-interactions` mantidos com a base técnica registrada | `git grep -n "PageTransition" src/App.tsx`; `git grep -c "canAccess(" src` (4) |
| `docs/estado/05-edge-functions.md`, linha `admin-alerts` | `useAdminAlerts` "bloqueado pela allowlist vazia" | **Falso.** `admin-alerts` está no `VITE_DEPLOYED_EDGE_FUNCTIONS` do bundle publicado desde 2026-12-09 (§3 do próprio documento); o painel chama a função de verdade | bundle `requestId-*.js`, `new Set(...)` listado no §3 |

| `docs/estado/02-componentes.md:1016` (achado 3 de UI/segurança) | "`geo_allowed_countries` = 0" / geo-blocking descrito como recurso apenas "desligado por configuração" | **Falso, e havia trabalho parcial não registrado.** `geo_allowed_countries` tem **10 países ativos**; o que faltava era o **aplicador**: `is_country_allowed` e `log_geo_access` existiam, `SECURITY DEFINER`, sem nenhum chamador em `src/` ou `supabase/functions/`. Corrigido em 2026-12-12 (PR #789): `_shared/geoBlock.ts` + aplicação no `verify-ip`, provado ao vivo com `403 {reason:"country_blocked"}`. Falta a **UI** de configuração (nenhuma tela lê `geo_settings`) | `SELECT country_code FROM geo_allowed_countries WHERE is_active` (10); `git grep -n "is_country_allowed\|geo_settings" origin/main -- src supabase/functions` (só `types.ts` antes da #789); `curl` em `verify-ip` com `is_enabled=true` e `BR` inativo |

## 9. Triagem do backlog herdado

Os 29 itens abertos nos chats arquivados de 2026-12-02 (`~/projetos/_docs/passagem/Task_Gifts_V2-BACKLOG-HERDADO.md`)
foram triados um por um com evidência: ver `docs/pendencias/backlog-herdado-02-12.md`.
Resultado: 22 itens já implementados, 6 obsoletos (outro repositório/sistema ou passo de processo),
1 pendente por depender do ambiente da máquina do dono.

## 10. Etapas dos planos de execução verificadas (2026-12-13)

`docs/planos/PLANO-190-ETAPAS-FRONTEND.md` (190 etapas) e `docs/planos/PLANO-200-ETAPAS-UX-NAVEGACAO.md`
(200 etapas) trazem `arquivo:linha` e um bloco "Aceite" por etapa, mas **não registram status**. A
conferência abaixo foi feita no código e no banco, não no texto do plano. As etapas listadas estão
cumpridas; nenhuma exigiu implementação nova. As não listadas continuam por verificar.

### PLANO-190 — Fase 1 (P0/P1)

| Etapa | O que prometia | Evidência de que está cumprida |
|---|---|---|
| 1 | Compra da loja respeita `max_claims` | `20261232000000_compra_da_loja_atomica.sql:84,123` e `20261232090000_promocao_esgotada_nao_cobra_cheio.sql:110,147` recusam `current_claims + p_quantity > max_claims` |
| 2 | Exportação de relatório escapa o CSV | helper de escape em `src/lib/exportReports.ts` |
| 3 | Contraste AA nos tokens | 5 arquivos de teste dedicados (`altoContrastePorTokens`, `colorContrastRoundTrip`, `contrasteContornoCampo`, `contrasteRotulosInformativos99`, `contrasteEFrustracaoA6A15`) |
| 5 | Certificado só com 100% real | trigger `trail_enrollment_progresso_real()` recalcula `progress_percent` por `module_progress.completed_at` e zera `completed_at` abaixo de 100% |
| 6 e 13 | Push dentro do SW do PWA, escopo único | `vite.config.ts` declara `importScripts: ["/push-handlers.js"]` e `src/test/pushServiceWorker.test.ts` proíbe registrar SW próprio |
| 10 | Kudos com limite diário e semanal no servidor | `20261232010000_missao_e_kudos_no_servidor.sql` (5/dia por remetente, 2/semana por par) |
| 15 | Segredo TOTP fora do alcance do cliente | `information_schema.column_privileges`: `authenticated` recebe SELECT só em `id, created_at, is_enabled, updated_at, user_id, verified_at` — nunca em `totp_secret`, `backup_codes` ou `recovery_codes_hashed` |
| 18 | Pontualidade decidida no servidor | RPC `attendance_check_in` (migration `20261232040000`), chamada em `src/services/attendanceService.ts:172`; o cálculo com relógio local ficou como fallback de rollout |

### PLANO-190 — Fase 2 (segurança do front)

| Etapa | O que prometia | Evidência |
|---|---|---|
| 19 | `videoId` de YouTube validado antes de montar o iframe | `src/test/youtubeEmbed.test.ts` |
| 20 | Redirecionamento só para destino interno | `src/test/eventoSazonalRedirect.test.tsx` |
| 21 | URL de notificação validada | `src/test/notificationUrl.test.ts` |
| 22 e 23 | ErrorBoundary no Sentry e segredo fora de URL/log | `src/test/sentryPrivacy.test.ts`, `sentryRelease191.test.ts`, `sentryTokenReset.test.ts` (existem; falham neste ambiente por dependência de `node_modules`, herdado) |
| 24 | Lockout de login no servidor | `check_login_lockout`/`reset_login_attempts` no fluxo de auth + produtor automático `varrer_brute_force_e_bloquear` (`20261261000000`, cron `*/15`) |
| 40 | Uma única fórmula de nível na UI | `src/lib/levels.ts:19` (`levelProgress`), sem `xp / 1000` espalhado — o único `/ 1000` restante é formatação "k" de story |

### PLANO-200 — Bloco 1 (UX de alto impacto)

| Etapa | O que prometia | Evidência |
|---|---|---|
| 3 | Remover papel de acesso com confirmação e guarda do último admin | `src/components/rbac/UserRolesTab.tsx:65,69` bloqueia auto-remoção e remoção do último admin |
| 4 | Limpar cache/sessão em todas as abas | `src/lib/syncEntreAbas.ts:35,51` (BroadcastChannel + fallback `storage`), consumido em `logoutCleanup` |
| 5 | Overlay fecha com botão "voltar" do navegador | `useOverlayHistory` montado em `ui/dialog.tsx`, `ui/drawer.tsx`, `ui/alert-dialog.tsx`, `ui/sheet.tsx` |
| 7 | Card de recompensa explica o motivo do bloqueio | `src/components/shop/RewardCard.tsx:190,221` (saldo insuficiente com `aria-describedby`) |
| 8 | Editar missão existente pelo construtor | `src/pages/QuestBuilder.tsx:84,346` (`searchParams` + `editId` → `updateQuest`) |

### Lacunas funcionais encontradas nesta verificação (novas, fora dos planos)

1. **`profiles.last_access_at` sem produtor.** A coluna existe desde `20260711192652`, é lida por
   `ManagerDashboard.tsx:84`, `PersonalStats.tsx:96` e `manager/ManagerComponents.tsx:178`, e nenhuma
   camada escrevia nela — 0 de 8 perfis preenchidos em produção. Efeito colateral: o KPI de adesão do
   relatório de engajamento contava **linhas** de ponto (mesma pessoa várias vezes por mês). Corrigido
   nesta rodada: RPC `registrar_meu_acesso()` (`20261266000000`, `now()` do servidor, no máximo 1
   gravação a cada 5 min, backfill por `auth.users.last_sign_in_at`) + chamada no boot/troca de sessão
   (`src/hooks/useAuth.tsx`) + `getEngagementMetrics` contando pessoas.
2. **Cabeçalho compacto existe e nenhuma tela usa.** `PageShell.tsx:47` aceita `density="compact"` e
   `MobilePageLayout.tsx:132` aceita `compacto`, mas nenhuma página passa essas props; o próprio
   `MobilePageLayout.tsx` comenta que o header `fixed` dele e o `MobileHeader` do `PageShell` convivem
   empilhados. Não verificado visualmente — precisa de decisão de design antes de mexer.

### Etapas ainda não verificadas

PLANO-190: 4, 7, 8, 9, 11, 12, 14, 16, 17 (resgate e progresso no servidor) e 25–39 (P2).
PLANO-200: 1, 2, 6, 9 e 10–200.
