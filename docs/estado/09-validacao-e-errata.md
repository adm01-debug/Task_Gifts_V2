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
| 2 | Contraste AA nos 5 tokens de fundo vivo (tema escuro e claro) | Os tokens foram **escurecidos** em vez de trocar o texto: `.dark --primary: 24 95% 34%` e `:root --primary: 24 95% 34%` (branco 5,88:1), `--success: 150 70% 30%` no claro (4,84:1) e `--success-foreground: 228 35% 6%` no escuro (11,02:1). Recalculado pela fórmula WCAG nos 11 pares do `src/index.css`: nenhum abaixo de 4,5:1 (pior caso `--secondary` escuro = 4,59:1). Os overrides `text-white` citados no plano não existem mais em `DepartmentMissions`/`BehavioralBadgesWidget`/`Leagues` |
| 3 | Remover papel de acesso com confirmação e guarda do último admin | `src/components/rbac/UserRolesTab.tsx:65,69` bloqueia auto-remoção e remoção do último admin |
| 4 | Limpar cache/sessão em todas as abas | `src/lib/syncEntreAbas.ts:35,51` (BroadcastChannel + fallback `storage`), consumido em `logoutCleanup` |
| 5 | Overlay fecha com botão "voltar" do navegador | `useOverlayHistory` montado em `ui/dialog.tsx`, `ui/drawer.tsx`, `ui/alert-dialog.tsx`, `ui/sheet.tsx` |
| 6 | Cabeçalho compacto no celular (uma única barra fixa) | `PageShell.tsx:129-146`: no celular o bloco de título não é mais `sticky` (`py-4 mb-4`) e o `h1` fica `sr-only` (`:180-187`), sobrando só o `MobileHeader`; o selo `Protocolo de Treinamento Elite` e o `Visualizando {title}` foram removidos (regressão em `src/test/cabecalhoMobile.test.ts:38`); as 15 páginas que embrulham `PageShell` + `MobilePageLayout` passam `hideHeader`; `MobileBottomNav` é renderizado só em `App.tsx:202` |
| 7 | Card de recompensa explica o motivo do bloqueio | `src/components/shop/RewardCard.tsx:190,221` (saldo insuficiente com `aria-describedby`) |
| 8 | Editar missão existente pelo construtor | `src/pages/QuestBuilder.tsx:84,346` (`searchParams` + `editId` → `updateQuest`) |
| 9 | Resgate idempotente e atômico no servidor | RPC `purchase_shop_reward(uuid, integer, uuid)`: preço e estoque lidos no banco com `FOR UPDATE`, débito + baixa de estoque + pedido na mesma transação e `already_processed` no replay (ver etapas 4/11/16 do PLANO-190 abaixo) |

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

### PLANO-200 — Bloco 2 (botão Voltar e controle de fluxo, etapas 10–28)

Verificado por código em 2026-12-15, contra a main `5503c6f9`. Toda linha cita o arquivo e a linha do
repositório; nenhuma etapa foi marcada por nome de commit ou de PR.

| Etapa | O que prometia | Evidência |
|---|---|---|
| 10 | Voltar não sai da página com overlay aberto | `useOverlayHistory` montado em `src/components/ui/dialog.tsx:32`, `ui/drawer.tsx:24`, `ui/alert-dialog.tsx` e `ui/sheet.tsx`; o mesmo hook fecha o menu do `MobileBottomNav`; teste `src/test/overlayHistory.test.ts` |
| 11 | Rótulo contextual do Voltar | `src/components/navigation/BackLink.tsx:15,17` (props `label`/`rotuloCompleto`) monta `Voltar para ${nomeDoDestino}` em `:55`; o rótulo por rota vem de `src/lib/routes.ts:53` |
| 12 | Voltar do cabeçalho mobile respeita `backPath`/`backFallback` | `src/components/navigation/PageShell.tsx:32,65` repassa `backFallback` ao `MobileHeader.tsx:22,66`, que renderiza `<BackLink to={backFallback} onBack={onBack}>` |
| 13 | Pós-resgate com destino claro em vez de só celebração | `src/test/resgateComprovante.test.tsx:11,75`: há duas saídas homologadas — ver o comprovante ou continuar na loja |
| 14 | `replace` depois de login, cadastro e criação de registro | 12 chamadas `navigate(..., { replace: true })` em `src/`; no construtor de missão em `src/pages/QuestBuilder.tsx:354,371` o rascunho recém-criado entra na URL por `replace` |
| 15 | 404 com Voltar seguro | `src/pages/NotFound.tsx:21` detecta que `history.back()` não faz nada quando o 404 é a primeira página; `:60` oferece busca como saída |
| 16 | Voltar das telas `MobilePageLayout` respeita a origem | `src/components/mobile/MobilePageLayout.tsx:24,45` (prop `backPath`) e `:58-60` — `useSmartBack(backPath ?? "/")` prefere o histórico interno e usa o `backPath` como fallback; `:131` consome o mesmo destino no link |
| 17 | Trocar aba na barra inferior com `replace` | `src/components/mobile/MobileBottomNav.tsx:71` (comentário + `replace`): o Voltar não percorre todas as abas visitadas |
| 18 | Aba/filtros na URL | `src/pages/Shop.tsx:142` — `useUrlState("aba", "shop", ABAS_LOJA)`, ou seja a aba vive no parâmetro `aba` (o plano dizia `?tab=`, o nome escolhido no código foi `?aba=`); a mesma página já lê `?reward=`/`?item=` em `:85` |
| 19 | Construtor de missão sem publicação duplicada | `src/pages/QuestBuilder.tsx:301` limpa o `edit` com `replace`, `:354,371` troca para o `id` recém-salvo com `replace` e `:440` sai para `/manager` com `replace` |
| 20 | Guarda de alterações não salvas cobrindo o Voltar in-app | `src/contexts/NavigationGuardContext.tsx` + `src/hooks/useNavigationGuard.ts`, consultados em `src/App.tsx`, `QuestBuilder.tsx` e no próprio `BackLink.tsx` |
| 21 | `ModuleViewer` com saída rotulada e próximo passo | `src/components/lms/ModuleViewer.tsx:846` (`aria-label` "Fechar módulo e voltar à trilha"), `:87` (`nextModuleTitle` vira o CTA "Próximo") e `:655-689` (confirmação antes de fechar); teste `src/test/moduleViewerVoltar.test.tsx` |
| 22 | Manifesto único de rotas | `src/lib/routes.ts` reunindo pai, rótulo e rótulo do Voltar (`:53`); consumido por `BackLink`, `GlobalBreadcrumbs` e pela busca |
| 23 | Componente único de Voltar fora de `PageShell`/`MobilePageLayout` | `src/components/navigation/BackLink.tsx`, usado em `MobileHeader.tsx:66`, `PageShell.tsx` e `src/pages/TrailDetail.tsx:293` |
| 24 | Rolagem restaurada só no Voltar (POP) | `src/hooks/useNavigationHelpers.ts:120,125,168` — `useScrollRestoration` grava e restaura apenas quando `tipoNavegacao === "POP"` |
| 25 | Retomar trilha/módulo ao voltar de deep link | `src/pages/TrailDetail.tsx:5,293` usa `BackLink to="/trails"`; módulo ativo na URL com teste `src/test/trailModuloNaUrl.test.tsx` |
| 26 | Transição direcional, sem blur, sem animação dupla | `src/components/navigation/PageTransition.tsx:75-86` — sem `filter`/blur, `deslocamento` define o sentido e `voltando ? 0.1 : 0.15` a duração; teste `src/test/transicaoDirecional.test.tsx` |
| 27 | ESC e Voltar consistentes no desktop | `src/hooks/useKeyboardShortcuts.ts:111,140` trata `Escape` como fechar/voltar |
| 28 | `navigate()` fora do render | `src/pages/SeasonalEventDetail.tsx:99` navega dentro do `onClick`, não no corpo do componente |

### Encoding do código — verificado (2026-12-15)

`iconv -f UTF-8 -t UTF-8` em todos os `.ts/.tsx/.css/.json` versionados de `src/` e
`supabase/functions/`: **0 arquivos inválidos**; `grep -rlP '\xEF\xBF\xBD'` (caractere de substituição):
**0 ocorrências**. Nenhuma string de UI corrompida por encoding.

### PLANO-200 — Bloco 3 (histórico de navegação e breadcrumbs, etapas 29–50)

Verificado por código em 2026-12-15, contra a main `b821942c`. Cada linha cita `arquivo:linha`.

| Etapa | O que prometia | Evidência |
|---|---|---|
| 29 | Voltar à página original depois do login | `src/components/rbac/ProtectedRoute.tsx:109` manda para ``${redirectTo}?redirect=<caminho atual>``; `src/pages/Auth.tsx:100-101` e `:181,202,241` leem `destinoSeguro(...)` e navegam com `replace` |
| 30 | Abas da Loja e do Admin na URL | `src/pages/Shop.tsx:142` (`useUrlState("aba", "shop", ABAS_LOJA)`) e `src/pages/LearningTrails.tsx:39` (`aba`); `AdminPanel.tsx:84` importa o mesmo hook |
| 31 | Destino preservado no OAuth Google e no reset de senha | `src/pages/Auth.tsx:267-274` guarda `destinoSeguro(..., "")` antes de `signInWithOAuth` porque o OAuth volta para o origin sem `?redirect=`; login por passkey também navega para o destino (`:361`) |
| 32 | Rolagem restaurada em containers internos | `src/hooks/useNavigationHelpers.ts:87,143` gravam o `scrollTop` do container rolável e `:194` restauram |
| 33 | Contexto em vez de "Visualizando X" no celular | `PageShell.tsx:157` mostra `GlobalBreadcrumbs` no desktop; no celular o contexto vem do `MobileHeader` com "Voltar para {destino}" (`MobileHeader.tsx:66` + `BackLink.tsx:55`) e o selo "Visualizando {title}" foi removido (regressão em `src/test/cabecalhoMobile.test.ts:38`) |
| 34 | Foco e anúncio de página a cada rota (a11y) | `src/lib/anuncioDeRota.ts` — região viva `role="status"` persistente, alimentada por `PageShell`, `SEOHead` e `BreadcrumbLabel` |
| 35 | `replace` em trocas de estado da mesma tela | `src/hooks/useUrlState.ts:32` e `:61` — `setSearchParams(proximos, { replace: true })` nas abas e na paginação |
| 36 | Gesto de borda sem concorrer com carrossel nem com o navegador | `src/hooks/useSwipeBack.ts:65` só inicia com `clientX <= edgeWidth` (30 px) e `:86` cancela quando o movimento é vertical (rolagem/carrossel); dono único do gesto em `src/test/swipeVoltarUnicoDono.test.tsx` |
| 37 | Rolagem ao topo em navegação nova, restaurada só no Voltar | `useNavigationHelpers.ts:168-172` zera `window` e o container quando o tipo não é `POP`; `:181,192` restauram no POP |
| 38 | Filtro de categoria da Loja e busca de logs na URL | `Shop.tsx:139` (`categoria`); `src/pages/AuditLogs.tsx:43-48` — `acao`, `usuario`, `q`, `de`, `ate`, e `:115` paginação por `usePaginaUrl` |
| 39 | Módulo/lição ativo na URL e Voltar fecha o visualizador | teste `src/test/trailModuloNaUrl.test.tsx` + `ModuleViewer` fechando por `onClose` (`:846`) e com o Voltar do overlay |
| 40 | Aviso de alterações não salvas na navegação interna | `src/contexts/NavigationGuardContext.tsx` + `src/hooks/useNavigationGuard.ts`, consumidos por `App.tsx`, `QuestBuilder.tsx` e `BackLink.tsx` |
| 41 | Modal/gaveta fecha com o Voltar do celular | `useOverlayHistory` montado em `ui/dialog.tsx:32`, `ui/drawer.tsx:24`, `ui/alert-dialog.tsx`, `ui/sheet.tsx` |
| 42 | Paginação e ordenação na URL | `src/hooks/useUrlState.ts:44,61` (`usePaginaUrl` + `paginar`, com `replace` e validação de página); uso em `AuditLogs.tsx:15,115` |
| 43 | Título da aba único por rota | `src/hooks/useRouteTitle.ts:13,34` escreve `document.title` a partir de `src/lib/pageTitle.ts`; `anuncioDeRota.ts:47` reaproveita o título já escrito |
| 44 | Notificação abre o destino com push/deep link | `public/push-handlers.js:24` (`notificationclick`) e `src/services/pushSubscriptionService.ts:398` (`url` no broadcast); guarda em `src/test/pushServiceWorker.test.ts:26` |
| 45 | Busca global leva ao resultado certo | `src/components/GlobalSearch.tsx:112-120` mapeia tipo→rota (`/trails/:id`, `/manager?quest=`, `/profile?user=`) e `:132-137` usa `rotaDasTrilhas`/`/loja`/`/conquistas` |
| 46 | Acesso negado e 404 com caminho de recuperação | `src/components/rbac/ProtectedRoute.tsx:157` (`title="Acesso negado"` com ação de voltar em `:172`) e `src/pages/NotFound.tsx:21,60` |
| 47 | Link compartilhável de qualquer tela | `src/components/navigation/CopiarLink.tsx`, renderizado em `PageShell.tsx:208`; teste `src/test/copiarLinkTela.test.tsx` |
| 48 | Mapa de rotas numa única fonte | `src/lib/routes.ts`, consumido por `GlobalSearch`, `MobileDrawer`, `ProtectedRoute`, `SEOHead`, `CommandPalette`, `destinosDaBusca`, `PageShell` e `GlobalBreadcrumbs` |
| 49 | Item ativo correto na barra inferior e na sidebar | `src/components/mobile/MobileBottomNav.tsx:109,113,195` (`isActive` com correspondência de rota aninhada e `isMoreActive` para o menu "Mais") |
| 50 | Transição respeita Voltar/Avançar e preferência de movimento | `src/components/navigation/PageTransition.tsx:81-86` (`deslocamento`/`voltando`, sem blur) e `src/components/accessibility/AccessibilityProvider.tsx:84,184` (`prefers-reduced-motion`) |

### PLANO-200 — Bloco 4 (transição e carregamento, etapas 51–70)

Verificado por código em 2026-12-15, contra a main `8cf29018`. Cada linha cita `arquivo:linha`.

| Etapa | O que prometia | Evidência |
|---|---|---|
| 51 | Navegação em transição (tela anterior fica até o chunk chegar) | `src/App.tsx:453` — `createBrowserRouter(..., { future: { v7_startTransition: true, v7_relativeSplatPath: true } })`, com o porquê em `:451-452` |
| 52 | Acabar com a transição dupla (App + PageShell) | `PageTransition` só existe em `src/App.tsx:238` (dentro do `RotasBase`, `:233-240`); `src/components/navigation/PageShell.tsx` não tem transição nem blur (`PageTransition.tsx:75-86` monta `deslocamento`/`voltando` sem `filter`) |
| 53 | Sem `mode="wait"` e transição ≤150 ms | `src/App.tsx:252-254` (comentário: com `mode="wait"` a tela nova só montava depois da antiga sair); durações 0,1 s / 0,15 s em `PageTransition.tsx:81-86` |
| 54 | `prefers-reduced-motion` nas animações do framer-motion | `src/components/accessibility/MotionProvider.tsx:16` — `<MotionConfig reducedMotion={... ? "always" : "user"}>` |
| 55 | Fim do salto de layout do mobile (`useIsMobile` indefinido) | `src/hooks/use-mobile.tsx:12-16` — `telaEstreita()` lê `matchMedia` e `:18` inicializa o estado já com o valor (`useState<boolean>(telaEstreita)`), e `:38` idem no segundo hook |
| 56 | Som/háptico só quando a ação conclui | `src/components/effects/AnimatedTrophyIndicator.tsx:41` (`playSound && rank >= 1 && rank <= 3`), háptico respeitando `hapticsEnabled` (`AccessibilityProvider.tsx:159`) |
| 57 | Pull-to-refresh com sucesso e falha visíveis | `src/components/mobile/PullToRefresh.tsx:71` (`estado !== "idle"`), `:74` `aria-live="polite"`, `:89` "Atualizado agora" × "Falha ao atualizar" e `:90` a ação de tentar de novo |
| 58 | Recuperar de falha de chunk com retry e tela específica | `src/lib/lazyWithRetry.ts:5,11,16` — detecta erro de chunk e recarrega **uma vez por aba**; `src/components/GlobalErrorBoundary.tsx:47,54` separa falha de chunk de bug real |
| 59 | Cadeia única de loaders (auth → RBAC → chunk → hidratação) | `AppShellSkeleton` (`src/components/navigation/AppShellSkeleton.tsx:17-25`, com `role="status"` e formas `aria-hidden`) usado em `ProtectedRoute.tsx:95,101` (auth+RBAC num único `carregando`), no Suspense por rota (`App.tsx:168`) e no Suspense raiz (`App.tsx:418-421`); a cromia global saiu do Suspense (`App.tsx:388-396`) |
| 60 | Barra de topo única, guiada por carregamento real | `grep TopLoadingBar src` só encontra `src/App.tsx:1,404` — uma única montagem; o fallback de rota avisa a barra (`App.tsx:146-155` via `useAvisarSuspensao`), sem timer próprio em `PageShell` |
| 61 | PWA avisa antes de recarregar | `vite.config.ts:59` (`registerType: "prompt"`, com o motivo em `:55`) + `src/components/AtualizacaoDoApp.tsx:2,40-42` (`useRegisterSW`, `needRefresh`) e teste `src/test/atualizacaoDoApp.test.tsx` |
| 62 | Pré-carregar chunks por intenção e em ociosidade | `src/components/MobileDrawer.tsx:210-212` e `src/components/mobile/MobileBottomNav.tsx:202-204` (`onPointerEnter`/`onFocus`/`onTouchStart`); ociosidade em `App.tsx:447` + `src/lib/routeChunks.ts:139-149`; não gasta dados em rede econômica (`:106-121`) |
| 63 | Skeleton em vez de spinner de tela cheia | `src/App.tsx:155` e `:421` (`<AppShellSkeleton />` no fallback de rota e na raiz); `PageLoader` de tela cheia não é mais usado no fluxo de rota |
| 64 | Botão com spinner, `aria-busy` e largura estável | `src/components/ui/button.tsx:52-53,88,93` (`loading`, `loadingText`, `useLarguraEstavel` mede o rótulo final) + `aria-busy` em `AuthFormContent.tsx:107`, `PowerUpsPanel.tsx:76`, `OrganizationSettings.tsx:146` |
| 65 | Saldo e estoque refletidos no resgate, com rollback | `src/hooks/useShop.ts:81-82,120-121,165-196` invalidam `shopKeys.all`, `shopKeys.rewards()` e `profiles`; compra idempotente com `already_processed` (`src/services/shopService.ts:220-245`) sobre a RPC `purchase_shop_reward` |
| 66 | Lista anterior visível durante filtro/paginação | `src/hooks/useAudit.ts:29,57,85` e `src/hooks/useShop.ts:1` — `placeholderData: keepPreviousData` |
| 67 | Toasts unificados acima da barra inferior | `src/components/ui/sonner.tsx:11,15` — `Toaster` único com `position="top-center"`; a fachada Radix `hooks/use-toast` não existe mais (regressão em `src/test/avisoUnico.test.tsx:62-64`) |
| 68 | Scroll restaurado só depois do conteúdo existir, num único hook | `src/hooks/useNavigationHelpers.ts:92` (`ESPERA_CONTEUDO_MS = 1000`), `:100` (`podeRolar`) e `:187-199` — re-tenta por `requestAnimationFrame` até dar para rolar |
| 69 | Progresso determinado em operações longas | `src/components/campaigns/CampaignImportDialog.tsx:52` (`{ etapa, feitas, total }`), `:84-95,141-152` contagem por etapa, `:87-88` cancelamento e `:253` a `Progress` com valor |
| 70 | Fallback atrasado (150 ms) com mínimo de 400 ms | `src/App.tsx:146-155` (`FallbackDaRota` + `IndicadorAtrasado`): nada aparece nos primeiros 150 ms e o esqueleto fica no mínimo 400 ms |

**Lacuna encontrada e fechada depois desta tabela.** A etapa 59 pedia que o esqueleto carregasse `id="main-content"` (alvo dos Skip Links) — `AppShellSkeleton.tsx` não tinha; sem isso o "Ir para conteúdo principal" fica sem destino durante a carga. Corrigido em PR própria (`id="main-content"` + `tabIndex={-1}` no esqueleto), com teste em `src/test/skipLinksCincoRotas.test.tsx`.

### PLANO-200 — Bloco 5 (botões, textos e estados, etapas 71–90)

Verificado por código em 2026-12-15, contra a main `8cf29018`. Cada linha cita `arquivo:linha`.

| Etapa | O que prometia | Evidência |
|---|---|---|
| 71 | Desfazer na exclusão de template de meta | `src/components/admin/GoalsManager.tsx:208-225` — `handleDelete` tira o card do cache na hora, guarda a pendência e só executa no fim do prazo: `showUndoToast({ duration: 6000, onUndo })`; o rascunho anterior é restaurado no desfazer (`qc.setQueryData` com `anterior`) |
| 72 | Fim da animação dupla (App + PageShell) | `src/components/navigation/PageShell.tsx:224` — comentário explícito "O App já envolve cada rota em PageTransition; embrulhar aqui de novo" e nenhum `motion.` na árvore do shell |
| 73 | Botão de fechar único, 24px+, com nome acessível | `src/components/ui/close-button.tsx:20-38` — `aria-label={label}` (padrão "Fechar"), `size-8` no desktop e `before:-inset-1.5` (44px no toque), ícone `aria-hidden`; usado por `ui/dialog.tsx:77` e `ui/sheet.tsx:85` |
| 74 | Som/háptico automático restrito | `src/components/ui/button.tsx:101-108` — háptico e som só com `haptic`/`sound` explícitos na prop; sem isso o clique não emite nada (antes tocava "erro" no Excluir) |
| 75 | Números e datas sempre em pt-BR por helpers únicos | `src/lib/format.ts:13` (`formatNumber`), `:22` (`formatCoins`), `:28` (`formatCompacto`), `:54` (`formatDate`), `:72` (`formatRelative`) |
| 76 | Dialog com altura máxima e rolagem interna | `src/components/ui/dialog.tsx:70` (`max-h-[calc(100dvh-2rem)]` + `flex-col overflow-hidden`) e `:81` (`min-h-0 flex-1 overflow-y-auto overscroll-contain`) |
| 77 | Um único sistema de toast | `src/components/ui/sonner.tsx` + `src/test/avisoUnico.test.tsx:52` (Providers não importa mais `ui/toaster`) e `:62-64` (a fachada `hooks/use-toast` não existe) |
| 78 | Sem título duplicado dentro do PageShell | `grep '<h1'` em `AdminPanel.tsx`, `ManagerDashboard.tsx` e `Attendance.tsx` retorna **0**; guarda em `src/test/tituloUnico.test.tsx` |
| 79 | Fonte única de nomes de tela | `src/lib/routes.ts` alimenta menu, breadcrumb, busca e título; guarda em `src/test/fonteUnicaRotulos.test.ts:56`, com "Registro de Ponto" e "Loja de Recompensas" na lista de rótulos proibidos — `grep` desses dois no `src/` retorna **0** |
| 80 | Um só `main` e foco movido na troca de rota | `src/components/navigation/PageShell.tsx:216` (`<main id="main-content" tabIndex={-1}>`); `PageTransition.tsx:29-40` move o foco para ele (pulando dialog e quem está digitando) e anuncia a rota; guarda em `src/test/mainUnicoPorTela.test.tsx` |
| 81 | Nome acessível em todo botão só de ícone | `close-button.tsx:22`, `navigation/BackLink.tsx:100`, `BotaoAtualizar.tsx:56` ("Atualizar dados desta tela"), `CopiarLink.tsx:48` ("Copiar link desta tela"); lint `scripts/ci/check-botoes-icone.mjs` |
| 82 | Botão Voltar padronizado | `src/components/navigation/BackLink.tsx:13-19,55` — usa `destinoRegistrado`/pai do manifesto de rotas, rótulo "Voltar para X" e variante `compacto`; renderizado pelo shell em `PageShell.tsx:154` (mobile) e `:164` (desktop) |
| 83 | `EmptyState` em todas as listas vazias, aceitando link | `src/components/ui/empty-state.tsx:8-22,64` — ação aceita `to` (vira `Link`) além de `onClick`, com variantes `no-data`/`no-results`/`error`; 73 arquivos do `src/` já o importam |
| 84 | Botão e página com estado de carregamento padrão | `src/components/ui/button.tsx:52-53,88,93` (`loading`, `loadingText`, largura reservada) e `AppShellSkeleton` como estado de página; guarda em `src/test/botaoCarregando.test.tsx` |
| 85 | Vocabulário único de moeda e gamificação | `grep -rn 'Tokens\|Tesouro Acumulado\|| Gamify\|Gamify your work' src` retorna só o próprio teste (`src/test/vocabularioUnico.test.ts:18`), que é a guarda; glossário em `docs/agentes/regras-dominio.md` |
| 86 | Guia de copy aplicado por lint | `scripts/ci/check-copy.mjs` existe e roda na CI local; `grep -rn 'Abortar\|SINCRONIZANDO' src` retorna **0** |
| 87 | Fim do texto em px fixo | `grep -rn 'text-\[[0-9]*px\]' src/**/*.tsx` retorna **0**; escala em `src/styles/accessibility.css` (respeita o ajuste de fonte do sistema) |
| 88 | Sem selo de notificação fixo | `grep -rn 'badge: [0-9]' src` retorna **0** — os contadores literais de `MobileDrawer.tsx:45,48` e `AppSidebar.tsx:125` foram removidos |
| 89 | 404 e offline com a mesma estrutura e saída | `src/pages/NotFound.tsx:48,64-66` (foco no `<main id="main-content">` ao abrir, `BackLink` e rotas sugeridas) e `src/components/OfflineIndicator.tsx:56-57` (`role="alert"` + `aria-live="assertive"`) |
| 90 | Botão primário só pela variante | 12 variantes semânticas + `tone` em `src/components/ui/button.tsx:15-31`; **resíduo:** `src/pages/Goals.tsx:137` ainda refazia o primário com `bg-white text-black` (corrigido na PR #888) |

**Resíduos declarados, não silenciados** (medidos agora, fora do escopo de uma correção segura):

1. **Altura de controle.** `Input` e `Select` são `h-10` (40px) — `src/components/ui/input.tsx:11`, `ui/select.tsx:20` — e o `Button` é `h-11 min-h-[44px]` (`button.tsx:30-31`), então em barra de filtros há degrau de 4px. Unificar exige token `--control-h` e revisão de ~200 telas densas; não foi feito para não mexer em layout sem revisão visual.
2. **Variantes de marketing.** As 12 variantes continuam: `hero`/`glow`/`premium`/`glass`/`subtle` somam 57 usos explícitos. Enxugar para 5 + `tone` reescreveria essas 57 chamadas sem ganho funcional.
3. **Slot `actions` no `PageShell`.** Hoje cada página põe a ação primária no próprio corpo; o shell não tem slot `actions`. É acréscimo de API, não defeito.
### PLANO-200 — Bloco 6 (hierarquia visual e contraste, etapas 91–110)

Verificado por código em 2026-12-15, contra a main `c2a1c194`, e corrigido o que estava pendente na PR #889. Cada linha cita `arquivo:linha`.

| Etapa | O que prometia | Evidência |
|---|---|---|
| 91 | Cor crua do Tailwind vira token semântico | **Parcialmente cumprida:** o que importa em texto está tokenizado, mas restam **569** ocorrências de `bg/text/border/ring-(cores)-NNN` em `.tsx` (medido agora) e **não existe lint** que barre cor crua nova (`grep no-restricted` no eslint = 0). Não há como fechar sem decidir cor por cor; ver resíduo 1 |
| 92 | Contorno de campo com 3:1 | `src/index.css:138` (`--input: 225 18% 48%`) e `:214` (`228 22% 48%`, tema escuro); guarda em `src/test/contrasteContornoCampo.test.ts` |
| 93 | Microcopy SNAKE_CASE/inglês vira PT-BR | 13 componentes traduzidos na PR #889 (`Acquire Module` → `Resgatar`, `NO_OBJECTIVES_IN_SECTOR` → `Nenhuma missão diária ativa`, `PROJECTED_SPOILS_V4` → `Prêmios previstos`); aceite `grep -rnoE ">[^<>{]*[A-Z]{3,}_[A-Z]{3,}[^<>}]*<" src/components src/pages` = **0** |
| 94 | Primário com 4,5:1 nos dois temas | `src/test/contrasteTokens.test.ts` cobre `primary-foreground`/`primary`, `.dark` e `primary-vivid` |
| 95 | Rótulo de navegação em 12px com estado atual | `tailwind.config.ts:263` (`text-caption` = 0,75rem/12px) e `MobileBottomNav.tsx:285` (`aria-current={active ? "page" : undefined}`) |
| 96 | Foco visível em alto contraste forçado | `src/index.css:358` (`outline: 2px solid Highlight`) dentro do bloco `forced-colors` iniciado em `:354` |
| 97 | Ação rápida primária única por perfil | `src/components/StatsGrid.tsx:458` (`data-acao-primaria`), uma por perfil; guarda em `src/test/acoesRapidas.test.tsx:42` |
| 98 | Título da tela não aparece 3 vezes no celular | `PageShell.tsx:183` — no celular o `h1` é `sr-only`; o chip "Visualizando {title}" foi removido e o header não é `sticky` no celular (estilo só quando `!isMobile`, `:133`); guarda em `src/test/cabecalhoMobile.test.ts:39` |
| 99 | Barra de progresso acessível e única | `src/components/ui/progress.tsx:15` (`aria-label` obrigatório por tipo), `:47` (`aria-valuetext`), `value` no Root; `DailyQuests.tsx:201` passou a usar `<Progress>` no lugar do `<div>` manual |
| 100 | Notificação diz "não lida" e mostra a ação no foco | `NotificationCenter.tsx:157` (`group-focus-within:opacity-100`) e rótulo "Não lida" |
| 101 | Texto de aviso com token próprio | `src/index.css:128` (`--warning-text: 38 92% 28%`) e `:205` (`45 100% 62%`, escuro), expostos em `tailwind.config.ts:44` como `text-warning-strong`; **142 usos de `text-warning` cru foram trocados em 92 arquivos** — restam 4, todos em `src/test/telemetry.test.tsx` (função local do próprio teste, não UI) |
| 102 | Selo de status com variante por significado | `src/components/ui/badge.tsx:17-21` — `success`/`warning`/`danger`/`info`/`neutral`; a variante `warning` usa `text-warning-strong` (`:18`), não `text-warning` |
| 103 | Sem opacidade sobre texto secundário | `grep -rn "text-muted-foreground/" src --include=*.tsx` = **0**; não foi preciso criar `--text-subtle` |
| 104 | Botão desabilitado explica o motivo | `src/components/ui/button.tsx:55` (`disabledReason`), `:88` (assinatura), `:114` (liga `aria-describedby` ao motivo) |
| 105 | Alto contraste sem filtro que estoure cor | `src/styles/accessibility.css` — `grep "filter:"` = **0**; guarda em `src/test/altoContrastePorTokens.test.ts` |
| 106 | Cabeçalho sticky que encolhe ao rolar | `PageShell.tsx:131-133` (`data-fixo`/`data-compacto` e `position: sticky` só no desktop), `:144` (`py-8` → `py-2` no compacto), ícone, breadcrumb e subtítulo somem no compacto, `h1` vira `text-xl truncate`; observador em `:84-93` |
| 107 | Paleta de gráficos por token | `src/index.css:172-181` (claro) e `:220-229` (escuro) definem `--chart-1..8`, `--chart-grid`, `--chart-axis`; `grep 'stroke="#\|fill="#' src/components src/pages` só acha o logo do Google (`auth/GoogleOAuthButton.tsx:32-35`, cor de marca) e o ponteiro do `luckywheel/LuckyWheel.tsx:99` |
| 108 | Tema claro sem cor fixa de tema escuro | `grep "text-white\|text-zinc-[56]00"` nos 10 arquivos do escopo = **0**; `DailyQuests` trocou `bg-black/40`/`bg-black/20` por `bg-muted`/`bg-muted/60`, `RewardCard` trocou `bg-warning/10` por `bg-warning` na barra |
| 109 | Nada de fonte abaixo de 12px | `node scripts/ci/check-font-scale.mjs` — "Piso de fonte ok"; rodado na CI (`ci.yml:122`) |
| 110 | Escala tipográfica sem tudo-maiúsculo/itálico/black | `RewardCard.tsx:150-156` — título `text-lg font-semibold` e descrição `text-sm` sem caixa-alta; caixa-alta só no eyebrow curto de categoria (`:148`) e em rótulo de 1 palavra (`:168`) |

**Resíduos declarados, não silenciados** (medidos agora):

1. **Cor crua do Tailwind (etapa 91).** 569 ocorrências de `bg/text/border/ring-(cor)-NNN` continuam. Boa parte é legítima (gradiente decorativo, estado de gráfico, marca), mas sem lint que barre cor nova (`eslint` não tem `no-restricted-syntax` para cor) a regra volta sozinha. Fechar exige lint + varredura visual, não um sed.
2. **`--text-subtle` não foi criado (etapa 103).** A opacidade sobre `muted-foreground` já era 0, então o token seria API sem uso.
3. **`text-warning` em `src/test/telemetry.test.tsx:309-322`.** É a função `getColorClass` do próprio teste, que continua esperando `text-warning`; nenhum componente de produção usa o token cru.

### PLANO-200 — Bloco 7 (segurança de ações destrutivas e feedback, etapas 111–126)

Verificado por código em 2026-12-16, contra a main `ccf03960`. As etapas 111–115 e 117–126 já estavam implementadas com teste de guarda; a etapa 116 estava pela metade (tempo de 8 s aplicado, mas sem os três pontos reversíveis que ela nomeia) e foi fechada na PR #890. Cada linha cita `arquivo:linha`.

| Etapa | O que prometia | Evidência |
|---|---|---|
| 111 | Revogar chave de API pede confirmação | `src/pages/ApiKeysAdmin.tsx:235` (`ConfirmDialog` `danger` com nome da chave e o caminho reversível "use o interruptor Ativa") e `:250` (`warning` para Rotacionar, que também invalida o segredo); guarda `src/test/chaveApiPedeConfirmacao.test.tsx` |
| 112 | Diálogo de resgate só fecha quando o servidor confirma | `src/pages/Shop.tsx:438` (`if (!aberto && travadoPeloEnvio) return;`), `:440` (`aria-busy`), `:149`/`:178` — o bloqueio expira em `TEMPO_MAXIMO_DE_ESPERA_MS` para não prender o modal numa request pendurada; guarda `src/test/lojaResgateBloqueios158.test.tsx` |
| 113 | Aprovar, entregar e estornar com resumo e motivo obrigatório | `src/components/shop-admin/PurchaseGovernanceDialog.tsx:110` (estorno sem motivo de 10+ caracteres não passa), `:223-240` (campo com `aria-describedby` no erro); guarda `src/test/governancaResgateConfirmacao.test.tsx` (2 testes) |
| 114 | "Limpar todas" com contagem e desfazer | `src/components/NotificationCenter.tsx:406` (diálogo com a contagem real) e `:266` (`showUndoToast` para item individual, com commit adiado em `useExclusaoAdiadaDeNotificacoes`); guarda `src/test/notificacoesDesfazer.test.tsx` |
| 115 | Sucesso de resgate diz o que mudou e o próximo passo | `src/pages/Shop.tsx:208` (recibo com nome, saldo novo e `aprovacao`), `:463` ("Aguardando aprovacao"/"Confirmado"), `src/hooks/useShop.ts:99` (aviso com o nome do item); guarda `src/test/lojaDialogoResgateClaro.test.tsx` |
| 116 | UndoToast com tempo, acessibilidade e adoção nos reversíveis | **Fechada na PR #890.** `src/components/UndoToast.tsx:6` (`TEMPO_DESFAZER_MS = 8000`), `:44` erro usa a explicação do servidor. Adoção que faltava: `QuestsList.tsx:52` e `:65` (arquivar/ativar quest, com o nome no aviso e desfazer que inverte o status), `ActivityComments.tsx:67` (comentário apagado volta com o mesmo texto do autor), `CampaignTeamsPanel.tsx:366` (membro removido volta para a mesma equipe por `setMembers`); guarda `src/test/desfazerItensReversiveis116.test.tsx` (3 testes) |
| 117 | Check-in/check-out com horário e próximo passo | `src/hooks/useAttendance.ts:99` ("Check-in às HH:MM", XP e streak), `:105` (atraso não pune e confirma que o ponto está gravado); guarda `src/test/pontoDizHorarioERede.test.tsx` |
| 118 | Kudos com prévia do destinatário e XP real | `src/components/PeerRecognition.tsx:191` (botão nomeia o colega e a visibilidade) e o aviso usa o XP devolvido pela API; guarda `src/test/kudosDestinatarioEEnvio.test.tsx` |
| 119 | Mercado de predição confirma ação de alto impacto | `src/components/prediction/PredictionAdminRow.tsx:143` (`ConfirmDialog` com nome, apostas e pote antes de travar); guarda `src/test/mercadoConfirmaAcao.test.tsx` |
| 120 | Exclusão de linha com confirmar ou desfazer nos 9 gerenciadores | `PositionsManager.tsx:477`, `DevelopmentPlanManager.tsx:177`, `ENPSDashboard.tsx:225`, `Postmortems.tsx:898`, `ClimateSurveyQuestions.tsx:203`, `UserRolesTab.tsx:146`, `PlanDetailView.tsx:240`, `RateLimitRulesPanel.tsx:275` (todos `ConfirmDialog`) e `GoalsManager.tsx:213` (Desfazer otimista com a exclusão aplicada ao sair da aba); guarda `src/test/acaoDestrutivaConfirma.test.tsx` |
| 121 | Aviso ao sair de formulário preenchido | `src/hooks/useUnsavedChanges.ts:52` (`useDirtyDialog`) e o listener nativo duplicado saiu (`:15` só `useBeforeUnload`); aplicado em `AnnouncementPublisher.tsx:86` e `SurveyCreator.tsx:92`, com `closeNow()` para o fechamento programático após salvar |
| 122 | Fim do `window.confirm` | `grep -rn "window.confirm(" src/` = **1** ocorrência, e ela é a própria guarda (`src/test/confirmacaoNomeadaAcoes.test.tsx:15`) |
| 123 | Erro de formulário inline com foco e retentativa | `src/components/auction/AuctionAdminForm.tsx:84` (foco no campo que falhou), `:120` (ação "Tentar de novo" no aviso), `:262` (botão inline no formulário); guarda `src/test/erroFormularioRetentativa.test.tsx` |
| 124 | Duelo com um único caminho de segurança e desfazer que respeita o estado | `src/services/duelsService.ts:34` (`JANELA_DESFAZER_DUELO_MS`) e a recusa explica quando o duelo já mudou; guarda `src/test/dueloDesfazer.test.ts` |
| 125 | Um único sistema de avisos | `src/hooks/use-toast.ts` e `src/components/ui/use-toast.ts` **não existem**; guarda `src/test/avisoUnico.test.tsx:63-64`; 161 arquivos usam `sonner` |
| 126 | Aviso de offline diz o que foi e o que não foi salvo | `src/components/OfflineIndicator.tsx:78` ("Nada pendente — enviado sozinho: conclua estas ações quando reconectar"); guarda `src/test/avisoOfflineA2.test.tsx` |

Resíduos declarados (nenhum bloqueia o bloco):

1. **`CampaignTeamsPanel` sem teste próprio do desfazer.** Os outros dois pontos reversíveis da etapa 116 têm teste; o painel de equipes depende de `useCampaignTeams` com seis mutations e ficou coberto só por leitura de código e typecheck. Se a rota de desfazer quebrar, ninguém avisa antes do usuário.
2. **Desfazer de comentário recria a linha, não restaura o id.** `activity_comments` não tem soft-delete: o desfazer recoloca o mesmo texto e autor, mas com id novo — quem já tinha o id antigo em cache (ex.: link de notificação) perde a referência.
3. **`window.confirm` continua permitido por lint.** Não há regra que barre `window.confirm` novo; a proteção hoje é o teste de guarda, que só olha `src/`.

### PLANO-200 — Bloco 8 (acessibilidade e inclusão na navegação, etapas 127–148)

Sete das dezesseis etapas já estavam fechadas no `main` e só precisavam de verificação
linha a linha; nenhuma exigiu código novo nesta rodada.

| Etapa | Estado | Evidência no `main` |
| --- | --- | --- |
| 127 Skip links com alvo real | fechada | `src/App.tsx:175` `AtalhosDePulo` escolhe `#mobile-nav`/`#main-nav` por `useIsMobile`; `PageShell.tsx:216` é o único `<main id="main-content" tabIndex={-1}>`; `MobileBottomNav.tsx:247` tem `id="mobile-nav"`; `SkipLinks.tsx:24` retenta o foco 120 ms se a rota ainda não pintou. Teste `src/test/skipLinksAlvos.test.tsx:11`. |
| 128 Rótulo, autocomplete e erro ligados ao campo | fechada | `AuthFormContent.tsx:255` `useId()` no `InputField`, `:260` `htmlFor`, `autoComplete` por campo; `:77` foca o primeiro `[aria-invalid="true"]`; o erro de `displayName` que nunca aparecia agora chega ao campo. `TwoFactorVerify.tsx:61` `aria-label="Código de 6 dígitos"`. |
| 129 Sheet "Mais" como diálogo acessível | fechada | `MobileBottomNav.tsx:138-142` `role="dialog"` + `aria-modal` + `aria-labelledby` + `Escape`; `:184` botão Fechar; `:66` devolve foco ao botão "Mais opções". Testes `menuMaisAcessivel`, `mobileBottomNavGavetaVoltar`, `mobileBottomNavHistorico`. |
| 130 Um único dono do Ctrl/Cmd+K | fechada | só `CommandPalette.tsx:96` escuta o atalho; `GlobalSearch.tsx:36` mapeia as rotas legadas (`/shop`→`/loja`, `/achievements`→`/conquistas`); `data-search-trigger`/`data-notifications-trigger` agora existem (`GlobalSearch.tsx:295-308`, `NotificationCenter.tsx:307-320`). Teste `buscaGlobalDestino.test.tsx:65`. |
| 131 Tour sem sequestrar teclado | fechada | `TourSpotlight.tsx:255` `role="dialog"` com `aria-labelledby`. |
| 132 Movimento reduzido no framer-motion | fechada | `MotionProvider.tsx:16` `MotionConfig reducedMotion={settings.reducedMotion ? "always" : "user"}` — vale para os 243 arquivos, não um a um. Teste `movimentoReduzido.test.tsx`. |
| 133 Sidebar como disclosure | fechada | `SidebarNavGroup.tsx:132-134` `aria-expanded`/`aria-controls`/`aria-disabled`; `:115` tooltip aparece também com `group-focus-within`. |
| 134 Um `<main>` por tela | fechada | `PageShell.tsx:216` é o único nas ~60 rotas; teste `src/test/mainUnicoPorTela.test.tsx:31`. |
| 135 `document.title` automático | fechada | `src/lib/pageTitle.ts:8` `PageTitleContext` + `useRouteTitle` no `App.tsx:363`. |
| 136 Estados de rede como região viva | fechada | `PageTransition.tsx:103` `#route-announcer role="status"`; `OfflineIndicator.tsx:57` `aria-live="assertive"`; `ScreenFeedback.tsx:79`; `AppShellSkeleton.tsx:27`. |
| 137 `Progress` com valor no `role=progressbar` | fechada | `ui/progress.tsx:43` passa `value` ao `Root` e `aria-valuetext` com o texto da tela. Teste `progressoAcessivel.test.tsx:6`. |
| 138 Swipe de voltar com `touchcancel` | fechada | `useSwipeBack.ts:148`, `useSwipeNavigation.ts:151`. |
| 139 Atalhos G+letra (WCAG 2.1.4) | fechada | `useKeyboardShortcuts.ts:131` descarta Ctrl/Meta/Alt antes de armar o modo "G". |
| 140 Botões só de ícone | fechada | `ui/close-button.tsx:24` nome PT-BR + 32 px (44 px no toque), usado por `dialog.tsx:77`, `sheet.tsx:85` e `MobileDrawer.tsx:131`; `GlobalSearch.tsx:331-333` com `aria-label`/`aria-expanded`/`aria-controls`. |
| 141 Cabeçalho sticky não cobre o foco | fechada | `index.css:77-90` `scroll-margin-top`/`scroll-padding-top` (5 rem, 4.5 rem no celular); `PageShell.tsx:133` só é sticky em `!isMobile && compacto`. |
| 142 Diálogo de resgate claro | fechada | herdada das etapas 113/115: `Shop.tsx:208` recibo com status, `:438` guarda de fechamento, `:440` `aria-busy`; `PurchaseGovernanceDialog.tsx:110` motivo obrigatório. |
| 143 Anunciar rota e mover foco ao h1 | fechada | `src/lib/anuncioDeRota.ts` + `PageTransition.tsx:103`; teste `anuncioDeRotaEFoco.test.tsx:52`. |
| 144 Painel de acessibilidade alcançável | fechada | `Profile.tsx:305-306` seção `#acessibilidade` com `AccessibilitySettings`; teste `painelAcessibilidadeAlcancavel.test.tsx:38`. |
| 145 Textos 10–11 px fixos | fechada | zero ocorrências de `text-[10px]`/`text-[11px]` em `src/`; a escala é toda em rem. |
| 146 Itens de menu são links | fechada | `SidebarNavGroup.tsx:71-74` + `LinkDeMenu.tsx` (Ctrl/clique do meio abrem em nova aba). |
| 147 Sino do celular abre notificações reais | fechada | `MobileHeader.tsx:100-116` usa `NotificationCenter` com `ContagemDeNaoLidas`/`BolinhaDeNaoLidas` — não navega mais para `/profile`. |
| 148 Paridade dos menus | fechada | `src/lib/routes.ts:299` `rotasDaBarraInferior()` e `itensDoMenuMaisPara()` em `components/sidebar/menus.tsx`. |

Resíduos declarados do Bloco 8:

1. `#search-input` existe em `GlobalSearch.tsx:326`, mas nenhum skip link aponta para ele — só o link de conteúdo e o de navegação são renderizados (`App.tsx:180-186`). É intencional (a busca não existe em todas as telas), não um link morto.
2. `DashboardHeader.tsx:224-225` mantém `CommandTrigger` e `GlobalSearch` lado a lado: são dois destinos diferentes (paleta global × busca de trilhas), cada um abrindo um único diálogo. A colisão de dois diálogos no mesmo Ctrl+K foi eliminada.
3. Etapas 140 e 141 têm aceite visual (área de toque medida, altura de headers em zoom 400%) que nenhum teste do repo cobre; a verificação foi por código, não por medição em navegador.

### PLANO-200 — Bloco 9 (fluxos longos, atômicos e retomáveis, etapas 149–164)

| Etapa | Estado | Evidência no `main` |
| --- | --- | --- |
| 149 Auto-save local do QuestBuilder e aviso ao sair com dados | fechada | `src/pages/QuestBuilder.tsx:134` `useDraftAutosave` com chave por pessoa e por quest (`:128`), `:121` `retrato` para o `isDirty`, `:93` `hydratedIdRef` evita regravar antes de hidratar, `:47` `validarEtapa`, `:474` botão "Descartar". |
| 150 Rascunho persistente e validação em tempo real no editor de módulos | fechada | `TrailModuleEditor.tsx:47` importa `useDraftAutosave`; `:109` `rascunho`/`limpar`/`descartar`, `:196` limpa ao salvar. |
| 151 "Salvar e criar outro" e "Duplicar" | fechada | `TrailModuleEditor.tsx:431` "Salvar e criar outro" e `:346` "Duplicar {módulo}"; `RewardsManager.tsx:192` + `RewardFormDialog.tsx:118` duplicam recompensa; `QuestBuilder.tsx:305` `handleSave("draft", { manterAberto: true })`. |
| 152 Seleção em lote com limite por lote | fechada | `admin/UsersManager.tsx:41` `selectedUsers`, `:116` `idsSelecionadosNaPagina`, `:123` `handleSelectAll` (página inteira), `:275` bloqueio acima do limite por lote. |
| 153 / 154 Importação em lote com reenvio só das falhas | fechada | `WagerBulkImportDialog.tsx:302` "Reenviar N que falharam"; teste `src/test/wagerReenvioFalhas154.test.tsx`. |
| 155 Filtro/aba admin vindo da URL | fechada | `manager/QuestsList.tsx:24-25` `useSearchParams` + `?quest=` (destaca a quest vinda da busca), mesma técnica em `ModuleViewer`. |
| 156 Guarda de navegação em formulários sujos (links, menu, voltar) | fechada | `contexts/NavigationGuardContext.tsx:17` `registrarInterceptador`, `:54` registro, `:87` confirmação única; consumido por `Mentoria.tsx`, `LuckyWheelAdmin.tsx`, `WagerQuestionAdminPage.tsx`, `QuestBuilder.tsx`, `SurveyCreator.tsx`, `AnnouncementPublisher.tsx`, `WebhookSubscriptionNew.tsx` e, na saída, `MobileDrawer.tsx:98`, `BackLink.tsx:37`, `AtualizacaoDoApp.tsx:32`. |
| 157 QuestBuilder em 3 etapas com progresso | fechada | `QuestBuilder.tsx:33` etapas com validação própria, `:47` `validarEtapa`, `:7` `Progress`. |
| 158 Resgate bloqueado sem saldo/sem conexão, idempotente, com próximo passo | fechada | `Shop.tsx:174-177` `podeConfirmar` considera `semEstoque`/`saldoInsuficiente`/`isOffline`; `:550` e `:593` aviso com `aria-describedby`; `:38` chave de idempotência por recompensa e saldo; `:208` recibo pós-resgate. Testes `lojaResgateBloqueios158`, `lojaResgateIdempotente`, `resgateDizSaldoEProximoPasso`. |
| 159 Ativação de 2FA em 3 passos | fechada | `auth/TwoFactorSetup.tsx:60` `passo`, `:140` códigos de backup, `:126` `requireReauth`. |
| 160 Reautenticação antes de ação sensível | fechada | `components/security/ReauthProvider.tsx:33` `useReauth`, montado em `Providers.tsx:125-137`; consumido por `TwoFactorSetup.tsx:126`. |
| 161 / 177 Tour persistido e retomado do passo | fechada | `lib/progressoDoTour.ts:18` persistência; `services/onboardingService.ts:127` lê `onboarding_progress` e `:144` RPC `init_onboarding_progress`; teste `tourRetomaDoPasso`. |
| 162 Rodapé fixo em formulário longo | fechada | `ui/responsive-dialog.tsx:125` folha inferior com título e rodapé fixos, só o corpo rola; teste `rodapeFixoFormulario162.test.tsx`. |
| 163 Check-in offline com motivo visível | fechada | `pages/Attendance.tsx:75` `useOnlineStatus`, `:98` aviso, `:116-122` botão desabilitado com rótulo "Sem conexão (Check-in)" e `aria-describedby`. |
| 164 Quest e passos gravados sem deixar quest órfã nem duplicar no retry | fechada | `hooks/useQuests.ts:87-124` `questCriadaRef` reusa a quest criada e, se os passos falharem, compensa com `deleteSteps`; `QuestBuilder.tsx:339-355` guarda `criadaId` e promove a página para `?edit=<id>` no catch. |

### PLANO-200 — Bloco 10 (busca, notificações e entrega, etapas 165–179)

| Etapa | Estado | Evidência no `main` |
| --- | --- | --- |
| 165 Atalhos de página da busca sem 404 | fechada | `GlobalSearch.tsx:36` `ROTAS_LEGADAS` (`/shop`→`/loja`, `/achievements`→`/conquistas`); aplicado em `GlobalSearch.tsx:154` ao montar os atalhos recentes. |
| 166 Push abre a tela certa | fechada | `lib/notificationUrl.ts` `resolveNotificationUrl`, usado em `NotificationCenter.tsx:88` e `:276`. |
| 167 Saldo e estoque sincronizados entre abas e ao voltar o foco | fechada | `lib/syncEntreAbas.ts:32` `publicarMudanca`; `useShopRewards` (`hooks/useShop.ts:26`) com `staleTime: 30_000` + `refetchOnWindowFocus`. |
| 168 Histórico de busca por usuário, com os termos | fechada | `components/search/searchUtils.ts:123` `saveSearchTerm`; `GlobalSearch.tsx:89` `getRecentSearches(userId)` e `:91` `saveSearchScope(..., userId)`. |
| 169 SWs de push órfãos eliminados | fechada | `public/` só tem `push-handlers.js` (nenhum `sw.js`/`sw-push.js`). |
| 170 Toast em tempo real com ação "Ver" | fechada | `hooks/useNotifications.ts:21` `rotuloAgrupado`; ação "Ver" faz `markAsRead` + `navigate`. |
| 171 Reconexão do realtime ao voltar do segundo plano | fechada | `hooks/useNotifications.ts:202-210` reassina o canal em `visibilitychange` quando ele caiu. |
| 172 Busca no mobile fora do drawer, sem consultar antes de abrir | fechada nesta rodada | `MobileHeader.tsx` ganhou a lupa `size-11` (44 px) ao lado do sino, abrindo o mesmo `CommandDialog` com `data-search-trigger`; `GlobalSearch.tsx:66-79` passou a carregar trilhas, quests, perfis, departamentos e loja só com `enabled: open` (`useTrails.ts:21`, `useDepartments.ts:14`, `useShop.ts:26` ganharam `opcoes.enabled`). Estados "Carregando…"/erro com "Tentar de novo" já vinham de `GlobalSearch.tsx:230-250`. Teste `src/test/buscaNoHeaderMobile172.test.tsx`. |
| 173 Escopo da busca por telas, ações e prefixos, filtrado por papel | fechada | `components/search/destinosDaBusca.ts:112` telas do manifesto, `:126-133` prefixos `>` ações, `@` pessoas, `#` trilhas, `$` loja; `destinosVisiveis`/`acoesVisiveis` recebem os papéis em `GlobalSearch.tsx:74-76`. |
| 174 Deep link com item destacado | fechada | `lib/notificationUrl.ts:108` `?highlight=<tipo>:<id>`; teste `deepLinkHash.test.ts`. |
| 175 Notificações agrupadas com filtro | fechada | `components/notifications/agruparNotificacoes.ts:69` + `ListaDeNotificacoes.tsx:8`. |
| 176 Recompensa, desafio e kudos como rota/parâmetro compartilhável | fechada | `Shop.tsx:83-99` `?reward=<id>` (legado `?item`) abre o detalhe e `:99`/`:130` removem o param ao fechar; `/minhas-missoes` cobre desafio em `lib/routes.ts:116`. |
| 178 Atualização do PWA sem recarregar no meio da tarefa | fechada | `components/AtualizacaoDoApp.tsx:18` + `:32` consulta a guarda de navegação antes de recarregar. |
| 179 Resultado de quest/usuário abre o item certo e respeita o papel | fechada | `GlobalSearch.tsx` navega para `?quest=` só com `podeGerirQuests` (`manager`/`admin`) e para `?user=<id>`; teste `buscaGlobalDestino.test.tsx`. |

### PLANO-200 — Bloco 11 (Voltar, telemetria e métricas, etapas 180–200)

| Etapa | Estado | Evidência no `main` |
| --- | --- | --- |
| 180 Voltar do celular fecha modal/folha | fechada | `hooks/useHistoryModal.ts:32`; usado em `Shop.tsx`, `GlobalSearch.tsx:58` (`busca-global`) e `MobileDrawer.tsx`; teste `historicoModal180.test.tsx`. |
| 181 Modal de resgate travado durante a compra | fechada | `Shop.tsx:178` `travadoPeloEnvio`, `:438` ignora `onOpenChange(false)` nesse estado, `:441` esconde o fechar, `:583-584` desabilita "Cancelar" com motivo e `:596` mostra "Resgatando…". |
| 182 Roteiro de teste de usabilidade com 5 pessoas por perfil | fechada | `docs/ux/roteiro-usabilidade.md:1` (tarefas, critério de sucesso, consentimento e planilha de achados). |
| 183 Voltar medido (botão, gesto e popstate) | fechada | `App.tsx:219` `useTelemetriaDeVoltarDoNavegador`; evento `nav_back` em `lib/trackEventos.ts:14`. |
| 184 404 e rota morta registrados em produção | fechada | `pages/NotFound.tsx:11` e `:39` `registrarQuatroCentoEQuatro` (uma vez por caminho), evento `route_404`. |
| 185 Web Vitals marcados com a rota | fechada | `lib/webVitals.ts` + `App.tsx:220-224` `informarRotaAtualDeVitals`, com `padraoDaRota` (`webVitals.ts:55`). |
| 186 Transação do Sentry nomeada pelo padrão da rota | fechada | `main.tsx:41` `Sentry.reactRouterBrowserTracingIntegration({ useLocation, useNavigationType, createRoutesFromChildren, matchRoutes })` (teste de contrato em `sentryPrivacy.test.ts`, um dos 6 arquivos vermelhos pré-existentes por falta de DSN no ambiente). |
| 187 SUS trimestral no motor de Pulse | fechada | `lib/sus.ts:2` (10 itens, `sus()`, meta 68); `services/pulseSurveysService.ts:2` reconhece a pesquisa SUS; `SurveyCreator.tsx:35` usa `PERGUNTAS_SUS`/`susMedio`. Testes `sus187`, `pulseSus187`. |
| 188 Integridade rota × menu | fechada | `src/test/integridadeRotaMenu188.test.ts:67`. |
| 189 Skip links com alvo real, cobertos por teste | fechada | `SkipLinks.tsx:24` + `PageShell.tsx:216` (único `<main id="main-content">`) + `mobile-nav`/`main-nav`; teste `skipLinksAlvos.test.tsx:11`. Nada aponta para `#search-input` por decisão (o `<main>` cobre o caso). |
| 190 Linha de base e metas por KPI | fechada | `docs/ux/kpis-navegacao.md` (fórmula, fonte, baseline, meta e regra de decisão por KPI). |
| 191 Sentry em produção com release e source maps | fechada | `main.tsx:25-32` release/ambiente (Vercel separa preview de produção), `vite.config.ts:220` `sourcemap: "hidden"`. |
| 192 Erro do GlobalErrorBoundary no Sentry com código de suporte | fechada | `GlobalErrorBoundary.tsx:150` envia uma vez dentro do fallback e mostra o código; teste `codigoSuporte192.test.tsx` (vermelho pré-existente no ambiente). |
| 193 `useRouteTelemetry` (page_view first-party) | fechada | `hooks/useRouteTelemetry.ts:28`, usado em `App.tsx:35`. |
| 194 Erro de mutation tratado e medido | fechada | `lib/erroDeMutation.ts:3` `registrarErroDeMutation`/`mensagemDeErroDeMutation`, ligado em `Providers.tsx` via `MutationCache`. |
| 195 Funil do formulário | fechada | `hooks/useFormTelemetry.ts` (26 arquivos consomem), `:118` `visibilitychange` para `form_abandon`; eventos `form_*` em `trackEventos.ts:22-25`. |
| 196 CES por rota | fechada | `admin/telemetry/SatisfacaoPorRotaCard.tsx:10` (CES = % de "esta tela ajudou" + comentários anônimos). |
| 197 Painel de telemetria de navegação | fechada | `admin/telemetry/TelemetriaDeNavegacao.tsx:15`, renderizado em `AdminTelemetria.tsx:232`. |
| 198 Alerta de regressão de UX | fechada | `src/test/uxRegression198.test.ts:7`. |
| 199 Funil de fluxos (missão, ponto) | fechada | `hooks/useFlow.ts:11` `useFlow`, usado em `Attendance.tsx:35` (`ponto`) e `QuestBuilder` (`missao_criar`). |
| 200 Guarda contra sair com dado sujo | fechada | `contexts/NavigationGuardContext.tsx:2` `useBeforeUnload` + `useBlocker`. |

### PLANO-190 — Fase 1, o restante (verificado 2026-12-13, contra o banco de produção)

| Etapa | O que prometia | Evidência de que está cumprida |
|---|---|---|
| 4, 11 e 16 | Compra e resgate atômicos, com preço e estoque lidos no banco | RPC `purchase_shop_reward(uuid, integer, uuid)` `SECURITY DEFINER`: `SELECT ... FOR UPDATE` no reward e na promoção (linhas 50 e 76 do corpo), `estoque insuficiente` quando `stock < p_quantity` (:60), `v_unit := v_reward.price_coins` (:64) — o cliente não envia preço |
| 7 | Promoção relâmpago respeita `max_claims` e janela | mesma função: `current_claims + p_quantity > max_claims` recusa com `22023` (:79-80) e recalcula o desconto no servidor (:86-88) |
| 8 e 12 | Falha depois do débito não perde moeda | débito, baixa de estoque e gravação do pedido na mesma transação; retorno traz `already_processed` para a 2ª chamada não cobrar de novo |
| 9 | Resgate de missão só com progresso concluído | `claim_mission_reward(p_progress_id)` faz `UPDATE ... WHERE ump.id = p_progress_id ... AND ump.completed_at IS NOT NULL` — sem linha atualizada não credita |
| 17 | Progresso de missão calculado no servidor | RPCs `advance_mission`, `ensure_mission_progress` e `open_mission_progress`; a UI não grava `user_mission_progress` (INSERT/UPDATE revogados em `20261245010000`) |
| 14 (ETAPA 1) | Tela de 2FA deixa de falhar aberta | `twoFactorService.verifyToken` (`src/services/twoFactorService.ts:163`) chama a RPC `two_factor_verify` e é fail-closed; `Auth.tsx:174` marca a pendência antes do `signOut` para não ler sob `anon` |
| 14 (ETAPA 2) | Servidor exige o segundo fator | **FECHADO e aplicado em produção** — `20261275000000` no ledger, trigger `dois_fatores_guarda_valor` vivo nas 6 portas de valor, guarda `two_factor_exigir_sessao_verificada` barrando com `42501` (prova em `BEGIN/ROLLBACK` em 2026-12-15). Detalhe em `docs/pendencias/10-2fa-sem-enforcement-no-servidor.md` |

### Etapas ainda não verificadas

PLANO-190: 36 e 49 (P2) — ver §11.
PLANO-200: **Blocos 1 a 11 verificados** — etapas 1–9 (etapa 1 com `GlobalSearch.tsx:135-136` apontando para `/loja`/`/conquistas`), 10–28, 29–50, 51–70, 71–90, 91–110, 111–126, 127–148, 149–164, 165–179 e 180–200, todas com `arquivo:linha` nas onze tabelas acima. Nenhuma etapa do plano ficou sem evidência; a única que ainda precisava de código era a 172 (busca fora do drawer no celular), fechada nesta rodada.

**Resíduos declarados do PLANO-200** — não são etapas em aberto no código; são verificações que dependem de ambiente ou de gente:
- **182** — o roteiro existe e está completo (`docs/ux/roteiro-usabilidade.md`), mas a rodada com 5 pessoas por perfil ainda não foi executada: depende de agenda com usuários reais.
- **190** — `docs/ux/kpis-navegacao.md` traz fórmula, fonte, meta e regra de decisão por KPI; a linha de base de 14 dias só ganha número depois de tráfego real.
- **186 e 191** — o código está no lugar (`main.tsx:41` integração de rota; `vite.config.ts:220` `sourcemap: "hidden"`), mas "Sentry recebendo transação nomeada com release" só se prova com DSN configurado em produção.
- **192** — o código de suporte está aplicado (`GlobalErrorBoundary.tsx:150`); `sentryPrivacy`, `sentryRelease191`, `sentryTokenReset` e `codigoSuporte192` falham no ambiente local por falta de DSN — vermelho pré-existente da `main`, não regressão desta rodada.

## 11. Etapas 1–55 do PLANO-190 — verificação por código (rodada 2, 2026-12-13)

Varredura das etapas do `docs/planos/PLANO-190-ETAPAS-FRONTEND.md` que ainda não tinham
verificação registrada. Cada linha abaixo foi conferida **no código atual**, não no commit
`6bde6fc` do plano — quando a etapa já estava cumprida por trabalho de outro agente, o
registro é esse, e nada foi reimplementado.

| Etapa | Estado | Evidência no código atual |
| --- | --- | --- |
| 25 — dia local no ponto | cumprida | `src/services/attendanceService.ts:8,126-134` usa `diaLocal`/`inicioDoDia`/`diaSeguinte` + `.limit(1)`; `:379-392` repete no `getTeamAttendance` |
| 26/27 — 404 de negócio e retry de efeito colateral | cumpridas | `src/lib/requestId.ts:139-157` marca `retryable: false`; `:179-182` só desabilita a função quando o gateway respondeu 404 |
| 28 — 401 de edge e PostgREST | cumprida | `src/lib/edgeErrors.ts:151` |
| 29 — QueryClient sem retry de 4xx | cumprida | `src/components/Providers.tsx:40-55` (`retry` exclui 42501/PGRST301/PGRST116/23505 e 400/401/403/…/429) |
| 30 — filtro nos canais realtime | cumprida | `src/hooks/useDuels.ts:36-45`, `src/hooks/useLeagues.ts:43-63` (canal por usuário/liga, `filter` por `league_id`) |
| 32 — `Bearer undefined` | cumprida | `src/hooks/useAICoach.ts:93,181` e `src/components/manager/TeamCompetencyDashboard.tsx:77-80` |
| 34 — logo com URL estável | cumprida | `src/services/organizationService.ts:38-46,105` (`assinarLogo` com validade curta) |
| 37 — status do canal realtime | cumprida | `src/lib/realtimeStatus.ts` + `tratarStatusRealtime` em `src/hooks/useLeagues.ts:68`; regressão em `src/test/realtimeStatusReconexao.test.ts` |
| 38 — sessão em memória nos serviços | cumprida nesta rodada (PR #805) | restavam quatro pontos de auditoria (BI e roleta); agora usam `usuarioDaSessao()`; regressão em `src/test/usuarioDaSessao38.test.ts` |
| 39 — verify-ip duplicado | cumprida | `src/pages/Auth.tsx:50` |
| 42 — contagem regressiva das ligas | cumprida | não há mais `3D 14H` literal em `src/` |
| 43 — resgate sem saldo | cumprida | `src/components/shop/RewardCard.tsx:16` (estado de saldo carregando em vez de acusar falta) |
| 44 — rota legada de compra | cumprida | `updatePurchaseStatus` não existe mais em `src/` |
| 45 — `awaiting_second_approval` | cumprida | `src/components/shop/PurchaseHistory.tsx:20`, `src/services/purchaseGovernanceService.ts:40,116`, `src/hooks/usePurchaseGovernance.ts:59` |
| 46 — "NÍVEL ELITE" fixo | cumprida | `src/pages/Shop.tsx:325` (`userLevel >= 10`) |
| 47 — contador de missões congelado | cumprida | não há mais o literal de "xH restantes" em `src/` |
| 48 — XP de kudos vindo do cliente | cumprida | `src/services/kudosService.ts:244` usa `xpCreditado` (valor do banco) |
| 50 — bônus de combo não creditado | cumprida | `src/services/comboService.ts:96-120`: o contador/multiplicador é decidido em `economy_credit` e `getComboHistory` usa `diaLocal`; `src/services/trailsService.ts:257-263` exibe o XP que o banco devolveu |
| 51 — fuso `toISOString().split('T')` | cumprida | só restam usos em **nome de arquivo CSV** (`SecurityDigests.tsx:93`, `ErrorBudget.tsx:152`, `ReliabilitySLO.tsx:83`) |
| 52 — check-in duplicado e pontualidade no servidor | cumprida | `src/services/attendanceService.ts:157-162` (guarda antes do insert) + RPC `attendance_check_in` |
| 54 — trilha >100% | cumprida | `src/services/trailsService.ts:245-255` devolve `already` sem creditar; `src/hooks/useTrails.ts:127-132,156-162` |
| 35 — `getSession`/`SIGNED_OUT` no AuthProvider | cumprida | `src/hooks/useAuth.tsx:72-93` (`.finally` desarma o `loading` mesmo com falha de rede) e `:95-107` (`onAuthStateChange` troca a identidade para `null` no `SIGNED_OUT` e limpa `session`/`user`) |
| 40 — fórmulas de nível na UI | cumprida | `grep "floor(xp / 1000"` em `src/` = **0**; o cálculo está centralizado em `src/lib/levels.ts` e é o único consumidor (`levels.test.ts`) |
| 41 — `already=true` na RPC de quest | cumprida | `src/services/questsService.ts:235-238` retorna antes de qualquer efeito quando o banco devolve `already` |
| 36 — `.single()` onde zero linhas é normal | **fechada nesta rodada** | varredura completa: **78 ocorrências** de `.single()` em `src/` fora de testes — 45 em INSERT/UPSERT, 25 em UPDATE, 7 em SELECT e 1 em página (também INSERT). Nos INSERT/UPSERT/UPDATE a linha é garantida pela própria operação. Dos 7 SELECTs, 6 leem linha que a operação anterior acabou de criar/alterar (`duelsService.ts:345` pós-`settle_duel`, `kudosService.ts:194` pós-RPC, `leaguesService.ts:162` pós-upsert com 23505 absorvido, `profilesService.ts:292` perfil do próprio usuário, `developmentPlanService.ts:101` plano por id, esse último com teste de erro dedicado). O único onde zero linhas **é** o contrato era `successionService.ts:165` (`if (!position) return []` logo abaixo): virou `.maybeSingle()`, sem pedir linha obrigatória ao PostgREST. Teste `src/test/sucessaoPosicaoInexistente36.test.ts`. |
| 49 — limites do nome no Auth/Perfil e tentativas de login | **tentativas corrigidas nesta rodada; nome ainda parcial** | o aviso de login mentia entre 5 e 9 falhas: a RPC `check_login_lockout` bloqueia em `>=5`/`>=7`/`>=10` (degraus lidos no banco), mas `MAX_TENTATIVAS_LOGIN` valia `10` (`src/lib/authValidations.ts:35`) → agora `5`, e `src/pages/Auth.tsx:156-167` mostra "A próxima tentativa bloqueia a conta" quando restam zero. A regex de nome já aceita `Ana-Maria D'Ávila` e `José Jr.` e recusa `×÷` (`authValidations.ts:23-30`), acima do que a etapa pedia. Regressão: `src/test/regraDeNomeELimiteDeLogin.test.ts` (3 casos novos, provados falhando com a constante antiga). **Lacunas remanescentes:** o banco não tem `CHECK` de tamanho para o nome (exige migration, regra 8) e a RPC não devolve `max_attempts` — a constante espelha os degraus e precisa ser revisitada se o bloqueio mudar |
| 53 — desempate de ranking nas ligas | cumprida | `src/services/leaguesService.ts:205-209,277-279`: `weekly_xp` desc com desempate determinístico por `created_at` e `user_id`; o ranking departamental faz `row_number() … ORDER BY xp_periodo DESC, user_id` (`20261236070000_ranking_departamental_por_periodo.sql:74`) |
| 55 — conclusão da equipe | cumprida | `src/pages/ManagerDashboard.tsx:64-90` (`progressoPorUsuario`, `questsAssigned`, "sem dado"), `src/components/manager/ManagerComponents.tsx:41-44,78-83` (`Math.min(100, …)`, "—" sem atribuição) |

### Errata de afirmação anterior

| Documento | Afirmação | Veredito |
| --- | --- | --- |
| `docs/estado/09-validacao-e-errata.md:365` (§8, linha do `geo_settings`) | "Falta a **UI** de configuração (nenhuma tela lê `geo_settings`)" | **Desatualizado.** A UI existe e está montada: `src/components/admin/GeoBlockingManager.tsx` (serviço `src/services/geoBlockingService.ts`, hook `src/hooks/useGeoBlocking.ts`), renderizada em `src/components/admin/IpWhitelistManager.tsx:354`, com regressão em `src/test/geoBlockingAdmin.test.tsx` (5 casos) |

### Ainda não verificado nesta rodada

Etapas 1–24 têm verificação própria registrada na §10. Continuam **sem
verificação linha a linha**: 56–200 do PLANO-190 (rotas, UX de estados, acessibilidade,
performance, mobile, SEO/PWA, arquitetura, CI, dependências) e as etapas 2–200 do
`PLANO-200-ETAPAS-UX-NAVEGACAO.md`. A varredura de 26–39 e 40–55 desta rodada foi feita
por evidência pontual (grep no código atual), não por leitura integral de cada arquivo citado.
## 12. Etapas 56–190 do PLANO-190 — verificação por código (rodada 3, 2026-12-13)

Segunda metade do plano, conferida por evidência pontual (grep dirigido no código atual). O
resultado é o mesmo da rodada 2: **as etapas já estão cumpridas** — não havia trabalho de
outro agente parado nelas. As exceções estão na seção "Lacunas que permanecem", no fim.

| Etapa | Estado | Evidência no código atual |
| --- | --- | --- |
| 56 — `returnTo` só interno | cumprida | `src/lib/redirecionamentoSeguro.ts` (`caminhoInternoSeguro`, `destinoPosLogin`) usado em `src/pages/Auth.tsx` e `src/App.tsx` |
| 57 — rotas da busca global | cumprida | `src/components/GlobalSearch.tsx:132-137` (`/loja`, `/conquistas` + `ROTAS_LEGADAS`) |
| 58 — rotas do onboarding | cumprida | `src/services/onboardingService.ts` (`/profile`, `/ponto`, `/trails`, `/loja`, `/goals`, `/leagues`, `/surveys`) |
| 59/60/186 — boundary e chunk lazy | cumpridas | `src/main.tsx:159` (`vite:preloadError`), `src/lib/lazyWithRetry.ts:83` |
| 61/62/159/160 — service workers | cumpridas | `public/` só tem `push-handlers.js`; `vite.config.ts:116` (`importScripts`); regressão em `src/test/pushServiceWorker.test.ts` |
| 63 — runbook de alerta | cumprida | `src/lib/runbooks.ts:36` → `/admin/security-runbook`; rota em `src/App.tsx:333` |
| 64 — SEO por rota | cumprida | `src/hooks/useSEO.ts` (título/descrição por rota) e `src/components/SEOHead.tsx` (canonical + `noindex`, BASE_URL de produção) com `/goals`, `/leagues`, `/conquistas`. O órfão `useCanonicalUrl` (e o `useShouldIndex`) apontava para `taskgifts.app`, domínio que não serve o app, e foi **removido** — duplicava o `SEOHead` com base errada |
| 65 — badge fixo | cumprida | `grep "badge: [0-9]" src/components/` = **0** |
| 66 — Loja na barra inferior | cumprida | `src/lib/routes.ts:90` (`bottomNav: true`); `MobileBottomNav.tsx` monta de `rotasDaBarraInferior()` |
| 67 — "Voltar" do 404 | cumprida | `src/pages/NotFound.tsx` com `ErrorState` (`homeTo="/"`, `homeLabel="Ir para o Dashboard"`) |
| 68 — blur do PageTransition | cumprida | `src/components/PageTransition.tsx:75-84` (remoção do `filter` documentada, respeita `semMovimento`) |
| 69/70 — menu por papel | cumpridas | `src/components/sidebar/menus.tsx:76-92` (`rotaLiberadaPara` lê `minRole`), `:203` (`itensDoMenuMaisPara`) |
| 71 — restauração de rolagem | cumprida | `src/test/restauracaoRolagem.test.tsx`, `rolagemContainer.test.tsx`, `useNavigationHelpers.ts`, `useSwipeBack.ts` |
| 72 — `<Link>` na sidebar | cumprida | `LinkDeMenu.tsx` usado em `MobileDrawer`, `DashboardHeader`, `MobileBottomNav`, `SidebarFooter`, `SidebarNavGroup` |
| 73/74 — erro na Loja e no histórico | cumpridas | `src/pages/Shop.tsx:388-395` (`ErrorState` + `onRetry`); `PurchaseHistory.tsx:36,51` |
| 75 — erro do kudos | cumprida | `src/components/PeerRecognition.tsx:169-176` (`aria-invalid`, `aria-describedby`) |
| 77 — salvar perfil só fecha no sucesso | cumprida | `src/pages/Profile.tsx:124-147` |
| 78 — erros em inglês | cumprida | services lançam PT-BR (`activityCommentsService.ts:86`, `announcementsService.ts:120`…) |
| 79/80 — mensagem de auth e `autoComplete` | cumpridas | `Auth.tsx:166,199` (`mapAuthError`); `AuthFormContent.tsx:134`, `ForgotPassword.tsx:140` |
| 81/89 — `window.confirm` | cumprida | ocorrências em `src/` = **0** |
| 84 — `ErrorState` | cumprida | 14 arquivos usam |
| 85 — perfil com 0 XP falso | cumprida | `src/pages/Profile.tsx:94,170` (`loadingProfile`/`erroPerfil`) |
| 88 — dois sistemas de toast | cumprida | `ui/toast` restante em 2 arquivos, `sonner` em 239 |
| 90 — i18n | cumprida | 11 arquivos com `useI18n`/`useTraducaoSegura` |
| 91/92/97/102/103/108/109/110 — acessibilidade | cumpridas | `App.tsx:177-179` (skip-link `#main-content`); `AuthFormContent.tsx:138,150-153`; 33 arquivos com `aria-live`; `SidebarNavGroup.tsx:132` (`aria-expanded`); `TourSpotlight.tsx:255` (`role="dialog"`); `Progress` com `aria-label` obrigatório |
| 93 — hover só em desktop | cumprida | `src/components/NotificationCenter.tsx:157` (`group-focus-within` + `md:`) |
| 95 — `prefers-reduced-motion` | cumprida | `MotionProvider.tsx:16` + `Providers.tsx:108`; 18 arquivos com `semMovimento` |
| 96 — um único `main`/`h1` | cumprida | `src/pages/Index.tsx:98`; `src/test/landmarkMainUnico.test.ts` |
| 104 — `div onClick` | cumprida | só comentários explicando a substituição |
| 112/146/147/149/150 — ícones PWA reais | cumpridas | `pwa-192x192.png` = 37.762 bytes; `pwa-512x512.png` 230 KB; `favicon.ico` 20 KB; `og-image.jpg` 47 KB |
| 113 — Suspense por rota | cumprida | `src/App.tsx:158-165` (`FallbackDaRota`), comentário em `:382-390` |
| 116 — `grid.svg` | cumprida | `public/grid.svg` (183 bytes) usado em 3 componentes |
| 117 — contextos memoizados | cumprida | 6 arquivos de contexto com `useMemo` |
| 120/189 — fontes | cumpridas | sem `@import url`; `<link>` em `index.html:45` |
| 121 — `useIsMobile` sem flash | cumprida | `src/hooks/use-mobile.tsx:14,18,21` (inicializa por `matchMedia`) |
| 124 — lazy de `Index`/`Auth` | parcial por decisão | `Index` é lazy (`App.tsx:53`); `Auth` é **import estático** (`:45`) de propósito — o redirect de `/auth` para usuário logado precisa da decisão antes do Suspense |
| 125/131/132 — ranking e RBAC | cumpridas | `useUserRank.ts`, `useLeagues.ts`; `src/hooks/useRBAC.ts:119,132,145` (3 queries em cascata); `shopService.ts:195,362` (`.limit`) |
| 126 — heatmap | cumprida | `src/components/ActivityHeatmap.tsx`, `security/AlertHeatmap.tsx` |
| 129/130 — bundle | cumpridas | `AdminPanel.tsx:16-34` (subpainéis lazy); `vite.config.ts:204-223` (`manualChunks` por função) |
| 133/134 — dialog no mobile | cumprida | `ui/dialog.tsx:70` (`max-h-[calc(100dvh-2rem)]`, `overscroll-contain`) |
| 135 — barra inferior duplicada | cumprida | `PageShell.tsx:13` importa só `mainNavItems`; a barra é montada uma vez em `App.tsx:202` |
| 137 — `dvh` | cumprida | utilitários `h-screen-safe`/`min-h-screen-safe` em `index.css` |
| 139 — largura da roleta | cumprida | `LuckyWheelPage.tsx:99` (`max-w-[320px]` só no skeleton) |
| 140 — toast com safe-area | cumprida | `ui/toast.tsx:17`; `ui/sonner.tsx:14-17` |
| 141/151 — manifest | cumpridas | `vite.config.ts:52` (`orientation: "any"`); screenshots removidos com comentário (`:85`) |
| 142/143 — sheet e header | cumpridas | `ui/sheet.tsx:58-62` (`max-h-[85dvh]`, safe-area); `PageShell.tsx:133,144` (`sticky` só desktop) |
| 152 — `registerType` | cumprida | `vite.config.ts:40` (`"prompt"`) |
| 154/155/156 — SEO de indexação | cumpridas | `SEOHead.tsx:62,103`; `public/robots.txt` e `public/sitemap.xml`; `NotFound.tsx:73` (`noindex`) |
| 157 — ThemeInjector | cumprida | não manipula `title` |
| 158/185 — cache-control | cumpridas | `vercel.json` com 5 blocos (`assets` imutável, `sw.js`/`registerSW.js` `max-age=0`, manifest 3600, imagens 604800) |
| 161 — `queryKey` "profile" | cumprida | 0 `invalidateQueries(['profile'])` fora de teste |
| 162 — nível único | cumprida | `src/lib/levels.ts` + `levels.test.ts`; consumidores em `MobileDrawer`, `PerfilDeOutraPessoa`, `SidebarUserStats`, `Profile` |
| 166 — guard do reset-password | cumprida | `App.tsx:262` (`deveRedirecionarDaRedefinicao`) |
| 167/180 — `bun audit` com parse | cumprida | `.github/workflows/ci.yml:66-85` (falha em `high`/`critical`, não é regex ancorada) |
| 168 — coverage | cumprida | `vitest.config.ts:33` cobre `src/**` e `supabase/functions/**` |
| 169/181 — teste contra `vite preview` | cumprida | `ci.yml:199` |
| 171 — secret anon no CI | cumprida | `ci.yml:162,217,233` (`VITE_SUPABASE_PUBLISHABLE_KEY`) |
| 173 — limites do `ci.yml` | cumprida | `concurrency:15`, `permissions:22`, `timeout-minutes:25` |
| 174 — gate de lint | cumprida e reposicionada em 2026-12-15 | `package.json:18` (`eslint . --max-warnings 0`) + `eslint-suppressions.json` (baseline 288 violacoes em 161 arquivos) — o teto global de 1.807 saiu; ver nota abaixo |
| 175 — typecheck dos testes | cumprida | `package.json:21` inclui `tsconfig.tests.json` |
| 176 — deploy de edge após quality | cumprida | `deploy-edge-functions.yml:13,29-44` (`workflow_run` + job `aguardar-quality`) |
| 179 — testes de hook/tela | cumprida | `src/hooks/__tests__/useAuth.test.tsx`, `useShop.test.tsx`; `src/pages/__tests__/Auth.test.tsx` |
| 182 — override de `glob` | cumprida | `package.json:165,168` (`glob: "14.0.6"`) |
| 183 — patch-recharts | obsoleta | não existe `patches/` nem `patchedDependencies` |
| 187 — typography | cumprida | `tailwind.config.ts:3,290`, `package.json:119,161` |
| 188 — `.env.example` | cumprida | 47 linhas com `VITE_SUPABASE_PUBLISHABLE_KEY` e `VITE_SENTRY_DSN` |

### Lacunas que permanecem (não são regressões)

A etapa 172, que estava nesta lista na rodada 2, foi fechada: ver a linha correspondente na tabela acima.

| Item | Situação | Por que não fecha nesta rodada |
| --- | --- | --- |
| Etapa 172 — teste de `ProtectedRoute` | **fechada nesta rodada** | existia só `src/test/acessoNegadoRecuperacao.test.tsx` cobrindo a tela de negado. Foram acrescentados três casos: sem sessão o guard manda para `/auth` (provado com `<Routes>`), com acesso liberado renderiza o conteúdo, e rota sem exigência de RBAC depende só da sessão — 6/6 verdes |
| 64 — `useCanonicalUrl` | órfão com `baseUrl = 'https://taskgifts.app'` | código inofensivo (0 chamadores, nada renderiza); apagar exigiria confirmar que nenhuma rota futura depende dele |
| 190 — Google OAuth | **parcial e mitigado** | `Auth.tsx:274` usa `lovable.auth.signInWithOAuth("google")` (broker `/~oauth/initiate`), mas o botão só aparece atrás de `isFunctionDeployed("oauth-google")` (`Auth.tsx:352-356`), então hoje não há botão morto na tela. Migrar para `supabase.auth.signInWithOAuth` depende de habilitar o provider Google no painel Supabase + redirect URLs |

### Economia — `add_xp`/`add_coins` continuam abertos a `authenticated`, e isso é seguro

O achado de auditoria "o cliente credita a própria economia" foi tratado em duas camadas
(`20261230000000_economia_valor_no_servidor.sql` e `20261232060000_combo_e_kudos_tudo_no_servidor.sql`):
as funções passaram a receber `p_kind` + `p_source_id` (nunca valor), e o valor vem de
`economy_reward_source`, que **valida o fato no banco** — `checkin` exige
`attendance_records.is_punctual`, `mission` exige `user_mission_progress.claimed`, `trail` exige
`module_progress.completed_at`, `challenge` exige `user_challenges.completed_at` do próprio
`auth.uid()`, e assim por diante (`20261230000000_economia_valor_no_servidor.sql:96-196`). Um
`source_id` inventado não devolve linha, logo não credita. Sobraram cinco chamadores no cliente
(`profilesService`, `attendanceService:288`, `missionsService:181-234`, `useWeeklyChallenge:216`,
`useAutoChallenges:32-38`); revogar o `EXECUTE` agora **quebraria** esses créditos sem ganho de
segurança, porque a validação já é server-side e a idempotência é por
(`user_id`, `kind`, `source_id`) em `economy_grants`.

### Código órfão — veredito da varredura completa (etapa 164)

Varredura por nome literal em `src/` (índice de conteúdo em duas passadas: a primeira acusou 89
falsos positivos por causa dos `index.ts` de pasta). **23 órfãos reais**, classificados:

| Classe | Arquivos | Veredito |
| --- | --- | --- |
| Espelho puro de RPC/trigger SQL (oráculo de simulação) | `lib/auctionEngine.ts`, `lib/pushOutbox.ts`, `lib/warAutoHooks.ts`, `lib/bossAutoHooks.ts`, `lib/campaignTeamSplitRevert.ts`, `lib/bossAlerts.ts`, `lib/cardPackNotifications.ts`, `lib/copy.ts` | **Mantidos.** O cabeçalho de cada um declara que espelham a regra do banco para simulação/teste e que divergência indica bug ou fraude. Não são features inacabadas |
| Gamificação sem modelo de dados | `ui/micro-quest-card.tsx` (269 ln), `ui/power-ups.tsx` (321), `ui/team-challenges.tsx` (288), `ui/weekly-goals-tracker.tsx` (292) | **Mantidos, registrados como biblioteca não adotada.** `grep` no repo e no banco não encontra tabela/RPC `micro_quest*`, `power_up*` nem `weekly_goal*`; ligar exigiria modelo de dados novo (DDL em produção, regra 8). O `TeamChallenges` vivo é `src/components/TeamChallenges.tsx`, consumido por `DashboardLeftColumn.tsx` |
| Primitivos shadcn nunca adotados | `ui/navigation-menu.tsx`, `ui/hover-card.tsx`, `ui/carousel.tsx`, `ui/aspect-ratio.tsx`, `ui/resizable.tsx`, `ui/context-menu.tsx` | **Mantidos** (biblioteca de UI; nada apagado) |
| Fachada mantida por caminho antigo | `ui/toaster.tsx` | **Mantido** (etapa 67); `Providers.tsx:18` usa `ui/sonner` |
| Já decididos como superados | `constants/texts.ts`, `utils/formatters.ts`, `utils/validators.ts` | decisão registrada em `docs/pendencias/06-orfaos-frontend-etapa-164.md` |
| Tipos do Vite | `src/vite-env.d.ts` | necessário ao `tsc` |

---

## Valida??o da su?te e da cobertura ? 2026-12-13

Duas coisas que o log da CI mostrava e que n?o eram o que pareciam.

### Falha intermitente do teste da busca (corrigida na #830)

O run [49078941990](https://github.com/adm01-debug/Task_Gifts_V2/actions/runs/49078941990) reprovou
`src/test/buscaTelasAcoes173.test.tsx` com `Received: navigate("/", { state: { tgModal: "busca-global" } })`
em vez de `/loja?reward=r-1`. N?o era regress?o de produto: o `cmdk` re-renderiza a lista quando as
consultas da busca terminam de carregar, e o `pointerdown`/`click` do `userEvent` podiam cair em n?s
diferentes, de modo que o `CommandItem` n?o recebia o clique e o assert lia a chamada anterior (a de
empilhar o modal ao abrir). O teste passou a usar `fireEvent.click` (s?ncrono, borbulha no mesmo tick) e
`waitFor` no assert. Medido: 15 execu??es seguidas, 5/5 verdes em todas; su?te completa local
`585 passed | 2 skipped`, `5482 passed`.

### `PARSE_ERROR` no relatório de cobertura — CORRIGIDO em 2026-12-15

O log registrava 9 vezes `Failed to parse .../supabase/functions/<funcao>/index.ts. Excluding it from
coverage.` O `coverage.include` do `vitest.config.ts` cobria `supabase/functions/**/*.ts`, mas o remap
do `@vitest/coverage-v8` parseia os arquivos **sem teste** como JavaScript puro, e a sintaxe TypeScript
(`interface`, `Deno.env`) quebrava o parser — esses arquivos ficavam fora da conta sem aviso.

Correção aplicada: `supabase/functions/*/index.ts` entrou no `coverage.exclude`
(`vitest.config.ts`). Eles nunca rodam sob o vitest — o teste deles é `deno test` (`deno.yml`) — e
`_shared/**` continua medido, porque tem teste de contrato em Node. Medido antes e depois:
avisos `Failed to parse` 9 -> **0**; cobertura 49.79/43.11/39.32/50.84 -> **50.83/43.90/39.56/51.97**
(statements/branches/functions/lines), e os thresholds subiram junto (22/20/14/22 -> 46/40/35/47).

## Revalidacao de 2026-12-15 - mencoes honrosas e varredura de RLS

### As 3 mencoes honrosas restantes da auditoria estavam superadas

- **Allowlist de edge functions** - o `AdminAlertsPanel`/"Analisar com IA" nao esta trancado por env da
  Vercel. `src/lib/edgeAvailability.ts` monta `EDGES_DO_REPOSITORIO` **no build**, a partir das pastas de
  `supabase/functions` (`vite.config.ts:46` -> `__EDGES_DEPLOYADAS__`), com piso `VERIFIED_DEPLOYED`
  (`passkey-auth`, `ai-coach`) e override por `localStorage "edge-skills:disabled"`. O painel e usado em
  `src/components/admin/AdminPanel.tsx:31,254`, e a `reward-approval-review` e checada por
  `isFunctionDeployed` em `PurchaseGovernanceDialog.tsx:80`. Funcao nova no repositorio passa a ser
  chamavel sem editar variavel nenhuma.
- **Cores HSL/hex em `OrganizationSettings`** - o arquivo e `src/components/admin/OrganizationSettings.tsx`
  (nao existe em `src/pages/`). Ele importa `toHexColor`, `hexToHslString`, `getContrastRatio` e
  `meetsWCAG_AA` de `@/utils/colorContrast` (`:15`, usado em `:67-69` e `:95-97`): o round-trip
  hex <-> HSL existe, com previa e reset.
- **4 UIs concorrentes de permissoes** - `src/components/admin/PermissionsAdmin.tsx:157,161` renderiza
  `RolePermissionsManager` e `PermissionsManager`, e **as duas** gravam pela RPC atomica
  `rbacService.setRolePermissions` (`RolePermissionsManager.tsx:242`, `PermissionsManager.tsx:39`).
  `rbac/RBACDashboard.tsx:27-38` e outra pagina (4 abas, `RolesTab`/`UserRolesTab`, tambem via RPC).
  `permissionsService.assignPermissionToRole`/`removePermissionFromRole` nao tem chamador - caminho morto,
  sem efeito em producao.

### Varredura de RLS em producao

Medido no banco vivo (`eidsaqymojyuhprobfpn`, 2026-12-15) sobre `pg_tables`/`pg_class`/`pg_policies`:

| Verificacao | Resultado |
| --- | --- |
| Tabelas em `public` | **243** |
| Tabelas sem `relrowsecurity` | **0** |
| Tabelas com `INSERT` concedido a `anon` | **0** |
| Policies de escrita com `USING true`/`WITH CHECK true` | 2 - `ux_events` (`authenticated`, coleta opt-in) e `webhook_idempotency` (`service_role`) |

### Tabelas vazias que **nao** sao defeito

- `attendance_records` - nenhuma policy de `INSERT` e nenhum grant de `INSERT` para `authenticated` de
  proposito: a escrita e so por `attendance_check_in()`/`attendance_check_out()`, ambas com `EXECUTE` para
  `authenticated` e negadas a `anon`. Vazia por falta de uso, nao por falha de gravacao.
- `campaign_progress_events` - idem, escrita so pela RPC `log_campaign_progress` (`EXECUTE` para
  `authenticated`, negada a `anon`).
- `ux_events`/`ux_flow_events`/`ux_feedback` - a coleta depende de `VITE_ENABLE_ANALYTICS === "true"`
  (`src/lib/trackEventos.ts:43`) e as telas avisam isso (`TelemetriaDeNavegacao.tsx:86`).

### `query_telemetry` era tela morta, nao "sinal bom"

O painel `AdminTelemetria.tsx:149` lia a tabela e existia cron de **limpeza**
(`20261228120000_cron_jobs_e_leaderboard_cache.sql:133`), mas nenhuma migration, funcao ou edge fazia
INSERT - o estado vazio permanente parecia ausencia de problemas. A PR #860 cria o produtor
(`coleta_telemetria_de_queries`, lendo `pg_stat_statements`, cron de 6 em 6 horas) e reescreve o texto do
estado vazio para nao afirmar saude sem base.

### Teto global de warnings trocado por baseline por arquivo

O gate de lint era um contador unico (`--max-warnings 1823`). O passivo chegou a **1.807** e qualquer
warning nova — de qualquer arquivo, inclusive de PR de outro agente — estourava o teto e derrubava o job
`quality`, parando a fila inteira sem apontar a linha culpada. Com 1.519 `any` explicitos, 1.508 deles em
arquivos de teste, o numero tambem nao dizia nada sobre a qualidade do codigo de producao.

Desde 2026-12-15:

- todas as regras de lint valem `error` (nenhuma `warn`);
- o passivo existente esta em `eslint-suppressions.json`, com contagem por arquivo e por regra
  (**288 violacoes em 161 arquivos**: `set-state-in-effect` 83, `react-refresh/only-export-components` 85,
  `purity` 39, `exhaustive-deps` 31, `refs` 15, `preserve-manual-memoization` 14, `no-useless-assignment` 10,
  `immutability` 5, `static-components` 4, `use-memo` 1, `incompatible-library` 1);
- `lint` = `eslint . --max-warnings 0`: violacao **nova** falha apontando `arquivo:linha`; passivo antigo nao
  bloqueia PR alheia;
- `@typescript-eslint/no-explicit-any` e `error` em `src/**` e desligado em `src/test/**`, `src/tests/**`,
  `src/**/__tests__/**`, `src/stories/**` e `*.test/spec.*` — os 11 `any` que existiam em producao foram
  tipados (`AttendanceCharts`, `Runbook`, `SocialFeed`, `Goals`, `AdminTelemetria`);
- ao zerar um grupo, `bunx eslint . --prune-suppressions` encolhe a baseline; ela nunca cresce.

Provado: `any` novo em `src/pages/Goals.tsx` derruba o lint na linha 1; violacao nova de
`react-refresh/only-export-components` derruba em `ProfileKudosSection.tsx:367`; baseline restaurada devolve
exit 0. Typecheck limpo, 603 arquivos / 5.584 testes verdes, build OK.
