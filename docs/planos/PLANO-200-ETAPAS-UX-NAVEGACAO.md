# Plano de 200 etapas — UX de navegação e transição entre telas

> Gerado em 2026-12-02 contra `main` (commits `6bde6fc`–`b214547`), por 10 designers independentes (um por categoria), 250 propostas únicas, e um revisor cético por proposta de alto impacto (77 checagens: 52 confirmadas, 25 descartadas).
> Cada etapa cita o **estado atual** com `arquivo:linha` lido no código, não suposição. Linhas podem ter deslocado em commits posteriores.

## Já executado antes deste documento

A auditoria rodou contra a `main` de antes das correções desta sessão. Já estão resolvidas, com PR:

- **Etapa 1** (atalhos da busca global levando a 404) — PR #266, junto com as rotas erradas do onboarding, do runbook e do mapa de SEO.
- Parte da **etapa de foco/rótulo nos campos de login** e do **skip-link sem destino** — PR #268.
- Parte das **confirmações em ação destrutiva** (limpar notificações) e do **double-submit** (kudos) — PR #267.

## Estado da execução (2026-12-26)

As 200 etapas foram conferidas contra o código pela varredura completa desta data: nenhuma está pendente.

| Bloco | O que fechou | Evidência |
| --- | --- | --- |
| 1 (1–9) | atalhos da busca e do onboarding, tema escuro, confirmação de papel, cache na troca de conta, `useOverlayHistory`, cabeçalho mobile, motivo de bloqueio, `?edit=` no QuestBuilder, resgate transacional | `GlobalSearch.tsx` via `routeManifest`, `index.css` `.dark`, `overlayHistory`, `cabecalhoMobile.test.ts`, `RewardCard.tsx`, `questBuilderEdicao.test.tsx`, `purchase_shop_reward` |
| 2 (10–28) | Voltar por origem, `replace` na barra inferior, aba/filtros na URL, `returnTo` pós-login, rolagem só no POP | `useSmartBack`, `MobileBottomNav.tsx`, `useUrlState`, `destinoPosLogin`, `ScrollRestorationProvider` |
| 3–11 | histórico, breadcrumbs, transição, padrões de UI, contraste, confirmação/reversão, acessibilidade, fluxos, busca/notificações, telemetria | cada etapa tem teste com o número citado, ou o código equivalente identificado na varredura |

Onde a etapa pedia um comportamento e o código entrega outro equivalente (por exemplo, `-1 as any` virou `goBack()` em vez de reescrever `handleBack`), o resultado foi o mesmo e o diff ficou menor.

## Como ler

| Campo | Significado |
| --- | --- |
| **Impacto** | alto = o usuário perde dado, se perde ou desiste · médio = atrito recorrente · baixo = polimento |
| **Esforço** | S (até ~1h) · M (meio dia) · L (vários dias) |
| **Checagem** | `checado` = um segundo agente conferiu no código que o problema existe mesmo · `não checada` = proposta única de um designer, com evidência, sem segunda leitura |
| **Prioridade** | Bloco 1 primeiro; dentro de cada bloco, impacto e depois esforço — o topo de cada bloco é o melhor retorno por hora |

## Resumo

| Bloco | Etapas | Alto | Médio | Baixo |
| --- | --- | --- | --- | --- |
| Bloco 1 — Alto impacto confirmado (etapas 1–9) | 9 | 9 | 0 | 0 |
| Bloco 2 — Botão Voltar e controle de fluxo (etapas 10–28) | 19 | 0 | 16 | 3 |
| Bloco 3 — Histórico de navegação e breadcrumbs (etapas 29–50) | 22 | 0 | 20 | 2 |
| Bloco 4 — Feedback visual de transição e carregamento (etapas 51–70) | 20 | 0 | 19 | 1 |
| Bloco 5 — Consistência e padrões de UI (etapas 71–91) | 21 | 0 | 21 | 0 |
| Bloco 6 — Hierarquia visual e contraste (etapas 92–110) | 19 | 0 | 19 | 0 |
| Bloco 7 — Feedback de ação, confirmação e reversão (etapas 111–126) | 16 | 0 | 16 | 0 |
| Bloco 8 — Acessibilidade e inclusão na navegação (etapas 127–148) | 22 | 0 | 22 | 0 |
| Bloco 9 — Otimização de fluxos complexos (etapas 149–164) | 16 | 0 | 15 | 1 |
| Bloco 10 — Busca, notificações, modais e multi-aba (etapas 165–181) | 17 | 0 | 16 | 1 |
| Bloco 11 — Instrumentação, KPIs e validação (etapas 182–200) | 19 | 0 | 19 | 0 |
| **Total** | **200** | **9** | **183** | **8** |

Fora das 200: 25 propostas de menor impacto no anexo A e 25 descartadas na checagem (anexo B), com o motivo.

---

## Bloco 1 — Alto impacto confirmado

Propostas de alto impacto cujo estado atual foi conferido por um segundo agente, lendo o código. As 25 que não resistiram a essa checagem estão no anexo B.

### 1. Corrigir atalhos da busca global que levam ao 404 e padronizar slugs de rota

- **Impacto:** alto · **Esforço:** S · **Checagem:** checado
- **Onde:** `src/components/GlobalSearch.tsx:123` · links quebrados / URLs

**Como está hoje**

```
src/components/GlobalSearch.tsx:123 `{ id: "shop", ..., route: "/shop" }` e :124 `route: "/achievements"`; App.tsx so registra `/loja` (linha 244) e `/conquistas` (linha 242), sem Navigate para /shop (grep em App.tsx nao acha '/shop' nem 'achievements'); logo `navigate('/shop')` (GlobalSearch.tsx:131) cai em `<Route path="*" element={<NotFound />}>` (App.tsx:311). Slugs misturam idiomas: /trails, /goals, /leagues, /profile, /feed, /surveys, /checkins vs /ponto, /conquistas, /loja, /duelos, /pergunta-do-dia, /previsoes.
```

**Proposta.** Fix imediato: apontar para /loja e /conquistas (ou, melhor, ler de config/routes.ts da proposta anterior). Politica: slugs em PT-BR sem acento, mantendo os antigos em ingles como `<Navigate replace>` (bookmarks, push notifications ja enviadas, links de e-mail). Adicionar teste que percorre todos `route:`/`path:`/`navigate('...')` literais e confere contra as rotas registradas. Caso de borda: /trails/:id e deep links de push precisam do redirect com params.

AJUSTE DA REVISAO: A proposta está correta no núcleo, mas erra em escopo e em uma premissa. Corrija assim:

1) O defeito é maior do que o descrito — faltaram 2 destinos quebrados no onboarding (primeiro acesso, pior lugar para dar 404): `src/services/onboardingService.ts:31` `route: "/perfil"` e `:66` `route: "/trilhas"`; nenhum dos dois está registrado (só existem `path="/profile"` e `path="/trails"` em App.tsx), e `src/components/onboarding/OnboardingModal.tsx:80` faz `navigate(route)` com esse valor (botão "Ir" na linha 286). Varredura de todos os literais `navigate(|to=|route:|path:|href=` em `src/` contra os 89 `path="..."` de App.tsx dá exatamente 4 quebrados: `/shop` (GlobalSearch:123), `/achievements` (GlobalSearch:124), `/perfil` (onboardingService:31), `/trilhas` (onboardingService:66). Corrija os 4 na mesma PR: `/loja`, `/conquistas`, `/profile`, `/trails`.

2) Remova o `<Navigate replace>` para os slugs em inglês. `/shop` e `/achievements` NUNCA foram registrados em App.tsx, logo não há bookmark, push nem e-mail apontando para eles — redirect seria código morto. O caminho certo é só trocar o literal.

3) Descarte (ou separe em outra tarefa, com esforço L) a "política de slugs em PT-BR". Hoje os slugs em inglês são os VIVOS, não os legados: 17 referências a `"/profile"`, 16 a `"/trails"`, 14 a `"/quiz"`, 10 a `"/goals"`, 8 a `"/leagues"`, 9 a `"/feed"`. Pior: `src/lib/notificationUrl.ts:17-19,32` mapeia 4 tipos de notificação para `/profile`, e notificações já gravadas em produção carregam `data.url` literal (`src/test/notificationUrl.test.ts:22-27` cita "18 avisos de clima e 9 de leilão" reais). Renomear exigiria redirects permanentes por causa de dado em produção — o oposto do que a proposta supõe. Isso não é S.

4) O teste pedido já existe em forma estreita: `src/test/notificationUrl.test.ts:62-68` ("so aponta para rotas que existem em App.tsx") lê `src/App.tsx` e checa `app.includes('path="' + rota + '"')`. Estenda esse arquivo/padrão para `quickActions` de GlobalSearch e `ONBOARDING_STEPS`, em vez de inventar um varredor novo de AST.

5) Nada de risco no fix: `CommandDialog` (shadcn/cmdk + Radix Dialog) não é tocado, `handleQuickAction` (GlobalSearch.tsx:128-133) só muda a string passada a `navigate`, e o atalho Ctrl/Cmd+K (GlobalSearch.tsx:57) continua igual.

6) Caso de borda do enunciado ("/trails/:id e deep link de push precisam de redirect com params") não se aplica: `path="/trails/:id"` existe (App.tsx) e nenhum literal de deep link quebrado foi encontrado na varredura.

**Exemplo prático.**

Colaborador abre Ctrl+K, escolhe 'Loja de Recompensas' e ve a tela 'pagina nao encontrada'.

**Benefícios.** Recupera dois atalhos de maior uso; evita que nova rota repita o erro.

**Referência.** NN/g 404 / broken links https://www.nngroup.com/articles/the-top-ten-web-design-mistakes-of-2005/ ; Material Design 3 Navigation principles https://m3.material.io/foundations/navigation/overview

**Aceite.** Busca global > 'Loja de Recompensas' abre /loja e 'Conquistas' abre /conquistas; teste de links cruza paths literais com App.tsx.

<details><summary>Checagem do estado atual</summary>

Confere, e está subestimado. (a) `src/components/GlobalSearch.tsx:123` `{ id: "shop", label: "Loja de Recompensas", icon: "🛍️", route: "/shop" }` e `:124` `{ id: "achievements", label: "Conquistas", icon: "🏆", route: "/achievements" }`; `handleQuickAction` em `:128-133` termina em `navigate(action.route)`. Em `src/App.tsx` o grep por shop/achievements/loja/conquistas devolve só `:242 path="/conquistas"`, `:244 path="/loja"` e `:305 path="/loja/admin"` — não há `/shop` nem `/achievements`, e os únicos `<Navigate>` de App.tsx são `:224-226` (`/auth`, `/forgot-password`, `/reset-password` quando logado). O catch-all é `src/App.tsx:311` `<Route path="*" element={<NotFound />} />`. O atalho existe: `src/components/GlobalSearch.tsx:57` `if (e.key === "k" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); setOpen((o) => !o); }`, e o componente é montado em `src/components/dashboard/DashboardHeader.tsx:200` (desktop) e `src/components/MobileDrawer.tsx:239` (mobile) — 2 das 6 ações rápidas levam ao 404 em todos os perfis. (b) Não está resolvido em nenhum outro lugar; o único mecanismo central de rota é `src/lib/notificationUrl.ts` (ROTA_POR_TIPO), que GlobalSearch não usa. (c) Impacto não está inflado: a varredura de literais de rota contra os `path=` de App.tsx achou 2 destinos quebrados além dos citados, em fluxo de primeiro acesso — `src/services/onboardingService.ts:31` `route: "/perfil"` e `:66` `route: "/trilhas"`, consumidos por `src/components/onboarding/OnboardingModal.tsx:80` `navigate(route)`. (d) O fix de literais não quebra nada (Radix/cmdk intocados), mas a parte "slugs em PT-BR com redirect dos antigos em inglês" quebraria: os ingleses são os vivos (17 refs a `"/profile"`, 16 a `"/trails"`) e `src/lib/notificationUrl.ts:17-19,32` aponta 4 tipos de notificação para `/profile`, com payloads já gravados em produção.

</details>

### 2. Tema escuro (padrao): trocar foreground branco por escuro nos fundos vivos (primary, success, secondary, destructive, accent)

- **Impacto:** alto · **Esforço:** S · **Checagem:** checado
- **Onde:** `src/index.css:117` · contraste de token (tema escuro)

**Como está hoje**

```
src/hooks/useTheme.tsx:27 `return "dark"; // Default to dark for gaming theme` (dark e o tema padrao). src/index.css:116-129: `--primary: 24 95% 58%; --primary-foreground: 0 0% 100%`, `--success: 145 75% 50%; --success-foreground: 0 0% 100%`, `--secondary: 210 100% 60%`, `--destructive: 0 85% 60%`, `--accent: 280 80% 65%`, todos com foreground branco. Calculado: branco sobre primary 2,57:1; sobre success 1,77:1; sobre secondary 2,94:1; sobre accent 3,49:1; sobre destructive 3,78:1. Exemplo real: AnimatedLevelIndicator.tsx:263 `bg-success text-success-foreground text-[8px]`.
```

**Proposta.** No bloco .dark, usar foreground escuro: `--primary-foreground`, `--success-foreground`, `--secondary-foreground`, `--accent-foreground`, `--destructive-foreground` = `228 35% 6%` (calculado: 7,58 / 11,02 / 6,63 / 5,59 / 5,17:1). Botao `default`, `success`, `secondary`, `destructive`, Badge e toast action herdam sem tocar em componentes. Revisar usos com `text-white` explicito sobre esses fundos (grep `bg-primary.*text-white`). Caso de borda: variante `hero` (gradiente) tratada em proposta propria.

AJUSTE DA REVISAO: A proposta está tecnicamente correta; 5 correções/complementos:

1) **O grep sugerido não acha os casos reais.** `bg-primary.*text-white` falha porque a classe vem partida. Os overrides de `text-white` que sobram brancos sobre esses fundos (e continuariam em 2,58:1 depois do fix) são: `src/components/DepartmentMissions.tsx:212,213,214` e `src/components/BehavioralBadgesWidget.tsx:145,151` (`data-[state=active]:bg-primary data-[state=active]:text-white`) e `src/pages/Leagues.tsx:184` (`bg-primary text-white`). Também `src/stories/components/Avatar.stories.tsx:126` e `src/stories/navigation/TabsAndBreadcrumbs.stories.tsx:315` (só Storybook). São 3 arquivos de produção — troque por `text-primary-foreground`/`text-success-foreground` no mesmo PR, senão sobram 6 pontos ilegíveis exatamente nas abas de missões e no ranking de ligas.

2) **Efeito colateral não previsto: `bg-primary-foreground/20` usado como pílula translúcida SOBRE `bg-primary`** em `src/components/mobile/MobileBottomNav.tsx:138` (`active ? "bg-primary-foreground/20"`, item ativo da barra inferior) e `src/components/prediction/GoalBetFilterBar.tsx:46` (contador do filtro ativo). Hoje é branco/20 (pílula mais clara); depois vira quase-preto/20 (pílula mais escura). Não quebra, mas muda o visual da nav mobile — se ficar sujo, use `bg-background/20` nesses 2 pontos. Isso tem que entrar no aceite.

3) **Gradientes verificados, sem regressão.** Todos os usos de `text-*-foreground` sobre gradiente terminam em cores claras o suficiente para o texto escuro: `src/components/dashboard/DashboardHeader.tsx:129,223` e `src/components/sidebar/SidebarUserStats.tsx:59,96` (`from-primary via-primary/90 to-accent` → 7,57 e 5,6:1), `src/components/MobileDrawer.tsx:117`, `src/components/effects/AnimatedFireIndicator.tsx:195-198` (`from-red-500 via-orange-500 to-yellow-500` → 5,2:1 no pior ponto, hoje branco sobre yellow-500 dá ~1,9:1). A variante `hero` realmente não é afetada: `src/components/ui/button.tsx:25` usa `text-white` literal, não token. Proposta correta nesse ponto.

4) **Venda o PR pelo precedente, não como mudança de design:** `src/index.css:123` já tem `--warning-foreground: 228 35% 6%` no mesmo bloco `.dark`. O fix é alinhar os outros 5 tokens ao que `warning` já faz — argumento que elimina discussão de gosto.

5) **Não feche o tema claro como resolvido.** `src/index.css:81-82` tem o mesmo defeito: `--primary: 24 95% 46%` com `--primary-foreground: 0 0% 100%` = 3,52:1, abaixo de 4,5 para texto normal. Fora do escopo desta proposta (que é só `.dark`), mas precisa virar item próprio — senão o dono acha que o CTA ficou AA em todo o app e não ficou.

Aceite é executável como escrito: `.storybook/preview.*:13,26,40-42` já tem `dark` como global padrão com decorator que aplica a classe no `documentElement`, então a captura por variante funciona.

Impacto `alto` e esforço `S` se sustentam: 151 ocorrências dos 5 tokens em `src/**/*.tsx` + toda variante de `Button` no tema padrão; a mudança são 5 linhas em `src/index.css` + 6 linhas em 3 arquivos (item 1) + 2 opcionais (item 2). Só desconte a retórica: "menos desistência em resgate e check-in" não tem dado nenhum no repo — o ganho verificável é legibilidade e AA.

**Exemplo prático.**

Dashboard escuro -> botao 'Resgatar recompensa' hoje laranja com texto branco quase ilegivel (2,57:1); depois laranja com texto quase preto, 7,58:1.
.dark{ --primary-foreground:228 35% 6%; --success-foreground:228 35% 6%; --secondary-foreground:228 35% 6%; --destructive-foreground:228 35% 6%; --accent-foreground:228 35% 6%; }

**Benefícios.** Corrige o CTA principal em TODA tela no tema que a maioria ve; menos desistencia em resgate e check-in; conformidade AA.

**Referência.** WCAG 2.2 SC 1.4.3: https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html · Material Design 3 color roles (on-primary): https://m3.material.io/styles/color/roles

**Aceite.** Razao calculada >=4,5 para os 5 pares no .dark; captura de Button em cada variante no Storybook dark sem texto lavado.

<details><summary>Checagem do estado atual</summary>

Tudo que a proposta afirma confere com o HEAD atual (b214547). Li agora: `src/index.css:109` `.dark {`, `:116` `--primary: 24 95% 58%;`, `:117` `--primary-foreground: 0 0% 100%;`, `:119` `--secondary-foreground: 0 0% 100%;`, `:121` `--success-foreground: 0 0% 100%;`, `:127` `--accent-foreground: 0 0% 100%;`, `:129` `--destructive-foreground: 0 0% 100%;` — os 5 pares com branco, como descrito. `src/hooks/useTheme.tsx:27` `return "dark"; // Default to dark for gaming theme` confere (e `:24-26` já devolve "dark" quando o SO prefere escuro, logo escuro é o padrão em qualquer caso). O exemplo citado existe: `src/components/effects/AnimatedLevelIndicator.tsx:263` `className="absolute -bottom-1 -left-1 bg-success text-success-foreground text-[8px] font-bold ..."` (o caminho na proposta está sem a pasta `effects/`). Recalculei os contrastes pela fórmula WCAG e batem: branco sobre `24 95% 58%` = 2,58:1; `228 35% 6%` sobre o mesmo laranja = 7,57:1. NÃO está resolvido em outro lugar: os tokens só existem em `src/index.css` (nenhum outro CSS os redefine) e `tailwind.config.ts:29-53` apenas mapeia `foreground: "hsl(var(--primary-foreground))"` para as classes; o único mecanismo de contraste existente é `src/styles/accessibility.css:14-20` `.high-contrast body { filter: contrast(var(--contrast-multiplier)); }`, que é filtro opt-in e não corrige branco-sobre-laranja (empurra o laranja para mais claro). Herança confirmada em `src/components/ui/button.tsx:14-19`: variantes `default`, `destructive`, `secondary`, `success` usam `bg-X text-X-foreground`, então mudar o token resolve sem tocar componente. NÃO quebra nada estrutural: são variáveis CSS, nenhuma rota, atalho ou comportamento do Radix depende delas. E há precedente idêntico no mesmo bloco: `src/index.css:123` `--warning-foreground: 228 35% 6%;` — exatamente o valor proposto, já em produção na variante `warning`.

</details>

### 3. Remover papel (role) de usuario so com confirmacao, inclusive o papel admin

- **Impacto:** alto · **Esforço:** S · **Checagem:** checado
- **Onde:** `src/components/rbac/UserRolesTab.tsx:66` · acao destrutiva em badge clicavel

**Como está hoje**

```
src/components/rbac/UserRolesTab.tsx:66 `<Badge key={role} variant={role === "admin" ? "default" : "secondary"} className="cursor-pointer" onClick={() => removeMutation.mutate({ userId: user.id, role: role as AppRole })}>` — clicar no chip remove o papel direto; sem confirmacao, sem undo, sem protecao contra remover o proprio admin. Tambem e um Badge (nao botao), sem foco por teclado.
```

**Proposta.** Trocar o Badge clicavel por um botao acessivel (aria-label 'Remover papel admin de Fulano'). Ao clicar: se for o proprio usuario logado ou o ultimo admin, bloquear com mensagem acionavel ('Voce e o unico admin. Promova outra pessoa antes'). Demais casos: toast com Desfazer (5 s) reatribuindo o papel, ja que a acao e reversivel; para papel admin, ConfirmDialog antes. Toast de sucesso diz 'Papel gestor removido de Fulano. Ele perde acesso a /manager.'

AJUSTE DA REVISAO: Proposta correta no diagnostico; corrigir 5 pontos tecnicos antes de implementar. 1) `user.name` nao existe: a interface e `display_name: string | null` (UserRolesTab.tsx:14) — usar `user.display_name ?? "usuario sem nome"`. 2) `addMutation` nao existe: a mutation de reatribuicao e `assignMutation` (UserRolesTab.tsx:27-31); o undo deve chamar `assignMutation.mutateAsync(vars)`. 3) A contagem de "ultimo admin" tem de ler `users` (linha 22, lista completa de profiles sem limite) e NAO `filteredUsers` (linha 40), que vem capado por `limit: 50` no useFuseSearch (linha 39) — usar filteredUsers daria bloqueio falso-negativo. 4) Reaproveitar o que ja existe em vez de criar: `showUndoToast` (src/components/UndoToast.tsx:24-28, ja com duration 5000 e label "Desfazer") e `ConfirmDialog` (src/components/ConfirmDialog.tsx:16-27, variant "danger") — nada de componente novo. 5) O undo nao e 100% seguro como escrito: assignRoleToUser e um insert simples sem onConflict (rbacService.ts:312-316), entao se a linha reaparecer o undo estoura — tratar o erro (o showUndoToast ja mostra "Erro ao desfazer acao") ou usar upsert. Extras de baixo custo no mesmo diff: dar `type="button"` ao botao e desabilitar durante `removeMutation.isPending` (hoje o chip aceita cliques repetidos); e no texto do toast trocar "/manager" por "o painel do gestor" (o dono nao e dev), mantendo o resto da copy. Nao adicionar guarda no banco neste PR (seria DDL em producao, exige o fluxo de docs/agentes/banco.md) — citar como proximo passo.

**Exemplo prático.**

Admin na tabela de usuarios mira no X de 'gestor' e erra para o chip 'admin' ao lado: hoje o acesso some em silencio. Passa a aparecer o dialogo, e para 'gestor' um toast 'Papel removido — Desfazer'.

removeMutation.mutate(vars, { onSuccess: () => showUndoToast({ message: `Papel ${role} removido de ${user.name}`, onUndo: () => addMutation.mutateAsync(vars) }) });

**Benefícios.** Evita perda de acesso administrativo e chamado de suporte; acao de seguranca fica reversivel e auditavel.

**Referência.** Material Design 3, Snackbars como undo (https://m3.material.io/components/snackbar/guidelines); WCAG 2.2 SC 4.1.2 Name, Role, Value

**Aceite.** Chip e <button> focavel; remover admin abre dialogo; tentar remover o proprio admin mostra bloqueio; undo restaura o papel (teste vitest com mutation mockada).

<details><summary>Checagem do estado atual</summary>

Literal confere em src/components/rbac/UserRolesTab.tsx:66 (`<Badge key={role} variant={role === "admin" ? "default" : "secondary"} className="cursor-pointer" onClick={() => removeMutation.mutate({ userId: user.id, role: role as AppRole })}>`), com removeMutation sem confirmacao/undo nas linhas 33-37. Badge e <div> sem tabIndex/role: src/components/ui/badge.tsx:27-35 (`React.forwardRef<HTMLDivElement, BadgeProps>` renderizando `<div ref={ref} className={cn(badgeVariants({ variant }), className)} {...props} />`) — sem foco por teclado e sem nome/papel (WCAG 4.1.2 e 2.1.1). Nao esta resolvido em nenhuma camada: servico e delete cru em src/services/rbacService.ts:322-330; RLS permite o admin apagar a propria linha admin — supabase/migrations/20261228140000_congela_rls_e_grants_producao.sql:1344 `CREATE POLICY "Admins can manage all roles" ON public.user_roles AS PERMISSIVE FOR ALL TO public USING (has_role(auth.uid(), 'admin'::app_role));` — e nao ha trigger BEFORE DELETE em user_roles nas migrations. Caminho alcancavel em producao: src/App.tsx:270 (`<Route path="/admin" ... requiredRole="admin"`) -> src/components/admin/AdminTabsList.tsx:29 (`{ value: "rbac", label: "RBAC", icon: Shield }`) -> src/pages/AdminPanel.tsx:188 (`<TabsContent value="rbac"><RBACDashboard /></TabsContent>`) -> src/components/rbac/RBACDashboard.tsx:37 (`<UserRolesTab searchTerm={searchTerm} />`). Unico UI que muta user_roles via rbacService (o outro caminho, src/services/permissionsService.ts:85-90, so e consumido por telas de permissao). Nao quebra nada: Badge nao e Radix, nao ha onClick no elemento pai, ConfirmDialog usa Radix AlertDialog (src/components/ConfirmDialog.tsx:1-27) e /manager existe (src/App.tsx:232, requiredRole="manager"), logo o texto do toast e factual.

</details>

### 4. Limpar cache e sessao em todas as abas ao trocar/encerrar a conta

- **Impacto:** alto · **Esforço:** S · **Checagem:** checado
- **Onde:** `src/hooks/useAuth.tsx:38` · multi-aba: logout e troca de conta

**Como está hoje**

```
useAuth.tsx:38-45 o onAuthStateChange so faz setSession/setUser; useAuth.tsx:114-124 o signOut faz `window.location.href = "/auth"` (so a aba que clicou). `grep 'queryClient.clear\|\.clear()' useAuth.tsx Providers.tsx`: nada. O QueryClient e unico (Providers.tsx:18) com gcTime 30 min (:22). supabase client usa `storage: localStorage` (client.ts:13), logo outras abas recebem SIGNED_OUT/SIGNED_IN via evento storage, mas o cache de React Query e o formulario aberto permanecem.
```

**Proposta.** No handler: se `_event === 'SIGNED_OUT'` ou o user.id mudou, chamar queryClient.clear() (e limpar historico de busca/tour por usuario) e mostrar na outra aba um aviso 'Sessao encerrada em outra aba' com botao Entrar, guardando rota atual em `?redirect=` (ProtectedRoute.tsx:65 ja faz). Se outra conta entrar na aba B, a aba A deve recarregar para o novo usuario, nunca exibir saldo/historico da conta anterior. Caso de borda: dado nao salvo no formulario -> tratar com a proposta de rascunho.

AJUSTE DA REVISAO: Aceitar o fix, mas reenquadrar e enxugar:

1. Trocar o título/subcategoria: não é "multi-aba", é **troca de conta no mesmo navegador** (mesma aba inclusive). O bug raiz é `src/hooks/useProfiles.ts:14` (`current()` sem `user.id`) e irmãos (`["profiles","list"]`, `shopKeys.all`, `["goals"]`, `["checkins"]` — nenhum carrega o id do usuário). Corrigir as ~300 chaves é L; limpar o cache na transição de identidade é S e cobre todas.

2. Escopo do PR (S, ~15 linhas, só `useAuth.tsx`): no `onAuthStateChange` (`useAuth.tsx:38-46`), guardar o id anterior num `useRef` inicializado pelo `getSession()` de `:29-35`, e quando `prev !== null && prev !== novoId` (cobre SIGNED_OUT e troca de conta) chamar `queryClient.clear()` e `localStorage.removeItem("global-search-history")`. `clear()` é síncrono — não cai na armadilha de chamar API do Supabase dentro do callback.

3. Corrigir o snippet do `exemplo_pratico`: `s?.user.id !== prevId.current` dispara `clear()` em todo boot, porque no `INITIAL_SESSION` sem sessão o lado esquerdo é `undefined` e `prevId.current` é `null` (`undefined !== null` é verdadeiro), varrendo as queries do primeiro render. Comparar com `?? null` e ignorar a primeira notificação.

4. Cortar do escopo: o modal "Sessão encerrada em outra aba" com botão Entrar (conflita com o redirect de `ProtectedRoute.tsx:64-66` — se quiser avisar, use o `Sonner` já montado em `Providers.tsx:53`, não um Dialog do Radix), o `window.location.reload()` da aba A (o `SIGNED_IN` chega nas duas abas; sem guarda vira loop, e o `clear()` + refetch já traz o usuário certo) e a dependência da "proposta de rascunho". O `?redirect=` não precisa de nada: já existe em `ProtectedRoute.tsx:66`.

5. Aceite realista, sem "dois providers com o mesmo storage": teste de unidade do handler — monta o `AuthProvider` com `onAuthStateChange` mockado, semeia `queryClient.setQueryData(["profiles","current"], {coins: 999})`, emite `SIGNED_OUT` e depois `SIGNED_IN` com outro `user.id`, e afirma `queryClient.getQueryData(["profiles","current"]) === undefined` e `localStorage.getItem("global-search-history") === null`.

**Exemplo prático.**

Duas abas abertas; na aba B o usuario sai e outra pessoa (gestor) entra no mesmo PC. A aba A (colaborador) hoje pode continuar mostrando cache do colaborador ate o gcTime e, em queries sem user.id na chave, dados cruzados; apos o fix A recarrega como o gestor.
```ts
supabase.auth.onAuthStateChange((evt,s)=>{ if(evt==='SIGNED_OUT'|| s?.user.id!==prevId.current) queryClient.clear(); ... })
```

**Benefícios.** Negocio: evita vazamento de saldo/dados entre contas em computadores compartilhados (risco LGPD). Usuario: sessao previsivel em varias abas.

**Referência.** OWASP Session Management Cheat Sheet (logout deve invalidar todas as sessoes de cliente) https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html ; TanStack Query, queryClient.clear https://tanstack.com/query/v5/docs/reference/QueryClient

**Aceite.** Teste de integracao: dois providers com o mesmo storage; SIGNED_OUT em um limpa o cache do outro; trocar de conta nao exibe coins da conta anterior.

<details><summary>Checagem do estado atual</summary>

Li tudo hoje; as 7 afirmações ancoradas conferem, e o furo é maior do que a proposta diz.

(a) Confere. `src/hooks/useAuth.tsx:38-46` — `onAuthStateChange((_event, session) => { ... setSession(session); setUser(session?.user ?? null); setLoading(false); })`: o `_event` é ignorado, nunca lido. `src/hooks/useAuth.tsx:116-118` — `await supabase.auth.signOut(); window.location.href = "/auth";` com o comentário "Clear local state if needed (most is handled by onAuthStateChange)" — ou seja, o próprio código assume limpeza que não existe. `src/components/Providers.tsx:18-26` — um único `new QueryClient` com `staleTime: 1000*60*5` (:21), `gcTime: 1000*60*30` (:22) e `refetchOnWindowFocus: false` (:23). `src/integrations/supabase/client.ts:13` — `storage: localStorage`. `src/components/ProtectedRoute.tsx:65-66` — `const currentPath = window.location.pathname + window.location.search;` + `<Navigate to={`${redirectTo}?redirect=${encodeURIComponent(currentPath)}`} replace />`.

(b) NÃO está resolvido em lugar nenhum. `grep -rn "onAuthStateChange|SIGNED_OUT|SIGNED_IN" src` devolve só 2 linhas, ambas em `useAuth.tsx` (:38 e o comentário :117) — nenhum outro listener, nenhum tratamento de `SIGNED_OUT`. `grep -rn "queryClient.clear|removeQueries|resetQueries" src` não acha nada em código de produção (só `.clear()` de Map/localStorage em `src/test/*`). Nem shadcn/Radix nem TanStack fazem isso sozinhos.

(c) Impacto NÃO está inflado — está subestimado, e por um motivo que a proposta errou de diagnóstico: o vazamento não depende de multi-aba. `src/hooks/useProfiles.ts:14` — `current: () => [...profileKeys.all, "current"]`, com `all: ["profiles"]` (:8). `src/hooks/useProfiles.ts:37-44` — `useCurrentProfile()` usa `queryKey: profileKeys.current()` (sem `user.id`) e `queryFn: () => profilesService.getById(user?.id || "")`. Logo a chave `["profiles","current"]` é a MESMA para qualquer conta. Esse dado é saldo: `src/services/profilesService.ts:53-54` — `PROFILE_SAFE_COLUMNS = "id, display_name, avatar_url, level, xp, coins, streak, ..."`, e `src/components/sidebar/SidebarUserStats.tsx:14-23` lê `const { data: profile } = useCurrentProfile()` e exibe `displayName`, `level`, `xp`, `coins`. Consumidores confirmados em `MobileDrawer.tsx:67`, `RewardsShop.tsx:52`, `StatsGrid.tsx:242`, `SidebarUserStats.tsx:14`. Com `staleTime` 5 min e `refetchOnWindowFocus: false`, trocar de conta na MESMA aba já serve nome/coins/level do usuário anterior do cache, sem refetch. Pior direção: `useProfiles()` (`useProfiles.ts:46-51`, chave `["profiles","list"]`) é o diretório inteiro — admin sai, colaborador entra no mesmo PC e a aba serve o diretório carregado pelo admin. Além do React Query, há vazamento permanente em disco: `src/components/search/searchUtils.ts:9` — `const RECENT_SEARCHES_KEY = "global-search-history"`, chave global (não por usuário), e o histórico guarda entradas `type: "user"` (`searchUtils.ts:3`), isto é, nomes de pessoas pesquisadas pela conta anterior, sem expiração.

(d) A proposta não quebra rota nem atalho, mas dois pedaços dela conflitam com o que existe: (1) `AuthProvider` está DENTRO do `QueryClientProvider` (`Providers.tsx:40` envolve `:46`), então `useQueryClient()` no handler funciona — ok; (2) o "aviso 'Sessão encerrada em outra aba' com botão Entrar" briga com `ProtectedRoute.tsx:64-66`, que ao ficar sem `user` navega na hora para `/auth?redirect=...` — o modal monta e desmonta no mesmo frame, ou aparece em cima do formulário de login. (3) O mecanismo citado está errado: `@supabase/auth-js` 2.119.0 não usa evento `storage`; a propagação entre abas é `BroadcastChannel` (`node_modules/@supabase/auth-js/dist/main/GoTrueClient.js:270-291`, `new globalThis.BroadcastChannel(this.storageKey)` + `_notifyAllSubscribers(event.data.event, event.data.session, false)`), e o único listener de janela é `visibilitychange` (:4803). O efeito final é o mesmo (as outras abas recebem SIGNED_OUT/SIGNED_IN no `onAuthStateChange`), mas quem escrever o fix em cima de "evento storage" vai testar a coisa errada.

</details>

### 5. Hook unico `useOverlayHistory` para Dialog/Sheet/Drawer/overlays (Voltar do sistema fecha o overlay primeiro)

- **Impacto:** alto · **Esforço:** M · **Checagem:** checado
- **Onde:** `src/components/ui/dialog.tsx:45` · Voltar dentro de Dialog/Sheet/Drawer e botao do sistema (Android)

**Como está hoje**

```
Nenhum overlay registra entrada de history: busca `rg "pushState|popstate|useBlocker" src` so retorna beforeunload em useUnsavedChanges.ts e useNavigationHelpers.ts:44. Overlays por useState: ModuleViewer via TrailDetail.tsx:131 `showViewer` + 521-531; Shop Dialog Shop.tsx:195 `open={!!selectedReward}`; MobileBottomNav.tsx:41 `showMore` (fecha so ao mudar pathname, 46-48); MobileDrawer.tsx:111 `<Drawer open={open}>`; NotificationCenter.tsx:214 Popover; GlobalSearch.tsx:153 CommandDialog; ui/dialog.tsx e ui/sheet.tsx (primitivos Radix sem history).
```

**Proposta.** Criar hook `useOverlayHistory(open, onClose)`: ao abrir faz `history.pushState({overlay:id}, '')` (ou navigate com state), ao receber popstate com overlay ativo chama onClose e consome a entrada; ao fechar por X/ESC/clique fora faz `history.back()` apenas se a entrada ainda e a do overlay (evita entrada orfa). Aplicar nos wrappers ui/dialog, ui/sheet, ui/drawer e nos overlays customizados (ModuleViewer, bottom sheet 'Mais'). Cuidado: com BrowserRouter (App.tsx:319) usar `navigate(location, {state:{overlay:true}})` ou a History API crua; PageTransition/AnimatePresence nao deve disparar nova animacao quando so muda state. Overlay empilhado: contar profundidade; cada um fecha em ordem.

AJUSTE DA REVISAO: A proposta está certa no problema e ERRADA na implementação. O código de exemplo quebra o router. Correções obrigatórias:

1. **Versão do router está errada na premissa.** package.json:98 é `"react-router-dom": "^7.18.6"` (instalado: react-router 7.18.5), não v6. O history do router guarda `{usr, key, idx}` e lê `state.idx` em `getIndex()` — node_modules/react-router/dist/development/chunk-6KYCQHYJ.mjs:290-292 `let state = globalHistory.state || { idx: null }; return state.idx;`. Um `history.pushState({overlay:true}, '')` cru **apaga idx e key**: o `push()` seguinte faz `index = getIndex() + 1` → NaN (mesmo arquivo, L303-306) e `handlePop` entrega `delta` NaN (L294-301). Corrompe o bookkeeping do router pelo resto da sessão (afeta `navigate(-1)` do useSwipeBack, `location.key`, scroll restoration). Nunca use pushState cru: use `navigate(location.pathname + location.search, { state: { ...location.state, overlay: id } })`, ou, se insistir na History API, `history.pushState({ ...history.state, usr: { ...history.state?.usr, overlay: id } }, '')`.

2. **O cleanup com `history.back()` desfaz navegação legítima.** Ele roda também quando o overlay desmonta por troca de rota — ex.: um botão que fecha o overlay e chama `navigate(...)` (padrão já presente em Shop.tsx:111 `onClick={() => navigate('/estatisticas')}`) teria a navegação revertida. Separe "fechou overlay" de "saiu da rota": só dê back se o pathname ainda é o mesmo de quando abriu.

3. **O dep array floda o history.** `[open, onClose]` com `onClose` inline — e é exatamente o que os call sites passam: TrailDetail.tsx:530 `onClose={() => setShowViewer(false)}` e Shop.tsx:195 `onOpenChange={() => {...}}` — re-roda o efeito a cada render e empilha um pushState por render. Guarde `onClose` em ref e use deps `[open]`.

4. **Mova a âncora e trate o não controlado.** Integre em dialog.tsx:7 / sheet.tsx:8 / drawer.tsx:6 (os Root), não em DialogContent. 68 arquivos usam `<Dialog open=` (controlado), mas **38 arquivos usam `<DialogTrigger`** (não controlado, sem prop `open`): o wrapper tem de espelhar o estado via `onOpenChange`/`defaultOpen`, não só ler `open`.

5. **Falta `src/components/ui/alert-dialog.tsx` no escopo** — primitivo separado, 14 arquivos com `<AlertDialog`. É onde estão as confirmações destrutivas; ficar de fora deixa o comportamento inconsistente.

6. **Tire o Popover do escopo.** NotificationCenter.tsx:214 é Popover non-modal; criar entrada de history para ele não é o padrão M3 citado e polui o histórico a cada clique no badge.

7. **Medo infundado — pode remover do plano:** PageTransition/AnimatePresence NÃO reanima. src/App.tsx:221-222 é `<AnimatePresence mode="wait"><Routes location={location} key={location.pathname}>` — a key é só o pathname, então mudar apenas `state` com o mesmo pathname não remonta nada. Idem MobileBottomNav (reset do showMore depende de `location.pathname`, mobile/MobileBottomNav.tsx:45-48) e `useScrollRestoration` (deps `[location.pathname]`, useNavigationHelpers.ts:50).

Esforço continua M (3 roots + alert-dialog + ModuleViewer + bottom sheet "Mais"), mas o risco está no item 1, não no volume: sem preservar `usr/key/idx` isto vira bug sistêmico de navegação pior que o problema original.

**Exemplo prático.**

Colaborador no Android abre o Dialog 'Confirmar Resgate' na Loja e aperta o botao Voltar do sistema: hoje sai da Loja inteira (Dialog some junto, ninguem confirma nada); esperado: so o Dialog fecha, a Loja permanece.
```ts
export function useOverlayHistory(open:boolean, onClose:()=>void){
  useEffect(()=>{ if(!open) return;
    history.pushState({ overlay:true }, '');
    const onPop=()=>onClose();
    addEventListener('popstate', onPop);
    return ()=>{ removeEventListener('popstate', onPop); if(history.state?.overlay) history.back(); };
  },[open,onClose]);
}
```

**Benefícios.** No celular o Voltar passa a se comportar como app nativo; elimina saida acidental de checkout, trilha e menus; reduz abandono de resgate e de modulo.

**Referência.** Material Design 3, Back navigation / predictive back: https://developer.android.com/guide/navigation/custom-back ; WAI-ARIA APG Dialog (Modal): https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/

**Aceite.** Teste e2e Playwright mobile: abrir dialog de resgate, `page.goBack()` -> dialog fechado e URL ainda /loja; abrir ModuleViewer, goBack -> viewer fechado e URL /trails/:id. Contagem de entradas de history identica antes/depois de abrir e fechar por X.

<details><summary>Checagem do estado atual</summary>

O diagnóstico central confere: nenhum overlay registra entrada de history. `rg -n "pushState|popstate|useBlocker|history\.back|replaceState" src` retorna só 2 linhas, nenhuma de overlay: src/pages/NotFound.tsx:72 `onClick={() => window.history.back()}` e src/pages/Auth.tsx:94 `window.history.replaceState({}, document.title, window.location.pathname);`. Zero `popstate` em src.

Overlays por useState confirmados: src/pages/TrailDetail.tsx:131 `const [showViewer, setShowViewer] = useState(false);` e bloco 522-533 `<AnimatePresence>{showViewer && activeModule && (... <ModuleViewer ... onClose={() => setShowViewer(false)} />` (a proposta diz 521-531, é 522-533); src/pages/Shop.tsx:195 `<Dialog open={!!selectedReward} onOpenChange={() => { setSelectedReward(null); ... }}>`; src/components/MobileDrawer.tsx:111 `<Drawer open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>`; src/components/NotificationCenter.tsx:214 `<Popover open={open} onOpenChange={setOpen}>`; src/components/GlobalSearch.tsx:153 `<CommandDialog open={open} onOpenChange={setOpen}>`. Rotas do aceite conferem: src/App.tsx:244 `/loja` e src/App.tsx:238 `/trails/:id`.

ERROS FACTUAIS na proposta (não derrubam a conclusão, mostram descuido):
1. Caminho errado: MobileBottomNav está em src/components/mobile/MobileBottomNav.tsx (`src/components/MobileBottomNav.tsx` não existe). `const [showMore, setShowMore] = useState(false);` na L41 e o reset em L45-48 `useEffect(() => { setShowMore(false); }, [location.pathname]);` — valores conferem, pasta não.
2. O rg citado não retorna o que a proposta diz: src/hooks/useUnsavedChanges.ts usa `useBeforeUnload` (L2 `import { useBeforeUnload } from "react-router-dom";`), que não casa com o padrão `pushState|popstate|useBlocker`. src/hooks/useNavigationHelpers.ts:44 é `window.addEventListener("beforeunload", saveScroll);` — existe, mas também não casa com aquele rg.
3. Linha-âncora errada: src/components/ui/dialog.tsx:45 é o botão X (`<DialogPrimitive.Close className="absolute right-4 top-4 ...">`), dentro de `DialogContent`. `DialogContent` não recebe `open` nem `onOpenChange` e só monta quando aberto — o hook não pode morar ali. O ponto de integração é dialog.tsx:7 `const Dialog = DialogPrimitive.Root;` (igual em sheet.tsx:8 `const Sheet = SheetPrimitive.Root;` e drawer.tsx:6 `const Drawer = ({ shouldScaleBackground = true, ...props })`).

(b) NÃO está resolvido em nenhum lugar: Radix/vaul tratam só ESC e click-outside. src/hooks/useSwipeBack.ts piora — `navigate(-1)` no handleTouchEnd, gesto de borda esquerda, sem saber de overlay: com overlay aberto o swipe sai da página. src/hooks/usePushHistory.ts é histórico de push notification (`pushHistoryService.listMine`), nada a ver.

(c) Impacto alto, mas o exemplo escolhido é o mais fraco: o Dialog da Loja é confirmação descartável. O caro é ModuleViewer (TrailDetail.tsx:522) em PWA standalone. Nenhum overlay tem formulário longo não salvo, então é fricção/abandono, não perda de dado — "reduz abandono" não tem métrica no repo.

</details>

### 6. Compactar o cabecalho de pagina no celular (hoje ate 3 barras fixas empilhadas)

- **Impacto:** alto · **Esforço:** M · **Checagem:** checado
- **Onde:** `src/components/navigation/PageShell.tsx:89` · header de pagina mobile

**Como está hoje**

```
No celular uma pagina PageShell empilha: MobileHeader `sticky top-0 z-40` (MobileHeader.tsx:46, h-14), o header do PageShell `px-6 md:px-12 pt-8 pb-8 ... sticky top-0 z-20` com h1 `text-3xl` (PageShell.tsx:89,111) e, em Attendance.tsx:164-170, ainda MobilePageLayout (mobile/MobilePageLayout.tsx:112 `sticky top-0 z-40`, com seu proprio botao Voltar :131). PageShell.tsx:102 imprime acima do titulo `Visualizando {title}` (text-[10px] uppercase) e :125 (so lg) um selo fixo 'Protocolo de Treinamento Elite' em TODAS as paginas, inclusive Admin e Ponto.
```

**Proposta.** No mobile: remover o header sticky do shell (somente MobileHeader fica fixo; o titulo grande rola com o conteudo e vira titulo no MobileHeader ao rolar, padrao 'large title'); padding vertical py-4; remover 'Visualizando {title}' e o selo 'Protocolo de Treinamento Elite' (copy decorativa, repete titulo e nao se aplica a Ponto/Admin/Loja). Paginas que usam MobilePageLayout deixam de ser embrulhadas pelo shell com header (hideHeader) ou migram para o shell. Caso de borda: z-index (z-20 vs z-40) faz o header do shell ficar parcialmente escondido sob o MobileHeader.

AJUSTE DA REVISAO: Proposta aceita na causa raiz, com 4 correções técnicas:

1. NÃO remover o bloco de título no mobile — só tirar o `sticky top-0 z-20` (e reduzir `pt-8 pb-8` → `py-4`) quando `isMobile`. Motivo: 38 páginas passam `subtitle=` e o MobileHeader não mostra subtítulo (`MobileHeader.tsx:66-78`). Deletar o header mobile apaga subtítulo e ícone de 38 telas.

2. O "large title que vira título da nav ao rolar" NÃO precisa ser implementado: `PageShell.tsx:85` já passa `title` ao MobileHeader e `MobileHeader.tsx:75-77` já o renderiza sempre (`{title || "Task Gifts"}`). Basta remover o sticky do shell. Isso derruba o esforço da parte principal para quase S.

3. O selo "Protocolo de Treinamento Elite" (`PageShell.tsx:122-127`) é `hidden lg:flex` → não ganha nenhum pixel no celular. Mantenha a remoção (copy errada em Admin/Ponto/Loja), mas como item de desktop/consistência, não como ganho de dobra mobile. Idem: o aceite "/leagues mostra 3 barras" está errado — /leagues e /loja têm 2 sticky (`Leagues.tsx:12` tem import morto de MobilePageLayout; `Shop.tsx:62` só usa PageShell). Reescreva o aceite: "/ponto (3 sticky hoje) passa a 1; /loja e /leagues passam de 2 para 1".

4. Amplie o escopo do `hideHeader` de 1 para 16 páginas: `src/pages/{ContinuousEngagement,SocialFeed,Attendance,PersonalStats,ActionPlans,Announcements,Surveys,ClimateDiagnostics,Profile,Checkins,OpinionChannel,Nr1Risks,ClimateSurveys,ClimateSurveyAdmin,DailyQuiz}.tsx` (+ apagar o import morto em Leagues.tsx:12). A prop já existe (`PageShell.tsx:34,58`), sem API nova. E no mesmo PR resolva o bug que a proposta não viu: `MobileBottomNav` renderizado duas vezes (`App.tsx:201` + `MobilePageLayout.tsx:198`), ambos `fixed bottom-0` — nav duplicada come mais tela que o topo e tem a mesma causa (duplo wrapper). Opcional de diff zero-churn: remover a prop morta `headerGradient` do PageShell (nenhum chamador em src/pages).

**Exemplo prático.**

Colaborador abre /ponto no iPhone SE (667px): barra do app 56px + bloco de titulo ~150px + (MobilePageLayout) outra barra: ~35% da tela sem conteudo. Depois: 56px de barra + titulo que rola.

**Benefícios.** Mais conteudo acima da dobra no celular (perfil principal), menos ruido de copy, sem sobreposicao de sticky.

**Referência.** Apple HIG Navigation bars (large titles) https://developer.apple.com/design/human-interface-guidelines/navigation-bars ; Material Design 3 Top app bar https://m3.material.io/components/top-app-bar/overview

**Aceite.** Em 375x667 a primeira dobra de /ponto, /loja e /leagues mostra conteudo util; so um elemento sticky no topo; copy 'Protocolo de Treinamento Elite' removida.

<details><summary>Checagem do estado atual</summary>

Tudo que a proposta descreve existe hoje, conferido linha por linha (HEAD local = b214547; o commit 6bde6fc citado no contexto não é o HEAD desta cópia).

1) MobileHeader fixo: `src/components/MobileHeader.tsx:45-52` → `"sticky top-0 z-40 w-full"`, `bg-background/80 backdrop-blur-xl` e `<div className="flex h-14 items-center justify-between px-4">`. Confere (z-40, h-14).

2) Header do PageShell: `src/components/navigation/PageShell.tsx:88-91` → `"px-6 md:px-12 pt-8 pb-8 border-b border-border/30 mb-8 sticky top-0 z-20 transition-all duration-500 shadow-xl shadow-black/5"`; h1 em `:111` → `"text-3xl md:text-5xl font-black ..."`. Confere literalmente. E `PageShell.tsx:85` renderiza o MobileHeader logo antes: `{isMobile && !hideHeader && <MobileHeader title={title} />}` — ou seja, os dois sticky `top-0` são irmãos no mesmo container, o de z-20 depois do de z-40 → ao rolar, o bloco de título desliza POR BAIXO da barra do app. O caso de borda descrito é real.

3) Copy: `PageShell.tsx:100-104` → `{isMobile && !hideBreadcrumbs && (<span className="text-[10px] uppercase tracking-[0.2em] ...">Visualizando {title}</span>)}`. E `PageShell.tsx:122-127` → `<div className="hidden lg:flex ...">` com `Protocolo de Treinamento Elite`. Confere — mas ATENÇÃO: o selo é `hidden lg:flex`, portanto **não ocupa um pixel no celular**; é poluição de desktop, não ganho de dobra mobile. Só aparece nesses 2 lugares no repo (grep em src/tests/.storybook: nenhum teste/story depende dessas strings).

4) Tripla barra em /ponto: `src/pages/Attendance.tsx:164` `<PageShell title="Ponto">`, `:167` `<MobilePageLayout title="Controle de Ponto" icon={Clock} backPath="/" subtitle=...>`; e `src/components/mobile/MobilePageLayout.tsx:110-113` → `"sticky top-0 z-40 transition-all duration-300"` com `<div className="flex items-center justify-between h-16 px-4 gap-2">` (h-16, não h-14) e botão Voltar próprio em `:125-133` (`aria-label="Voltar"`). Confere. Em /ponto o usuário vê 3 títulos ("Ponto" no MobileHeader, "Ponto" no h1 do shell, "Controle de Ponto" no MobilePageLayout).

FATOS QUE A PROPOSTA NÃO VIU (mudam escopo e esforço):
- O problema não é só Attendance: 16 páginas embrulham PageShell E MobilePageLayout — `src/pages/{ContinuousEngagement,SocialFeed,Attendance,PersonalStats,ActionPlans,Announcements,Surveys,ClimateDiagnostics,Profile,Checkins,OpinionChannel,Nr1Risks,ClimateSurveys,ClimateSurveyAdmin,Leagues,DailyQuiz}.tsx`. (Em `src/pages/Leagues.tsx:12` o import de MobilePageLayout é morto — não há uso no arquivo; logo /leagues tem 2 sticky, não 3, e o aceite da proposta está errado nesse ponto.)
- `MobileBottomNav` é renderizado DUAS vezes nessas páginas: `src/App.tsx:201` `{!hideBottomNav && <MobileBottomNav />}` e `src/components/mobile/MobilePageLayout.tsx:198` `{!hideBottomNav && <MobileBottomNav />}`, ambos `fixed bottom-0` (`MobileBottomNav.tsx:168`). Duplicação de nav fixa é pior que a sobreposição do topo e está na mesma causa raiz (duplo wrapper).
- `src/pages/Shop.tsx:62-66` usa só PageShell (title/subtitle/icon) — em /loja são 2 sticky, não 3.

(b) Já resolvido? Não, mas o mecanismo existe: `PageShell.tsx:34` `hideHeader?: boolean` e `:58` default false — e o único chamador é `src/pages/Index.tsx:105-106` (`hideBreadcrumbs` + `hideHeader`). Nenhuma das 16 páginas duplicadas usa. Nada no shadcn/Radix cobre isso (o header do PageShell é `<header>` puro, sem Dialog/Sheet/Drawer envolvido).

(d) Quebraria algo? Risco real e não citado: 38 arquivos em src/pages passam `subtitle=` para PageShell; se o header mobile for "removido" em vez de "desticado", essas 38 páginas perdem o subtítulo no celular (o MobileHeader só mostra título — `MobileHeader.tsx:66-78`). Sem risco de Radix/a11y: não há focus trap nem primitivo Radix no header; `main tabIndex={-1}` (`PageShell.tsx:134`) e `useScrollRestoration()` (`:64`) não dependem do sticky; nenhuma rota/atalho referencia o header. Remover "Visualizando {title}" tira o ÚNICO substituto de breadcrumb no mobile (GlobalBreadcrumbs é `!isMobile`, `:99`), mas o contexto de volta já existe em `MobileHeader.tsx:53-54` (MobileBackButton), então não é regressão de acessibilidade. `headerGradient` do PageShell é prop morta: zero chamadores em src/pages.

</details>

### 7. Card de recompensa: CTA e motivo de bloqueio legiveis (saldo insuficiente/sem estoque)

- **Impacto:** alto · **Esforço:** M · **Checagem:** checado
- **Onde:** `src/components/shop/RewardCard.tsx:164` · acao primaria e estado desabilitado no resgate

**Como está hoje**

```
src/components/shop/RewardCard.tsx:175-176 botao desabilitado `bg-zinc-800 text-zinc-500` (3,08:1) com `text-[10px]` (:171 `text-[10px]`), rotulo 'Locked'; :164 aviso 'Saldo Insuficiente' em `text-[8px] text-red-500 bg-red-500/10` posicionado `absolute -top-8` (flutuando fora do fluxo, 8px). Bot-ao tambem tem `uppercase tracking-[0.3em]`. O motivo do bloqueio e a informacao mais importante para quem nao consegue resgatar e esta no menor texto do card.
```

**Proposta.** Mover o motivo para texto em fluxo, 12-14px, abaixo do preco: 'Faltam 350 moedas' (calculo: price - saldo) com barra de progresso do saldo ate o preco, em cor de texto com 4,5:1 e icone. Botao desabilitado mantem rotulo 'Resgatar' (nao 'Locked'), usa `aria-disabled` + `aria-describedby` para o motivo, nunca so opacidade. Sem estoque: badge 'Sem estoque' + botao 'Avisar quando voltar' se existir fluxo. Caso de borda: saldo carregando (skeleton, nao 'insuficiente'); preco 0.

AJUSTE DA REVISAO: Quatro correções técnicas na proposta:

1. O skeleton de saldo NÃO cabe só no card. `RewardCard` só recebe `userCoins: number` (`RewardCard.tsx:11-16`) e `Shop.tsx:45` já colapsou `undefined` em `0`. É preciso prop nova (ex. `coinsLoading?: boolean`) e passar o `isLoading` de `useProfile` em `Shop.tsx:29` (hoje descartado) para `Shop.tsx:173`. Sem isso o "Faltam 1.200 moedas" vai aparecer, errado, em todo card durante o carregamento — hoje o bug já existe como "Locked" e a proposta o tornaria mais explícito.

2. Trocar `disabled` por `aria-disabled` (`RewardCard.tsx:172`) tem efeito colateral no `Button`: perdendo `disabled`, `handleClick` (`src/components/ui/button.tsx:64-86`) passa a rodar e disparar `triggerHaptic("light")` + `playSound("click")` ANTES de chamar `onClick`, ou seja, um card bloqueado vibra e toca som. Guardar dentro do `onClick` do card não evita isso. Melhor: manter `disabled` real para `isPurchasing` e, para saldo/estoque, usar `aria-disabled` + `onClick` guardado e aceitar som/haptic, ou passar `sound="error" haptic="none"`.

3. Com `aria-disabled` o `disabled:opacity-50` deixa de valer, mas `bg-zinc-800 text-zinc-500` (`:175-176`) ainda dá ~3,1:1. Para bater 4,5:1 o próprio par de classes tem de mudar (ex. `text-zinc-300` sobre `bg-zinc-800`), não só o rótulo.

4. "badge 'Sem estoque'" já existe: `RewardCard.tsx:63-69` renderiza `ESGOTADO` quando `reward.stock === 0`. Não adicione outro — corrija o tamanho desse (`text-[8px]`, `:65`). E "Avisar quando voltar" deve sair da proposta: não há fluxo de waitlist/restock em `src/` nem em `supabase/functions` (busca por `waitlist|notify_when|restock` não retorna nada), logo exigiria tabela + RLS + edge function, o que estoura o esforço M.

Ponto de atenção adicional: o cálculo `price - saldo` ignora o desconto de flash sale, que existe em `Shop.tsx:34,120` (`flashSalePrice`) e nunca é passado ao card — o "Faltam X" pode contradizer o preço promocional mostrado em `FlashSalesBanner`. Como o card já exibe só `reward.price_coins` (`:157`), o número fica coerente com o card, mas não com a promoção; se for resolver, é outra tarefa.

Oportunidade de diff mínimo que a proposta não cita: o aviso em `absolute -top-8` (`:164`) com gap de 12px do `space-y-3` (`:146`) é renderizado sobre a caixa de preço (`:149-159`) — tirá-lo do `absolute` resolve sobreposição e legibilidade no mesmo patch. O rótulo também corrige a mistura de idiomas ("Locked"/"Out of Stock"/"Processing..."/"Acquire Module", `:184`) num produto PT-BR.

**Exemplo prático.**

Loja -> card de R$ 1.200 moedas com saldo 850: abaixo do preco aparece 'Faltam 350 moedas' + mini-barra 71%; botao cinza 'Resgatar' com aria-describedby apontando para a frase.
<p id={`why-${id}`} className="text-xs text-muted-foreground">Faltam {missing} moedas</p>
<Button aria-disabled aria-describedby={`why-${id}`} onClick={blockIfDisabled}>Resgatar</Button>

**Benefícios.** Transforma bloqueio em meta (engajamento: colaborador sabe quanto falta); menos suporte; acessivel a leitor de tela.

**Referência.** NN/g Disabled buttons: https://www.nngroup.com/articles/disabled-buttons/ · WCAG 2.2 SC 3.3.1 Error Identification: https://www.w3.org/WAI/WCAG22/Understanding/error-identification.html

**Aceite.** Card sem estoque/saldo mostra motivo em >=12px com contraste >=4,5; teste de componente: botao tem aria-describedby quando bloqueado; sem texto <12px no card.

<details><summary>Checagem do estado atual</summary>

Confere, com dois reparos de fato. (1) O que a proposta descreve existe hoje: `src/components/shop/RewardCard.tsx:164-167` → `<div className="absolute -top-8 left-0 right-0 flex justify-center">` + `<span className="text-[8px] font-black text-red-500 uppercase tracking-widest bg-red-500/10 ...">Saldo Insuficiente</span>`; `:175-176` → `!inStock ? "bg-zinc-800 text-zinc-500 cursor-not-allowed" : !canAfford ? "bg-zinc-800 text-zinc-500 border border-white/5"`; `:184` → `{!inStock ? "Out of Stock" : !canAfford ? "Locked" : isPurchasing ? "Processing..." : "Acquire Module"}`. (2) A linha do `text-[10px] uppercase tracking-[0.3em]` é a **:174** (`"w-full h-14 rounded-2xl font-black uppercase tracking-[0.3em] text-[10px] shadow-2xl ..."`), não :171 (:171 é `onClick={() => onPurchase(reward)}`). (3) O contraste alegado (3,08:1) está SUBESTIMADO: o botão usa a variante default do `Button`, cujo base class inclui `disabled:pointer-events-none disabled:opacity-50` (`src/components/ui/button.tsx:10`) e o componente aplica `disabled={disabled || loading}` (`button.tsx:92`). Com `disabled` ligado (`RewardCard.tsx:172`), zinc-500 sobre zinc-800 a 50% de opacidade sobre o card `bg-[#0d0e14]` (`:42`) cai para ~1,7:1 — pior que o descrito. Não está resolvido em outro lugar: o único "faltam X moedas" do fluxo de moedas está em `src/components/auction/BidDialog.tsx:38` (leilão) e o saldo pós-compra só aparece no diálogo de confirmação (`src/pages/Shop.tsx:242`); o card é o único componente de resgate e é renderizado em `src/pages/Shop.tsx:173`, rota registrada em `src/App.tsx:244` (`/loja`). Nada de Radix é quebrado: o `Button` é um `<button>` nativo (Slot só com `asChild`, `button.tsx:58-61`), não primitivo Radix; nenhuma rota ou atalho depende desse componente. O agravante que justifica impacto alto não é estético: `src/pages/Shop.tsx:29,45` → `const { data: profile } = useProfile(...)` e `const userCoins = profile?.coins ?? 0`, sem usar `isLoading` do perfil (o `isLoading` de `:30` é só de `useShopRewards`), então na janela em que as recompensas chegam antes do perfil TODOS os cards exibem "Locked"/"Saldo Insuficiente" com saldo falso 0.

</details>

### 8. Fazer o QuestBuilder abrir rascunho e quest existente via ?edit=

- **Impacto:** alto · **Esforço:** M · **Checagem:** checado
- **Onde:** `src/pages/QuestBuilder.tsx:22` · salvar e retomar (rascunho)

**Como está hoje**

```
QuestCard.tsx:86 `<DropdownMenuItem onClick={() => navigate(`/quest-builder?edit=${quest.id}`)}>` (Editar Quest). Em src/pages/QuestBuilder.tsx grep por `searchParams|useSearchParams|edit` retorna so a linha 71: `description: status === "active" ? ... : "Você pode continuar editando."`. O handleSave (48-72) so faz `.insert(` em custom_quests (54) e quest_steps (64); nao existe update nem carga por id. Rota unica: App.tsx:233 `/quest-builder`.
```

**Proposta.** Ler `edit` com useSearchParams; se existir, buscar custom_quests + quest_steps do id (checando created_by/role manager), preencher os 15 useState (26-41) e trocar o insert por update + reconciliacao dos passos (delete/insert dos steps em uma RPC). Titulo da pagina passa a 'Editar Quest'. Caso de borda: id inexistente ou de outro gestor -> estado de erro com botao 'Voltar para quests' (nao formulario vazio); quest ja com participantes -> bloquear edicao de recompensas ou avisar. Botao 'Salvar rascunho' passa a manter o usuario na pagina (hoje redireciona em 1500ms, linha 72).

AJUSTE DA REVISAO: Mantenha a proposta, com 4 correções técnicas:

1. NÃO crie `useQuestForEdit` nem RPC. Use o que já existe e está sem uso: `useQuest(editId)` (src/hooks/useQuests.ts:27-33, já traz `quest_steps(*)` via questsService.ts:46-55) e `useUpdateQuest()` (useQuests.ts:111-147), que já faz delete+insert dos passos e invalida o cache. O diff fica contido em src/pages/QuestBuilder.tsx; trocar os `supabase.from(...).insert` das linhas 55 e 64 por `useCreateQuest()`/`useUpdateQuest()` alinha a página ao resto do app.

2. Checagem de dono no cliente é obrigatória, e não é a que a proposta descreve. A RLS de produção permite SELECT de QUALQUER quest ativa por qualquer usuário (migration 20261228140000_congela_rls_e_grants_producao.sql:875 `USING (((status = 'active') OR (created_by = auth.uid()) OR has_role(...,'admin')))`), mas UPDATE só do criador/admin (:878). Sem comparar `quest.created_by === user.id || isAdmin`, o form de outro gestor carrega bonito e só falha no salvar ("Quest not found", questsService.ts:97). Então: `getById` retornar null OU `created_by !== user.id` (e não admin) → estado de erro com "Voltar para quests". Passos não precisam de checagem extra (policy :1216 é FOR ALL para criador/admin).

3. "Salvar rascunho mantém o usuário na página" introduz bug novo se feito como está escrito: sem `editId`, cada clique reexecuta o insert da linha 55 e cria um rascunho por clique. Depois do primeiro save em modo criação, promova a página para modo edição (`setSearchParams({ edit: novaQuest.id })`, replace) antes de permitir novo save.

4. Mudar o título exige dois pontos, não um: QuestBuilder.tsx:80 `<PageShell title="Criar Nova Quest"` e :83 `<h1 ...>Criar Nova Quest</h1>`. O breadcrumb continuará dizendo "Criar Quest" porque src/components/navigation/GlobalBreadcrumbs.tsx:97 mapeia por path (`"/quest-builder": { label: "Criar Quest", ...}`) e ignora querystring — aceitável, mas não prometa no aceite.

Hidratação dos passos: `quest_steps` do banco tem `xp_reward`/`order_index`; o estado local é `{id, title, description, xpReward}` (QuestStepEditor.tsx:8-13, id via `crypto.randomUUID()` na :23) — mapeie ordenando por `order_index` e reaproveite o id do banco.

Justificativa do impacto "alto" (muda em relação à proposta): não é o rascunho "sumir", é o menu "Editar Quest" (QuestCard.tsx:86, visível em quest de qualquer status) silenciosamente DUPLICAR a quest no banco ao salvar. É defeito de dado, não só de UX. Bloqueio extra que a proposta cita ("quest com participantes → bloquear edição de recompensas") pode ficar para depois: o XP/coins de conclusão vem do servidor (RPC em 20261230000000, ver questsService.ts:223-225), então editar recompensa não reescreve crédito já pago.

**Exemplo prático.**

Gestor em /manager > aba Quests > filtro 'Rascunhos' (QuestsList.tsx:65-68) > menu '...' > Editar Quest. Hoje abre um formulario vazio e o rascunho some do seu fluxo; depois da proposta abre com titulo, passos e XP preenchidos.
```tsx
const [sp] = useSearchParams();
const editId = sp.get('edit');
const { data: quest, isLoading, error } = useQuestForEdit(editId); // join quest_steps
useEffect(() => { if (quest) hydrate(quest); }, [quest]);
const save = editId ? updateQuest : createQuest;
```

**Benefícios.** Negocio: rascunho passa a ter valor (hoje a UI promete 'continuar editando' e nao cumpre); menos quests duplicadas recriadas do zero. Usuario: gestor nao refaz passos e XP.

**Referência.** NN/g, Preventing User Errors / Help users recover: https://www.nngroup.com/articles/slips/ ; Material Design 3, Forms (save draft) https://m3.material.io/components/text-fields/guidelines

**Aceite.** Clicar em Editar Quest numa quest em rascunho abre o builder com todos os campos e passos preenchidos; salvar atualiza o mesmo id (sem criar linha nova em custom_quests); ?edit=id-invalido mostra erro e botao de volta.

<details><summary>Checagem do estado atual</summary>

Confere, com uma imprecisão. VERIFICADO: src/pages/QuestBuilder.tsx:1-12 não importa `useSearchParams` (só `useNavigate`, linha 3) e nenhuma linha do arquivo lê `edit`; o único "editando" é o texto do toast na linha 71 (`: "Você pode continuar editando."`). handleSave (48-77) só insere: linha 55 `await supabase.from("custom_quests").insert({` e linha 64 `await supabase.from("quest_steps").insert(`; não há `update` nem carga por id. Linha 72 `setTimeout(() => navigate("/manager"), 1500);`. src/components/manager/QuestCard.tsx:86 `<DropdownMenuItem onClick={() => navigate(`/quest-builder?edit=${quest.id}`)}>` + label "Editar Quest" (88). Rota única: src/App.tsx:233 `<Route path="/quest-builder" element={<ProtectedRoute requiredRole="manager">...`. Caminho alcançável: src/pages/ManagerDashboard.tsx:268 `<TabsContent value="quests">...<QuestsList />` e filtro "Rascunhos" em src/components/manager/QuestsList.tsx:65-68. Logo o clique em "Editar Quest" hoje abre formulário vazio e, ao salvar, CRIA uma segunda linha (insert, 55) — duplica a quest, inclusive quest ativa, porque o item do menu aparece para qualquer status (QuestCard.tsx:86 está fora de qualquer condicional de status; só Pausar/Ativar são condicionais, 91-101). (b) PARCIALMENTE RESOLVIDO na camada de dados, nunca ligado à UI: src/services/questsService.ts:46-55 `getById` já faz `.select("*, quest_steps(*), quest_assignments(id, completed_at)")`, :88-99 `update`, :152-159 `deleteSteps`, :142-150 `createSteps`; src/hooks/useQuests.ts:27-33 `useQuest(id)` e :111-147 `useUpdateQuest()` — este último JÁ faz a reconciliação de passos (`await questsService.deleteSteps(id)` 128 + `createSteps` 135) e invalida cache (142-144). Grep de consumidores: `useQuest(`/`useUpdateQuest` só aparecem na própria definição — código morto esperando o QuestBuilder. Logo não precisa de hook novo (`useQuestForEdit`) nem de RPC. IMPRECISÃO da proposta: "o rascunho some do seu fluxo" é falso — o rascunho continua listado (QuestsList.tsx:26 `questsService.getByCreator(user.id)` sem filtro de status, contador na linha 61, filtro na 68) e pode ser ativado por QuestCard.tsx:97 "Ativar Quest". O que falta é editar conteúdo, não encontrar o rascunho. (d) Não quebra nada: `?edit=` é querystring, o matching de App.tsx:233 não muda; atalho "q" (src/hooks/useKeyboardShortcuts.ts:29 `action: () => navigate("/quest-builder")`), src/components/MobileDrawer.tsx:46 e src/components/StatsGrid.tsx:399 continuam caindo no modo criação; nada toca Radix (DropdownMenuItem intacto).

</details>

### 9. Resgate idempotente: chave de operacao e compra atomica no servidor

- **Impacto:** alto · **Esforço:** L · **Checagem:** checado
- **Onde:** `src/services/shopService.ts:125` · idempotencia / double-submit entre abas e retry

**Como está hoje**

```
src/services/shopService.ts:125-185: purchaseReward le a recompensa, checa estoque no cliente (:143), chama rpc spend_coins (:151), depois `update({ stock: typedReward.stock - quantity })` (:158-162) e so entao `insert` em shop_purchases (:166). Sao 3 escritas separadas, sem chave de idempotencia (grep 'idempot' em src/services so acha board/boss/campaign/feedback). Falha apos spend_coins deixa moedas gastas sem compra; dois cliques/abas decrementam estoque com valor lido antigo.
```

**Proposta.** Gerar `request_id = crypto.randomUUID()` ao abrir o dialogo de confirmacao (reusado em retries) e enviar a uma RPC unica `purchase_reward(p_reward_id, p_qty, p_price, p_request_id)` SECURITY DEFINER que debita, baixa estoque e cria a compra na mesma transacao, com UNIQUE(user_id, request_id). Repeticao devolve a compra original com flag `already_processed`, e a UI mostra 'Este resgate ja foi registrado' em vez de erro. Exige migration (chamar o dono: DDL em producao).

AJUSTE DA REVISAO: Mantenha a RPC única, mas corrija a assinatura, o motivo do impacto e o front:

1. NÃO envie preço: `purchase_reward(p_reward_id uuid, p_qty integer, p_request_id uuid)`. Hoje o custo vem do cliente — `discountedPrice` chega por parâmetro (shopService.ts:129), vira `totalCost` em :147 e é passado como `p_amount` para spend_coins em :151-154, e o insert em :171-176 grava `total_coins` escolhido pelo cliente (policy `"Users can create purchases" ... WITH CHECK (auth.uid() = user_id)`, 20261228140000:1271, não valida valor). Qualquer chamada pelo console resgata por 0 moedas. A RPC deve ler `price_coins` de shop_rewards e aplicar a promoção server-side. Esse é o ganho maior, não o duplo clique.

2. Dentro da RPC: `SELECT ... FROM shop_rewards WHERE id = p_reward_id FOR UPDATE` (trava a linha, resolve estoque), `UPDATE shop_rewards SET stock = stock - p_qty WHERE id = p_reward_id AND (stock IS NULL OR stock >= p_qty)` — isto também conserta o no-op silencioso do :162-165 bloqueado por RLS, porque SECURITY DEFINER passa por cima da policy de admin. Retorne `already_processed` espelhando o `replayed` de LuckyWheelSpinResult (luckyWheelService.ts:49).

3. Migration: `ALTER TABLE shop_purchases ADD COLUMN IF NOT EXISTS request_id uuid` NULLABLE + `CREATE UNIQUE INDEX IF NOT EXISTS ... ON shop_purchases (user_id, request_id) WHERE request_id IS NOT NULL` — índice parcial, senão as compras antigas sem chave colidem. Idempotente, conforme docs/agentes/banco.md. DDL em produção: chamar o dono, correto.

4. Front: gere a chave em `handlePurchase` (src/pages/Shop.tsx:49), não com `useState` no topo do Shop, e guarde em localStorage por `(userId, rewardId)` como `getDailyDedupeKey` faz (src/hooks/useLuckyWheel.ts:52-67) para sobreviver a reload; limpe no onSuccess (:56). Remova a checagem de estoque do cliente (shopService.ts:143) e o update de estoque (:162-165). Em `usePurchaseReward` (src/hooks/useShop.ts:52-67) o toast de :62 não pode dizer "resgatada com sucesso" num replay: ramifique por `already_processed`.

5. Mesmo PR: reescrever src/tests/unit/shop.test.ts:43-99.

Tire do texto o service worker e o retry automático (não existem, ver motivo) e o "decremento duplo de estoque"; o argumento que sustenta a prioridade é preço/estoque controlados pelo cliente + moeda debitada sem registro de compra.

**Exemplo prático.**

Usuario toca CONFIRMAR duas vezes em rede lenta, ou o service worker repete a request. Hoje pode gastar moedas duas vezes. Com request_id, a segunda devolve a mesma compra e a tela mostra uma so.

const [requestId] = useState(() => crypto.randomUUID()); // por abertura do dialogo
purchaseMutation.mutate({ rewardId, discountedPrice, requestId });

**Benefícios.** Elimina cobranca dupla e moeda perdida; integridade do estoque; protege a confianca na loja.

**Referência.** Stripe, Idempotent requests (https://docs.stripe.com/api/idempotent_requests); web.dev, Payment form best practices

**Aceite.** Teste de banco (Postgres descartavel) chama a RPC 2x com o mesmo request_id e verifica 1 compra e 1 debito; teste de front garante que o retry reaproveita a chave.

<details><summary>Checagem do estado atual</summary>

O núcleo confere, com duas das falhas descritas erradas.

CONFERE (lido agora em src/services/shopService.ts): `purchaseReward` em :125; lê a recompensa em :132-136; checa estoque no cliente em :143 (`if (typedReward.stock !== null && typedReward.stock < quantity) throw new Error("Estoque insuficiente")`); `rpc("spend_coins", { p_user_id: userId, p_amount: totalCost })` em :151; `update({ stock: typedReward.stock - quantity })` em :162-165; `insert` em shop_purchases em :169-178. São 3 escritas separadas, sem chave de idempotência e sem compensação: se o insert falhar depois do :151, as moedas já saíram (spend_coins em supabase/migrations/20261218000000_profiles_economia_rpcs.sql:99-124 só faz `UPDATE profiles SET coins = coins - p_amount`, não há rollback nem estorno em nenhum lugar do arquivo).

NÃO CONFERE 1 — "dois cliques/abas decrementam estoque com valor lido antigo": em produção o decremento nem acontece. As únicas policies de shop_rewards são `CREATE POLICY "Admins can manage rewards" ... USING (has_role(auth.uid(), 'admin'::app_role))` e `"Everyone can view active rewards" ... FOR SELECT` (supabase/migrations/20261228140000_congela_rls_e_grants_producao.sql:1273-1274). Para colaborador comum o UPDATE do :162 atinge 0 linhas, e o resultado não é checado (`await supabase.from(...).update(...)` sem destructuring de error). O bug real é pior e diferente: estoque nunca baixa em resgate de usuário.

NÃO CONFERE 2 — "o service worker repete a request": vite.config.ts:86-135 não tem BackgroundSyncPlugin e o runtimeCaching só cobre fontes e GET de `/rest/v1/(profiles|achievements|departments|learning_trails)`. Workbox não reenvia POST/RPC. Também não há retry automático de mutation: src/components/Providers.tsx:18-26 configura só `queries` (staleTime/gcTime/refetchOnWindowFocus); o default de mutation retry no TanStack é 0.

DUPLO CLIQUE NA MESMA ABA já está mitigado: src/pages/Shop.tsx:259 `disabled={purchaseMutation.isPending}` e o diálogo fecha no onSuccess (:55-57). A exposição real é duas abas/dispositivos e a janela de falha parcial.

NÃO ESTÁ RESOLVIDO para a loja, mas o padrão existe no repo e deve ser copiado, não reinventado: `luckyWheelService.spin(dedupeKey)` com flag `replayed` (src/services/luckyWheelService.ts:49 e :83-96) e `getDailyDedupeKey` persistindo a chave em localStorage (src/hooks/useLuckyWheel.ts:52-67); também dedupe_key em src/services/bossBattleService.ts:192 e RPCs idempotentes em src/services/boardTrailService.ts:168,218. O grep da proposta ("só acha board/boss/campaign/feedback") está incompleto. Atenção: src/lib/requestId.ts NÃO serve aqui — é header `x-request-id` para edge functions (:1-10), não idempotência de RPC.

QUEBRA: (1) o snippet `const [requestId] = useState(() => crypto.randomUUID())` está errado para esta tela — o Dialog é controlado por `selectedReward` (src/pages/Shop.tsx:195) e o componente Shop não desmonta, então a chave seria a mesma para TODA compra da sessão e o segundo resgate legítimo voltaria como "já registrado". (2) src/tests/unit/shop.test.ts:43-99 mocka a cadeia from/rpc e espera 'Estoque insuficiente' (:48), 'Moedas insuficientes' (:60) e as chamadas de audit/notificação (:95-99) — quebra inteiro ao virar RPC única. (3) Rota, atalhos e acessibilidade do Radix: nada afetado.

</details>

---

## Bloco 2 — Botão Voltar e controle de fluxo

### 10. Bloquear o gesto/atalho de voltar quando ha overlay aberto ou conteudo rolavel horizontal

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/hooks/useSwipeNavigation.ts:20` · gesto iOS / conflito com overlays

**Como está hoje**

```
src/hooks/useSwipeNavigation.ts:17-23: `if (touch.clientX < edgeSize) touchStart.current = ...` registrado em window (41-42) sem checar se ha Dialog/Sheet/Drawer, ModuleViewer (fixed inset-0 z-[100], ModuleViewer.tsx:730) ou carrossel/flashcard. Gatilho em 33: `deltaX > threshold && deltaY < threshold` com threshold=50 (hook default).
```

**Proposta.** Antes de chamar goBack, o gesto deve consultar um contador global de 'overlays abertos' (ver proposta do hook de overlay) e ignorar se > 0; ignorar tambem quando o toque nasce dentro de elemento com `data-no-swipe-back` (carrossel de flashcards, slider, tabela com scroll-x). Subir threshold de 50 para ~80px e exigir velocidade/angulo (|dy| < |dx|/2) como no useSwipeBack.

**Exemplo prático.**

No ModuleViewer (flashcards) o usuario arrasta o cartao a partir da borda esquerda: hoje a trilha inteira fecha/volta de pagina. Esperado: o gesto e ignorado dentro do overlay; fecha so pelo X/Voltar do sistema.
```ts
const blocked = () => document.querySelector('[role=dialog][aria-modal=true]') || (e.target as Element).closest('[data-no-swipe-back]');
if (blocked()) return;
```

**Benefícios.** Evita perda de progresso/estado em fluxos de aprendizado e compra; menos fechamento acidental de dialog de resgate.

**Referência.** Material Design 3, Gestures (conflitos de gesto): https://m3.material.io/foundations/interaction/gestures ; WCAG 2.2 SC 2.5.2 Pointer Cancellation: https://www.w3.org/WAI/WCAG22/Understanding/pointer-cancellation.html

**Aceite.** Teste: com um `role=dialog aria-modal` no DOM, touchstart em x=10 + touchend dx=120 nao chama goBack; sem dialog, chama 1 vez.

### 11. Rotulo contextual do Voltar ('Voltar para Loja') e regra pai explicita x history

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/components/navigation/DesktopBackButton.tsx:21` · rotulo do botao

**Como está hoje**

```
src/components/navigation/DesktopBackButton.tsx:21 `label = "Voltar"` e PageShell.tsx:96 renderiza `<DesktopBackButton fallbackPath={backPath || backFallback} />` sem passar label. MobileBackButton.tsx:20 idem `label = "Voltar"` (so aria-label, sem texto, linha 39). MobilePageLayout.tsx:24 `aria-label="Voltar"`. Existe o mapa `parent` com labels em GlobalBreadcrumbs.tsx:46-101 (ex.: `/loja/admin` parent `/loja` label "Marketplace"), mas o botao nao o usa.
```

**Proposta.** Regra: pagina FILHA hierarquica (ex.: /loja/admin, /quest-builder, /trails/:id) mostra 'Voltar para {label do pai}' e, se houver historico interno (idx>0) E o entry anterior for o proprio pai, usa history.back; se o anterior for outra secao (fluxo paralelo, busca) usa tambem history.back mas mantem o rotulo generico 'Voltar'; sem historico, vai ao pai com replace. O rotulo vem de uma unica fonte (manifesto de rotas, ver proposta de breadcrumbs). aria-label deve incluir o destino para leitores de tela (WCAG 2.5.3 Label in Name: o texto visivel deve estar contido no nome acessivel). Em mobile mostrar so a seta, mas com aria-label contextual.

**Exemplo prático.**

Admin em /loja/admin: botao mostra 'Voltar para Marketplace'. Gestor em /quest-builder: 'Voltar para Painel Gestor'.
```tsx
const parent = routeManifest[location.pathname]?.parent;
const label = parent ? `Voltar para ${routeManifest[parent].label}` : 'Voltar';
<DesktopBackButton fallbackPath={parent ?? '/'} label={label} />
```

**Benefícios.** O usuario sabe para onde vai antes de clicar; admin em tela densa reduz cliques errados; ganho de acessibilidade.

**Referência.** NN/g, Breadcrumbs/Back labeling: https://www.nngroup.com/articles/breadcrumbs/ ; WCAG 2.2 SC 2.5.3 Label in Name: https://www.w3.org/WAI/WCAG22/Understanding/label-in-name.html

**Aceite.** Snapshot/RTL: em /loja/admin o botao tem texto 'Voltar para Marketplace' e aria-label igual; em '/' nao renderiza (ja existe).

### 12. Fazer o Voltar do cabecalho mobile respeitar backPath/backFallback da pagina

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/components/navigation/PageShell.tsx:85` · posicao e destino do Voltar no mobile

**Como está hoje**

```
src/components/navigation/PageShell.tsx:85 `<MobileHeader title={title} />` (nao repassa backPath/backFallback), enquanto desktop recebe `fallbackPath={backPath || backFallback}` (96). MobileHeader.tsx:54 renderiza `<MobileBackButton />` sem props -> fallback default "/" (MobileBackButton.tsx:19). Ex.: ApiKeysAdmin.tsx:89 `backFallback="/admin"`, QuestBuilder.tsx:80 `backFallback="/manager"`, TrailDetail.tsx:222 `backFallback="/trails"`.
```

**Proposta.** Passar `backFallback`/`backPath` do PageShell ao MobileHeader e dele ao MobileBackButton. Hoje, abrindo /trails/123 por push/deep link no celular, Voltar leva ao Dashboard em vez da lista de Trilhas, enquanto no desktop leva a /trails. Tambem trocar a lista fixa de 'paginas raiz' (MobileHeader.tsx:31-36: '/', '/goals', '/leagues', '/trails') por derivacao do manifesto (profundidade 1 do bottom nav) para nao divergir de MobileBottomNav.tsx:15-20.

**Exemplo prático.**

Colaborador abre notificacao -> /trails/abc (deep link). Toca a seta do header: hoje cai em '/'; esperado cai em /trails.
```tsx
<MobileHeader title={title} backFallback={backPath || backFallback} />
// MobileHeader: <MobileBackButton fallbackPath={backFallback} />
```

**Benefícios.** Mesma navegacao no celular e no desktop; colaborador nao 'se perde' apos deep link; coerencia com as 60 telas que ja declaram backFallback.

**Referência.** Material Design 3, Navigation > Up vs Back: https://developer.android.com/guide/navigation/principles#navigation_up_vs_back ; NN/g Mobile Navigation: https://www.nngroup.com/articles/mobile-navigation-patterns/

**Aceite.** Teste: render PageShell com backFallback='/admin' em MemoryRouter initialEntries=['/admin/api-keys']; clicar Voltar no MobileHeader navega para '/admin'.

### 13. Pos-resgate: confirmacao com destino claro em vez de so celebracao

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/pages/Shop.tsx:53` · voltar apos submit bem-sucedido

**Como está hoje**

```
src/pages/Shop.tsx:53-55 `onSuccess: () => { setSelectedReward(null); setFlashSalePrice(undefined); triggerCelebration(rewardRarity); }`; so celebra para rarity legendary/epic (41-44); para as demais o Dialog simplesmente fecha. Componente `src/components/shop/PurchaseHistory.tsx` existe mas o sucesso nao conduz a ele.
```

**Proposta.** Para qualquer resgate bem-sucedido mostrar estado de sucesso dentro do mesmo Dialog (ou toast sonner com acao) com: numero/status do pedido, saldo novo, e dois botoes 'Ver meus resgates' (abre a aba/rota de historico, sem poluir history: replace) e 'Continuar na loja' (fecha). Nao navegar com push para uma pagina 'obrigado' (Voltar refaria o fluxo). Se o resgate for de itens com aprovacao, explicar proximo passo.

**Exemplo prático.**

Colaborador resgata uma caneca (rarity comum): hoje o Dialog fecha sem nada. Esperado: 'Resgate enviado! Saldo: 1.250 moedas  [Ver meus resgates] [Continuar]'.
```tsx
onSuccess: (res)=> setResult({ id: res.id, balance: res.coins_left }) // Dialog troca para <PurchaseSuccess/>
```

**Benefícios.** Colaborador confirma que comprou, sabe onde acompanhar; menos recompra por duvida e menos contato com RH.

**Referência.** NN/g, Visibility of system status: https://www.nngroup.com/articles/ten-usability-heuristics/ ; Material Design 3, Snackbars/confirmation: https://m3.material.io/components/snackbar/guidelines

**Aceite.** Teste RTL: apos mutate success o Dialog exibe 'Resgate enviado' e botoes; clicar 'Continuar' fecha; clicar 'Ver meus resgates' muda a aba/rota sem adicionar entrada de history alem de 1.

### 14. Usar replace (e destino unico) apos login, cadastro e criacao de registros

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/pages/Auth.tsx:167` · voltar apos submit bem-sucedido / nao refazer POST

**Como está hoje**

```
src/pages/Auth.tsx:167, 188, 208 e 306 chamam `navigate("/")` (push, sem replace e sem honrar `?redirect=`), enquanto o effect de 104-109 faz `navigate(redirect, { replace: true })` com o parametro vindo de ProtectedRoute.tsx:65-66. src/pages/WebhookSubscriptionNew.tsx:108 `navigate(`/admin/webhooks/${data?.id ?? ""}`)` apos o insert (push; Voltar reabre o formulario de criacao; se `data?.id` vier vazio vai para `/admin/webhooks/`). src/pages/QuestBuilder.tsx:72 (ver proposta propria).
```

**Proposta.** Criar helper `postAuthDestination()` que le `redirect` (validando que comeca com '/' e nao com '//') e usado por todos os caminhos de sucesso (login, 2FA, signup, passkey), sempre com `{replace:true}`, para que '/auth' saia do history e Voltar a partir do Dashboard nao volte ao login. Em criacao de registro (webhook) usar replace e tratar `id` ausente (mostrar erro em vez de navegar para URL invalida). Lista de arquivos: Auth.tsx:167,188,208,306; WebhookSubscriptionNew.tsx:108; QuestBuilder.tsx:72.

**Exemplo prático.**

Gestor abre link /manager (deslogado) -> vai a /auth?redirect=%2Fmanager -> faz login: hoje o handler pode mandar para '/' (push) e o effect depois para /manager; Voltar ainda cai em /auth. Esperado: cai em /manager e Voltar sai do app/vai ao item anterior, nunca ao login.
```ts
const dest = safeRedirect(new URLSearchParams(location.search).get('redirect'));
navigate(dest, { replace: true });
```

**Benefícios.** Fluxo de login previsivel (deep links preservados), Voltar nao mostra tela de login para quem ja logou; sem formulario de criacao reaberto.

**Referência.** web.dev, Sign-in form best practices: https://web.dev/articles/sign-in-form-best-practices ; NN/g, Back Button Expectations: https://www.nngroup.com/articles/back-button-ux/

**Aceite.** Teste: Auth com `?redirect=/manager` e login mockado termina em /manager com `navigate` chamado com replace:true; redirect `//evil.com` cai em '/'. Playwright: apos login, `page.goBack()` nao exibe /auth.

### 15. NotFound: Voltar seguro quando nao ha historico interno

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/pages/NotFound.tsx:72` · history.back vs rota pai / deep link quebrado

**Como está hoje**

```
src/pages/NotFound.tsx:72 `onClick={() => window.history.back()}` no botao 'Voltar'; o botao 'Ir para o Dashboard' (63-68) e Link para '/'. Nao usa useSmartBack nem verifica entrada anterior.
```

**Proposta.** Trocar por `useSmartBack('/')`.goBack. Se nao ha entrada interna (usuario abriu link quebrado de e-mail/WhatsApp/push), esconder 'Voltar' e destacar 'Ir para o Dashboard' (evita botao que nao faz nada ou que sai do app). Mostrar o caminho digitado e, se houver rota parecida (ex.: /loja/admin vs /loja-admin), uma sugestao 'Voce quis dizer...?'. Registrar o 404 no logger para detectar links quebrados (ex.: o ClimateSurveyAdmin aponta backPath="/clima", mas qualquer link errado cairia aqui).

**Exemplo prático.**

Colaborador clica link antigo /resgates recebido por e-mail: abre em aba nova, ve 404 e toca Voltar -> nada acontece (history vazio) ou vai para a pagina do e-mail. Esperado: so 'Ir para o Dashboard' visivel e sugestao 'Ver Loja'.
```tsx
const { goBack, canGoBack } = useSmartBack('/');
{canGoBack && <Button onClick={goBack}>Voltar</Button>}
```

**Benefícios.** Usuario com link quebrado nao fica preso; menos abandono; sinal para corrigir links de e-mail/push.

**Referência.** NN/g, 404 error page guidelines: https://www.nngroup.com/articles/404-error-pages/ ; web.dev, Error pages: https://web.dev/learn/pwa/offline-ux

**Aceite.** RTL com MemoryRouter initialEntries=['/x'] (sem historico): botao 'Voltar' ausente; com 2 entradas presente e chama navigate(-1).

### 16. Voltar das telas MobilePageLayout deve respeitar a origem, nao ir sempre ao Dashboard

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/components/mobile/MobilePageLayout.tsx:62` · history.back vs rota pai em fluxo paralelo

**Como está hoje**

```
src/components/mobile/MobilePageLayout.tsx:62-69 `if (backPath) navigateWithTransition(backPath) else navigateWithTransition(-1 as any)`. 6 paginas passam `backPath="/"` fixo (grep `backPath="/"`): Announcements.tsx:27, Attendance.tsx:168, Checkins.tsx:168, ClimateSurveys.tsx:198, ContinuousEngagement.tsx:74 e outra; ClimateSurveyAdmin.tsx:257 usa `backPath="/clima"`. Ja o PageShell usa history (useSmartBack). `-1 as any` (linha 67) burla o tipo `To`.
```

**Proposta.** Reescrever handleBack para usar `useSmartBack(backPath ?? '/')`: preferir history quando ha entrada interna; backPath vira fallback (deep link). Manter a View Transition so para o caso explicito. Remover `-1 as any`. Preserva o uso de backPath como 'rota pai' mas nao sequestra o fluxo: Perfil -> Check-ins -> Voltar deve retornar ao Perfil, nao ao Dashboard.

**Exemplo prático.**

Colaborador no celular: Perfil -> toca 'Meus check-ins' -> Voltar. Hoje vai ao Dashboard (backPath='/'), perdendo o Perfil e a posicao de rolagem. Esperado: volta ao Perfil.
```tsx
const { goBack } = useSmartBack(backPath ?? '/');
const handleBack = () => { haptic.trigger('light'); goBack(); };
```

**Benefícios.** Voltar consistente com o resto do app e com o botao do sistema; menos cliques para retomar o que o usuario fazia.

**Referência.** Material Design 3, Navigation principles (Up vs Back): https://developer.android.com/guide/navigation/principles ; Apple HIG, Navigation bars: https://developer.apple.com/design/human-interface-guidelines/navigation-bars

**Aceite.** Teste RTL: initialEntries=['/profile','/checkins'], index 1, clicar Voltar -> localizacao '/profile'; com initialEntries=['/checkins'] -> '/'.

### 17. Bottom nav: trocar de aba com replace para o Voltar nao percorrer todas as abas

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/components/mobile/MobileBottomNav.tsx:52` · botao do sistema Android / navegacao por abas

**Como está hoje**

```
src/components/mobile/MobileBottomNav.tsx:50-54 `handleNavClick`: `navigate(path)` (push) para Dashboard/Metas/Ligas/Trilhas e itens do 'Mais' (15-31). Cada toque empilha uma entrada; o 'Mais' (showMore, 41) so fecha ao mudar de rota (46-48).
```

**Proposta.** Navegacao entre destinos de topo (mainNavItems + moreNavItems) usa `navigate(path, {replace:true})` quando o destino atual tambem e de topo; assim Voltar do sistema a partir de uma aba vai ao Dashboard (aba inicial) e de la sai do app, como bottom nav nativo. Entradas profundas (detalhes) continuam em push. Caso de borda: voltar a aba ja ativa nao deve criar entrada; tocar na aba ativa rola ao topo (padrao M3).

**Exemplo prático.**

Colaborador toca Dashboard -> Metas -> Ligas -> Trilhas -> Dashboard (5 toques). No Android, apertar Voltar 5 vezes percorre cada aba. Esperado: 1 Voltar leva ao Dashboard, 2o sai do app.
```ts
navigate(path, { replace: isTopLevel(location.pathname) });
```

**Benefícios.** Comportamento esperado de app nativo; menos frustracao do colaborador no celular; PWA parece nativo.

**Referência.** Material Design 3, Navigation bar behavior: https://m3.material.io/components/navigation-bar/guidelines ; Android Back stack with bottom nav: https://developer.android.com/guide/navigation/principles#back_stack

**Aceite.** Playwright mobile: clicar 4 abas e `history.length` aumenta no maximo 1; um `goBack()` apos 3 trocas termina no Dashboard.

### 18. Persistir aba/filtros na URL para o Voltar devolver a mesma visao (AdminPanel, Loja, Ligas)

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/pages/AdminPanel.tsx:81` · Voltar em tela densa admin / estado de lista

**Como está hoje**

```
src/pages/AdminPanel.tsx:81 `const [activeTab, setActiveTab] = useState("overview")` e `<Tabs value={activeTab} onValueChange={setActiveTab}>` (131). src/pages/Shop.tsx:35 `activeCategory` em useState. Somente 6 paginas usam `useSearchParams` (Runbook, ActionPlans, ResetPassword, IncidentMetrics, ExecutiveMonthlyReport, Postmortems) via `grep -rln useSearchParams`. AdminPanel navega para subpaginas com `navigate(href)` (58) e Voltar remonta o painel na aba 'overview'.
```

**Proposta.** Hook `useUrlState('tab', 'overview')` baseado em useSearchParams com `{replace:true}` (trocar aba nao cria entradas), lido na montagem. Aplicar a AdminPanel (aba), Shop (categoria), Leagues (periodo/aba), ManagerDashboard (aba). Mantem deep link compartilhavel ('/admin?tab=seguranca'). Validar valor contra lista de abas validas (senao default).

**Exemplo prático.**

Admin esta na aba 'Seguranca' do /admin, abre 'Chaves de API' e clica Voltar: hoje reabre na aba 'Visao geral' e precisa procurar de novo. Esperado: volta em /admin?tab=seguranca.
```ts
const [tab, setTab] = useUrlState('tab','overview');
<Tabs value={tab} onValueChange={setTab}>
```

**Benefícios.** Admin/gestor em telas densas nao perde o contexto; links de suporte apontam para a aba certa; menos cliques repetidos.

**Referência.** NN/g, Preserving state on back navigation (Back button expectations): https://www.nngroup.com/articles/back-button-ux/ ; web.dev, Navigation and state in URLs: https://web.dev/articles/url-state

**Aceite.** RTL: render /admin?tab=seguranca mostra a aba Seguranca; trocar aba atualiza query com replace (history.length inalterado); Voltar de subpagina restaura a aba.

### 19. QuestBuilder: impedir publicacao duplicada e navegar com replace apos salvar

- **Impacto:** medio · **Esforço:** M · **Checagem:** checado
- **Onde:** `src/pages/QuestBuilder.tsx:72` · voltar que nao refaz POST / voltar apos submit

**Como está hoje**

```
src/pages/QuestBuilder.tsx:69-72: `setSaveSuccess(true); toast(...); setTimeout(() => navigate("/manager"), 1500);` e `finally { setIsSaving(false); }` (75). Os botoes 'Salvar Rascunho'/'Publicar' so tem `disabled={isSaving}` (88-93 aprox.), logo reabilitam logo apos o POST, durante a espera de 1,5 s. O setTimeout nao e limpo ao desmontar e usa push (sem replace).
```

**Proposta.** Desabilitar ambos botoes tambem quando `saveSuccess`; navegar imediatamente com `navigate('/manager', {replace:true})` (ou apos toast curto com cleanup de timer em useEffect). Se 'Salvar Rascunho', permanecer na tela e trocar a URL para /quest-builder/:id (ou guardar id) para que novo clique atualize em vez de inserir de novo (hoje cada clique insere nova quest + quest_steps, linhas 55-67). Voltar depois do replace vai ao painel (nao ao formulario preenchido).

AJUSTE DA REVISAO: Corrigir dois pontos técnicos da proposta.

1) NÃO criar `/quest-builder/:id`. A única rota é `/quest-builder` (src/App.tsx:233) e a convenção de edição já existente no código é querystring: src/components/manager/QuestCard.tsx:86 `navigate(`/quest-builder?edit=${quest.id}`)`. Se for manter o gestor na tela após "Salvar Rascunho", use `setSearchParams({ edit: quest.id }, { replace: true })` (padrão já usado em src/pages/ActionPlans.tsx:67 e src/hooks/useGoalBetUrlSync.ts:47), não uma rota nova.

2) A parte de "virar modo update" é maior que S e descobre um bug pior e pré-existente: QuestBuilder NÃO lê `?edit=` (não há `useSearchParams` em src/pages/QuestBuilder.tsx, confirmado por grep no arquivo e em src/components/quest-builder/*), e `handleSave` só faz `insert` (:55, :64). Logo o item "Editar" do QuestCard hoje abre formulário VAZIO e, ao salvar, cria uma quest NOVA — isso suja dados sem precisar de duplo clique. Separar em duas tarefas:
   - Tarefa S (fazer agora): `disabled={isSaving || saveSuccess}` nos dois botões (:90 e :93), `saveSuccess` também no ícone do "Salvar Rascunho" (:91, hoje só o Publicar tem CheckCircle em :94), `navigate("/manager", { replace: true })` e timer com cleanup (`const t = useRef<number>()` + `useEffect(() => () => clearTimeout(t.current), [])`) ou navegar direto sem setTimeout, deixando o toast aparecer na tela de destino.
   - Tarefa M (separada): ler `?edit=` (`useSearchParams`), carregar a quest e seus `quest_steps`, e trocar `insert` por `update` quando houver id — fecha tanto o "Editar" quebrado quanto o rascunho reinserido.

3) Com `replace: true` o Voltar leva à tela de origem (/manager na prática), não "ao painel" por definição — redação da proposta imprecisa, efeito o mesmo no fluxo real.

4) O critério de aceite proposto é válido, mas o teste "após desmontar não dispara navegação" só passa com o cleanup do timer; se optar por navegar imediatamente (sem setTimeout), esse caso de teste deixa de existir — escolher um dos dois antes de escrever o teste.

**Exemplo prático.**

Gestor clica 'Publicar Quest', ve o toast, e como o botao reabilita clica de novo (ou duplo toque no celular): duas quests iguais ativas para toda a equipe. Esperado: botao fica desabilitado com check ate navegar.
```tsx
<Button disabled={isSaving || saveSuccess} .../>
navigate('/manager', { replace: true });
```

**Benefícios.** Evita quests duplicadas publicadas para colaboradores (dado sujo e XP em dobro); Voltar nao reabre formulario.

**Referência.** web.dev, Prevent double form submission / Post-Redirect-Get: https://web.dev/learn/forms/ ; NN/g Error prevention: https://www.nngroup.com/articles/error-prevention/

**Aceite.** Teste RTL com supabase mockado: clicar 'Publicar' duas vezes insere 1 vez; apos sucesso `navigate` chamado com {replace:true}; apos desmontar nao dispara navegacao.

<details><summary>Checagem do estado atual</summary>

Confere nos três pontos, lidos agora. (1) src/pages/QuestBuilder.tsx:70-72: `setSaveSuccess(true); toast({ title: status === "active" ? "Quest Publicada!" : "Rascunho Salvo!", ... }); setTimeout(() => navigate("/manager"), 1500);` e :76 `} finally { setIsSaving(false); }` — o `finally` reabilita durante os 1,5 s. (2) Botões: :90 `<Button variant="outline" onClick={() => handleSave("draft")} disabled={isSaving}` e :93 `<Button onClick={() => handleSave("active")} disabled={isSaving}`; `saveSuccess` só aparece em :94 trocando o ícone (`{saveSuccess ? <CheckCircle .../> : isSaving ? <Loader2 .../> : <Sparkles .../>}`), nunca no `disabled`. (3) :1 `import { useState } from "react";` — sem `useEffect`/`useRef`, o `setTimeout` não tem cleanup, e `navigate("/manager")` é push. (4) Cada save insere de novo: :55 `supabase.from("custom_quests").insert({...})` e :64 `supabase.from("quest_steps").insert(...)`; não há `update`/`upsert` nem id guardado.
Não está resolvido em outro lugar: src/components/ui/button.tsx:94 `disabled={disabled || loading}` apenas repassa o que a página manda (a página nem usa `loading`, reimplementa o spinner à mão em :91/:94); nenhuma guarda de duplo submit compartilhada (grep em src/hooks, src/components, src/pages não acha nada reutilizável para isso).
Impacto menor que "alto": a rota é restrita a gestor (src/App.tsx:233 `<Route path="/quest-builder" element={<ProtectedRoute requiredRole="manager">...`), a janela de reclique é de 1,5 s e o duplicado é visível/removível na lista (src/components/manager/QuestsList.tsx). XP em dobro só se colaboradores concluírem as duas quests.
Não quebra Radix, rota nem atalho: `navigate('/manager', { replace: true })` é padrão já usado no repo (src/pages/Auth.tsx:108, src/pages/ResetPassword.tsx:47) e o Voltar do PageShell usa `useSmartBack` (src/hooks/useNavigationHelpers.ts:21-26 `if (hasHistory.current && window.history.length > 2) navigate(-1); else navigate(fallbackPath)`) — com replace o Voltar cai na tela de origem (quase sempre /manager, de onde o gestor entrou via QuestsList.tsx:72/90 ou ManagerDashboard.tsx:212), não no formulário. O atalho "q" (src/hooks/useKeyboardShortcuts.ts:29 `navigate("/quest-builder")`) continua igual.

</details>

### 20. Guarda de 'alteracoes nao salvas' em formularios longos (QuestBuilder, admin) cobrindo Voltar in-app

- **Impacto:** medio · **Esforço:** M · **Checagem:** checado
- **Onde:** `src/pages/QuestBuilder.tsx:26` · Voltar em wizard/form admin e dado perdido

**Como está hoje**

```
src/hooks/useUnsavedChanges.ts:15-39 so cobre `beforeunload` (fechar aba/refresh), nao navegacao interna. Unico consumidor: src/pages/Mentoria.tsx:796 `useUnsavedChanges(hasUnsavedChanges)` (rg `useUnsavedChanges` em src lista so hook, teste e Mentoria). QuestBuilder.tsx:26-41 tem 15 useState (titulo, descricao, steps, tags...) e nenhum guarda; clicar Voltar (PageShell), swipe ou menu lateral descarta tudo. App usa `BrowserRouter` (App.tsx:319), onde `useBlocker` do React Router v7 nao funciona (exige data router). Nao existe wizard multi-etapas no admin: QuestBuilder e um formulario unico com secoes (QuestFormSections).
```

**Proposta.** Duas pecas: (1) migrar para `createBrowserRouter`/`RouterProvider` OU criar um `NavigationGuardContext` que useSmartBack/Link/navigate consultem (menor risco: DesktopBackButton, MobileBackButton, MobilePageLayout.handleBack e Sidebar chamam `guard.confirm()` antes de navegar). (2) AlertDialog 'Descartar alteracoes? [Continuar editando] [Descartar]' e opcao 'Salvar rascunho e sair'. Derivar isDirty comparando estado com o inicial. Estender o hook para aceitar o guard e adotar em QuestBuilder, WebhookSubscriptionNew.tsx e demais formularios admin (a confirmar caso a caso: ShopAdmin, QuizAdmin, ClimateSurveyAdmin, LuckyWheelAdmin, TrailModuleEditor).

AJUSTE DA REVISAO: O problema é real e não está resolvido em lugar nenhum. Mas o impacto está inflado e duas peças da proposta estão tecnicamente erradas.

1. IMPACTO: alto → medio. A rota é `requiredRole="manager"` (`App.tsx:233`), ou seja gestores/admin, não a base de usuários. E já existe escape visível: `QuestBuilder.tsx:91-93` tem botão "Salvar Rascunho" no header sticky (`handleSave("draft")`), que inclusive já navega para `/manager` (L72). Fechar aba/refresh já está protegido via beforeunload do próprio hook. A janela de perda é só Voltar/swipe in-app. "maior custo de frustração do produto" é afirmação sem evidência — remova.

2. DESCARTE a opção (1) "migrar para createBrowserRouter/RouterProvider". `App.tsx:305-315` envolve as 89 rotas em `<AnimatePresence>` com `<PageTransition>` por rota; trocar o router obriga reescrever o bloco todo. Fique só com o NavigationGuardContext.

3. O ponto de estrangulamento é `useSmartBack` em `src/hooks/useNavigationHelpers.ts:20-26`, não "DesktopBackButton, MobileBackButton, MobilePageLayout.handleBack e Sidebar" um a um. Guardar `goBack()` ali já cobre, de uma vez: `DesktopBackButton.tsx:27`, `MobileBackButton.tsx:22` (que é quem o `PageShell.tsx:85` → `MobileHeader.tsx:54` monta no mobile) e o swipe global `App.tsx:212` → `useSwipeNavigation.ts:35`. Fase 1 = 1 hook + 1 contexto.

4. CORRIJA os caminhos: `MobilePageLayout` está em `src/components/mobile/MobilePageLayout.tsx:62-69` e NÃO usa `useSmartBack` — usa `navigateWithTransition(-1 as any)`; precisa de chamada própria ao guard. E o QuestBuilder não usa esse layout, então isso é fase 2 (vale para Profile, Checkins, Attendance etc.). Menu lateral também é caminho separado: `MobileDrawer.tsx:95` `navigate(item.path)`.

5. "Salvar rascunho e sair" não é trabalho novo: reaproveite `handleSave("draft")` que já existe e já sai para `/manager`. O terceiro botão do AlertDialog é só uma chamada a ele.

6. CORRIJA o estado_atual: são 16 `useState` em `QuestBuilder.tsx:26-41` (13 de dado do formulário), não 15. E o trecho do hook é `useUnsavedChanges.ts:10-39`, não 15-39.

7. ACEITE: declare explicitamente que o Voltar do navegador / botão físico Android (`popstate`) continua descartando, porque sem data router não há interceptação. Prometer cobertura total é mentira. O Playwright de beforeunload citado no aceite não testa nada novo — `src/test/useUnsavedChanges.test.tsx:38-57` já cobre beforeunload em vitest; troque por RTL do novo guard.

8. ESFORÇO: mantenha M, mas pela razão certa — não é o dialog, é mexer em `useSmartBack`, que serve as ~89 rotas; exige teste de regressão do Voltar em página sem guard. Escopo da fase 1: só QuestBuilder. `WebhookSubscriptionNew.tsx:248` já tem botão "Cancelar" (`navigate("/admin/webhooks")`, fora do useSmartBack) com 11 `useState` desprotegidos — fase 2, junto com os outros admins, caso a caso.

**Exemplo prático.**

Gestor passa 10 min montando uma quest com 6 passos e toca 'Voltar' sem querer: hoje perde tudo. Esperado: dialogo 'Voce tem alteracoes nao salvas' com Continuar editando / Salvar rascunho e sair / Descartar.
```tsx
const { isDirty } = useFormDirtyState();
useNavigationGuard(isDirty, { onSaveDraft: () => handleSave('draft') });
```

**Benefícios.** Evita perda de trabalho do gestor/admin (maior custo de frustracao do produto); reduz retrabalho e suporte.

**Referência.** NN/g, Confirmation dialogs (use apenas para perda de dados): https://www.nngroup.com/articles/confirmation-dialog/ ; WCAG 2.2 SC 3.3.4 Error Prevention: https://www.w3.org/WAI/WCAG22/Understanding/error-prevention-legal-financial-data.html

**Aceite.** Teste RTL: digitar titulo no QuestBuilder e clicar Voltar abre AlertDialog e nao navega; 'Descartar' navega; sem alteracao, navega direto. Playwright: beforeunload continua protegendo reload.

<details><summary>Checagem do estado atual</summary>

O estado atual confere na substância, com 2 imprecisões de detalhe.

CONFERE:
1. `src/hooks/useUnsavedChanges.ts:10-39` só cobre descarregamento da página: `useBeforeUnload(...)` (L11-26) + `window.addEventListener("beforeunload", handler)` (L36). Nada de navegação interna.
2. Único consumidor real: `src/pages/Mentoria.tsx:796` `useUnsavedChanges(hasUnsavedChanges)`. O restante dos hits é o próprio hook e `src/test/useUnsavedChanges.test.tsx`.
3. `src/pages/QuestBuilder.tsx` não tem guarda nenhuma — li o arquivo inteiro; não importa `useUnsavedChanges` e o único `navigate` é `setTimeout(() => navigate("/manager"), 1500)` após salvar (L72). Sai por `PageShell title="Criar Nova Quest" backFallback="/manager"` (L80).
4. `useBlocker` realmente não funciona aqui: `src/App.tsx:319` `<BrowserRouter>` (declarativo) e `node_modules/react-router/dist/development/chunk-6KYCQHYJ.mjs:6543-6545` → `function useBlocker(shouldBlock) { let { router, basename } = useDataRouterContext("useBlocker"); let state = useDataRouterState("useBlocker");` — exige data router. react-router 7.18.5 / react-router-dom 7.18.6.
5. Não há wizard: `QuestBuilder.tsx:102-104` renderiza `BasicInfoSection`, `AdvancedSection` e `StepsSection` juntas, num formulário único.
6. Não está resolvido em outro lugar: `grep -rn "useBlocker\|usePrompt\|unstable_useBlocker\|NavigationGuard" src/` → zero hits. O Radix `AlertDialog` existe (`src/components/ui/alert-dialog.tsx:56,72`) mas é só o primitivo, não resolve bloqueio de rota.
7. Rota existe e é restrita: `src/App.tsx:233` `<Route path="/quest-builder" element={<ProtectedRoute requiredRole="manager">...` — público = gestores/admin, não a base de colaboradores.

NÃO CONFERE (detalhe):
8. São 16 `useState` em `QuestBuilder.tsx:26-41`, não 15 (title, description, icon, difficulty, xpReward, coinReward, deadlineDays, maxParticipants, hasDeadline, hasMaxParticipants, tagInput, tags, steps, showPreview, isSaving, saveSuccess) — e só 13 são dado do formulário.
9. `MobilePageLayout` não está em `src/components/`, está em `src/components/mobile/MobilePageLayout.tsx:62-69`, e seu `handleBack` NÃO usa `useSmartBack`: `navigateWithTransition(backPath)` / `navigateWithTransition(-1 as any)`. Além disso o QuestBuilder não usa esse layout — no mobile ele cai em `PageShell.tsx:85` `<MobileHeader title={title} />` → `MobileHeader.tsx:54` `<MobileBackButton />` → `MobileBackButton.tsx:22` `useSmartBack`.

QUEBRARIA ALGO?
10. Risco baixo pela via do contexto. O ponto único de estrangulamento é `useSmartBack` (`src/hooks/useNavigationHelpers.ts:20-26`), consumido por `DesktopBackButton.tsx:27`, `MobileBackButton.tsx:22` e pelo swipe global `src/App.tsx:212` `useSwipeNavigation()` (`useSwipeNavigation.ts:11,35` → `goBack()`). Guardar `goBack` cobre Voltar desktop + Voltar mobile + swipe de borda em todas as páginas com PageShell de uma vez.
11. Atalhos de teclado NÃO quebram: `useKeyboardShortcuts.ts:72-73` já ignora quando `target.tagName === "INPUT" || "TEXTAREA"`, e a navegação é por chord G+tecla (`L29` `{ key: "q", ... navigate("/quest-builder") }`).
12. Migrar para `createBrowserRouter` (opção 1 da proposta) é que é perigoso: `src/App.tsx:305-315` monta as 89 rotas dentro de `<AnimatePresence>` com `<PageTransition>` por rota; trocar o router obriga reescrever esse bloco inteiro. Não é "zero churn".
13. Lacuna que a proposta não cobre (e o título admite, dizendo "in-app"): Voltar do navegador/botão físico Android é `popstate` e segue descartando tudo — sem data router não há como interceptar sem gambiarra de `history.pushState`.

</details>

### 21. ModuleViewer: rotulo no botao X, saida controlada e proximo passo apos concluir

- **Impacto:** medio · **Esforço:** M · **Checagem:** não checada
- **Onde:** `src/components/lms/ModuleViewer.tsx:749` · Voltar em ModuleViewer/TrailDetail e apos submit bem-sucedido

**Como está hoje**

```
src/components/lms/ModuleViewer.tsx:749-755 `<Button variant="ghost" size="icon" onClick={onClose} ...><X className="h-6 w-6" /></Button>` sem aria-label (so 1 aria-label no arquivo, linha 394 do flashcard). ESC fecha direto (613-616). TrailDetail.tsx:186-193 `handleModuleComplete`: `setShowViewer(false)` e apenas seta `setActiveModuleId` do proximo modulo, sem feedback nem CTA; fecha sem confirmar. TrailDetail.tsx:529 `onClose={() => setShowViewer(false)}`.
```

**Proposta.** (a) aria-label='Fechar modulo e voltar a trilha' e tooltip com o atalho Esc. (b) Rotulo visivel 'Voltar a trilha' (texto + seta) em vez de so X, pois e o 'voltar' do fluxo de aprendizado. (c) Se o usuario esta no meio de um quiz com respostas nao enviadas (currentQuestion > 0 e sem resume salvo), ESC/X pede confirmacao 'Sair e retomar depois?' (o app ja tem `savedResume` / describeResume, ModuleViewer.tsx ~748+). (d) Apos concluir, em vez de fechar mudo, exibir tela final com 'Proximo modulo' (abre o seguinte) e 'Voltar a trilha', mantendo foco no heading.

**Exemplo prático.**

Colaborador termina o modulo 3 no celular. Hoje: viewer some, a lista da trilha reaparece sem destaque. Esperado: cartao 'Modulo concluido +50 XP' com botoes 'Proximo: Modulo 4' e 'Voltar a trilha'.
```tsx
<Button onClick={onClose} aria-label="Fechar modulo e voltar a trilha"><ArrowLeft/> Voltar a trilha</Button>
{done && <ModuleDone next={nextModule} onNext={()=>open(next)} onBack={onClose}/>}
```

**Benefícios.** Menos abandono de trilhas (proximo passo evidente); colaborador nao perde progresso por ESC acidental; leitor de tela anuncia o botao.

**Referência.** WCAG 2.2 SC 4.1.2 Name, Role, Value: https://www.w3.org/WAI/WCAG22/Understanding/name-role-value.html ; Material Design 3, Dialogs (full-screen): https://m3.material.io/components/dialogs/guidelines

**Aceite.** RTL: `getByRole('button',{name:/voltar a trilha/i})` existe; teste: concluir modulo exibe botao 'Proximo' e nao fecha automaticamente; axe sem violacao 'button-name'.

### 22. Manifesto unico de rotas (pai, rotulo, rotulo do voltar) cobrindo as 88 rotas e titulos dinamicos

- **Impacto:** medio · **Esforço:** M · **Checagem:** não checada
- **Onde:** `src/components/navigation/GlobalBreadcrumbs.tsx:46` · breadcrumb / rota pai explicita

**Como está hoje**

```
src/App.tsx tem 88 `<Route path=` (grep) e GlobalBreadcrumbs.tsx:46-101 `routeConfig` tem 38 entradas. Faltam, por exemplo, /clima/admin, /trails/:id, /loja/admin esta presente mas /roleta/admin, /leilao/admin, /previsoes/admin, /tabuleiro/admin, /admin/webhooks, /admin/telemetria, /campanhas/*. Para dinamicas o ramo fallback (GlobalBreadcrumbs.tsx ~176-195) devolve rotulo generico `isId ? "Detalhes" : segment` (nome do trail nunca aparece) e, se nem o pai esta no mapa, o array fica com 1 item e `breadcrumbs.length <= 1` esconde tudo (linha ~207). Mobile nao mostra breadcrumb (PageShell.tsx mostra 'Visualizando {title}').
```

**Proposta.** Extrair `routeManifest` (path, label, parent, backLabel, nivel: tab|section|detail) para src/lib/routes.ts e consumir em GlobalBreadcrumbs, DesktopBackButton (rotulo), MobileHeader (se mostra seta ou menu) e MobileBottomNav. Titulo dinamico: pagina de detalhe registra o proprio titulo (hook `useBreadcrumbLabel(trail.title)`). Teste de contrato que le App.tsx e falha se uma rota nova nao tiver entrada. Para ate 10 rotas hoje sem mapeamento: /clima/admin, /roleta/admin, /leilao/admin, /previsoes/admin, /tabuleiro/admin, /memoria/admin, /sequencia/admin, /admin/webhooks, /admin/telemetria, /campanhas/:id.

**Exemplo prático.**

Admin em /admin/webhooks/abc (tela densa): breadcrumb hoje inexistente; esperado 'Dashboard > Painel Admin > Webhooks > Assinatura X'. Em /trails/123: 'Trilhas > Lideranca 101' (nome real).
```ts
export const routes = { '/admin/webhooks': { label:'Webhooks', parent:'/admin' }, ... } as const;
```

**Benefícios.** Orientacao em hierarquias profundas do admin; um so lugar para manter rotulos e pais; Voltar e breadcrumb nunca divergem.

**Referência.** NN/g, Breadcrumbs: https://www.nngroup.com/articles/breadcrumbs/ ; WAI-ARIA APG Breadcrumb: https://www.w3.org/WAI/ARIA/apg/patterns/breadcrumb/

**Aceite.** Teste unitario que extrai paths de App.tsx e assegura entrada no manifesto; RTL: /trails/<uuid> exibe titulo carregado, /clima/admin exibe 'Clima > Gestao'.

### 23. Padronizar o Voltar nas ~27 paginas fora de PageShell/MobilePageLayout (componente unico BackLink)

- **Impacto:** medio · **Esforço:** M · **Checagem:** não checada
- **Onde:** `src/pages/WebhookSubscriptionNew.tsx:119` · posicao e consistencia do Voltar

**Como está hoje**

```
Paginas em src/pages sem PageShell nem MobilePageLayout (loop que rodei): BurnRate, CampaignHistory, CampaignTeamRanking, CampaignTeamsDashboard, ErrorBudget, ExecutiveDashboard, ExecutiveMonthlyReport, IncidentMetrics, Postmortems, QuizAdmin, ReliabilitySLO, Runbook, SalesCampaignDetail, SalesCampaigns, SeasonalEventDetail, SecurityDashboard, SecurityDigests, SecurityRunbook, WebhookSubscriptionDetail, WebhookSubscriptionNew, WebhooksAdmin, WebhooksExecutive etc. Cada uma faz o seu: WebhookSubscriptionNew.tsx:119-120 `<Button onClick={() => navigate("/admin/webhooks")}><ArrowLeft/> Voltar`; WebhookSubscriptionDetail.tsx:274-275 `<Link to="/admin/webhooks"> ... Voltar`; SalesCampaignDetail.tsx:107-108 `<Link to="/campanhas"> ... Voltar`; BurnRate.tsx:110-111 `<ArrowLeft/> Reliability SLO`; Runbook.tsx:186-187 `Security Runbook` e 204-205 `Voltar`. SeasonalEventDetail.tsx nao tem botao Voltar (so navigate('/') em erro, linha 93). Todos sempre destino fixo (nunca history).
```

**Proposta.** Componente `<BackLink to="/admin/webhooks" label="Webhooks"/>` que usa o manifesto de rotas, rotulo 'Voltar para X', mesma posicao (topo esquerdo, alvo >= 44px/24px minimo), mesmo icone e `aria-label`. Comportamento: se o anterior no history e o `to`, usa history.back (preserva filtros/scroll); senao navega para `to`. Aplicar nas paginas acima (e, onde fizer sentido, migrar para PageShell). SeasonalEventDetail ganha Voltar para /conquistas ou '/' conforme origem.

**Exemplo prático.**

Admin SRE em /admin/runbook/burn-rate-fast: hoje 'Security Runbook' (rotulo que nao diz 'voltar') e em outra tela 'Voltar'. Esperado: sempre 'Voltar para Security Runbook' no mesmo lugar.
```tsx
<BackLink to="/admin/security-runbook" />
```

**Benefícios.** Admin em tela densa encontra o Voltar sempre no mesmo lugar; menos codigo duplicado; menos cliques perdidos em telas de operacao.

**Referência.** Material Design 3, Top app bar (navigation icon): https://m3.material.io/components/top-app-bar/guidelines ; WCAG 2.2 SC 3.2.3 Consistent Navigation: https://www.w3.org/WAI/WCAG22/Understanding/consistent-navigation.html ; SC 2.5.8 Target Size (Minimum): https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html

**Aceite.** grep: nenhuma pagina em src/pages usa `ArrowLeft` + texto 'Voltar' inline (tudo via BackLink); RTL de BackLink: com historico anterior==to chama navigate(-1), senao navega para `to`; SeasonalEventDetail renderiza o BackLink.

### 24. Corrigir restauracao de rolagem: so no Voltar (POP) e persistente entre telas

- **Impacto:** medio · **Esforço:** M · **Checagem:** não checada
- **Onde:** `src/hooks/useNavigationHelpers.ts:35` · Voltar preserva posicao

**Como está hoje**

```
src/hooks/useNavigationHelpers.ts:35 `scrollPositions = useRef(new Map())` por instancia do hook; chamado em dois lugares: src/App.tsx:211 (ScrollRestorationProvider) e src/components/navigation/PageShell.tsx:64 (que desmonta a cada troca de rota, perdendo o Map). A restauracao (55-62) acontece para QUALQUER navegacao, nao so POP: se a posicao existe, `scrollTo(savedPosition)`, senao `scrollTo(0,0)`. PageShell.tsx:68 ainda faz `window.scrollTo(0, 0)` no mount, em conflito. App.tsx:221 usa `AnimatePresence mode="wait"` (a pagina antiga sai antes da nova montar).
```

**Proposta.** Um unico hook no App, Map no modulo (ou sessionStorage) indexado por `location.key` (nao por pathname), salvando a cada scroll com throttle; restaurar somente se `useNavigationType() === 'POP'`; em PUSH/REPLACE rolar ao topo (ou ao hash). Remover a chamada em PageShell e o scrollTo no mount. Esperar o conteudo assincrono (react-query) antes de restaurar (tentar por ate ~1 s ate que `document.body.scrollHeight` comporte o alvo). Em desktop com layout em container rolavel (sidebar), salvar tambem o scrollTop do container.

**Exemplo prático.**

Colaborador rola a Loja ate o item 40, abre um item, volta: hoje a Loja aparece no topo (Map do PageShell foi desmontado) ou, ao contrario, abre uma pagina nova ja rolada se visitou antes. Esperado: Voltar restaura o item 40; abrir de novo comeca no topo.
```ts
const type = useNavigationType();
useEffect(()=>{ window.scrollTo(0, type==='POP' ? store.get(location.key) ?? 0 : 0) },[location.key]);
```

**Benefícios.** Listas longas (Loja, Feed, Trilhas) nao fazem o usuario 'se perder'; sensacao de app nativo; menos fadiga.

**Referência.** React Router v7, ScrollRestoration: https://reactrouter.com/api/components/ScrollRestoration ; web.dev, Back/forward cache and scroll: https://web.dev/articles/bfcache

**Aceite.** Playwright: rolar 1500px em /loja, abrir item, `page.goBack()` -> `scrollY` ~1500 (tolerancia 50px); navegar por link novo para /loja -> scrollY 0.

### 25. Retomar a trilha/modulo ao voltar de deep link e manter o Voltar da trilha previsivel (TrailDetail)

- **Impacto:** medio · **Esforço:** M · **Checagem:** não checada
- **Onde:** `src/pages/TrailDetail.tsx:166` · Voltar em TrailDetail/ModuleViewer

**Como está hoje**

```
src/pages/TrailDetail.tsx:213 `<Button onClick={() => navigate("/trails")}>Voltar as Trilhas</Button>` (erro) e 222 `<PageShell title={trail.title} backFallback="/trails">`. `handleModuleClick` (166-170): `setActiveModuleId(module.id); await startModuleMutation.mutateAsync(module.id); setShowViewer(true);` -> o viewer so abre depois do POST, sem indicador no item clicado. Estado do modulo ativo e do viewer em useState (130-131), nao na URL: refresh ou Voltar do sistema perdem o modulo.
```

**Proposta.** Modelar o modulo ativo como subrota ou query (`/trails/:id?modulo=:moduleId`) abrindo o viewer via URL (push ao abrir, history.back ao fechar). Assim Voltar do sistema fecha o viewer e volta a trilha (junto com o hook de overlay), refresh reabre o mesmo modulo e links de 'continuar' do push/Dashboard apontam direto. Mostrar spinner no botao do modulo enquanto `startModuleMutation` roda e tratar falha com toast e sem abrir. Erro de 'trilha nao encontrada' usa BackLink 'Voltar para Trilhas'.

**Exemplo prático.**

Colaborador toca 'Continuar' na notificacao push '/trails/abc?modulo=m3': abre direto no modulo 3; Voltar fecha o modulo e mostra a trilha; Voltar de novo vai a /trails.
```tsx
const [sp,setSp]=useSearchParams(); const moduleId=sp.get('modulo');
const open=(m)=>setSp({modulo:m.id});           // push
const close=()=>navigate(-1) /* ou replace sem modulo */
```

**Benefícios.** Retomada de aprendizado com 1 toque (engajamento), Voltar previsivel no celular, link compartilhavel de modulo.

**Referência.** web.dev, URL as state: https://web.dev/articles/url-state ; NN/g, Back Button Expectations: https://www.nngroup.com/articles/back-button-ux/

**Aceite.** Playwright: abrir modulo -> URL contem ?modulo=id; `goBack()` fecha viewer e URL volta sem query; recarregar com ?modulo=id reabre o viewer.

### 26. Transicao direcional e sem blur no Voltar (e eliminar a animacao dupla)

- **Impacto:** baixo · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/components/navigation/PageTransition.tsx:19` · transicao ao voltar

**Como está hoje**

```
src/components/navigation/PageTransition.tsx:19-29 anima sempre `initial {opacity:0,y:10,blur 4px}` -> `exit {y:-10}`, igual para ir e voltar. App.tsx:223-311 envolve cada rota em `<PageTransition>` e PageShell.tsx (return) embrulha de novo em `<PageTransition>` (dupla camada), com `AnimatePresence mode="wait"` (App.tsx:221): saida 0,25 s + entrada 0,25 s. MobilePageLayout.tsx:62-69 ainda usa startViewTransition (useViewTransition.ts:17) -> tres animacoes. Nao ha `useReducedMotion` nas props framer (PageTransition.tsx); apenas CSS em src/index.css:1112 (NAO VERIFICADO se cobre framer-motion).
```

**Proposta.** Usar `useNavigationType()`: POP/voltar -> animacao curta (<=150 ms) que entra pela esquerda (x:-12) e sem blur; PUSH -> entra pela direita. Remover o wrapper duplicado (so no App ou so no PageShell), trocar `mode="wait"` por `popLayout`/sem espera e respeitar `prefers-reduced-motion` (MotionConfig reducedMotion="user"). Evitar filter:blur em mobile low-end (custo de GPU).

**Exemplo prático.**

Colaborador em celular medio toca Voltar: ve 0,5 s de fade+blur antes de a lista aparecer. Esperado: pagina anterior desliza da esquerda em ~150 ms.
```tsx
const dir = useNavigationType()==='POP' ? -1 : 1;
<motion.div initial={{opacity:0,x:12*dir}} animate={{opacity:1,x:0}} exit={{opacity:0}} transition={{duration: reduce?0:0.15}}/>
```

**Benefícios.** Voltar sente-se rapido e espacial (sabe-se para onde foi); menos enjoo/atraso para quem tem sensibilidade a movimento; melhor INP em aparelhos modestos.

**Referência.** Material Design 3, Motion (shared axis transitions): https://m3.material.io/styles/motion/transitions/transition-patterns ; WCAG 2.2 SC 2.3.3 Animation from Interactions: https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html

**Aceite.** Teste: com `prefers-reduced-motion` a duracao e 0; Profiler/Playwright: tempo ate novo conteudo montado <=200 ms no Voltar; um unico PageTransition no DOM (grep).

### 27. ESC e atalho 'Voltar' consistentes no desktop (gestor)

- **Impacto:** baixo · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/hooks/useKeyboardShortcuts.ts:49` · atalho de teclado / controle de fluxo

**Como está hoje**

```
src/hooks/useKeyboardShortcuts.ts:49-56 atalho 'Escape' com descricao "Fechar modal/voltar" cuja acao so faz `setShowHelp(false)` e tem o comentario `// Could also trigger navigation back`; o handler real (89-94) so fecha a ajuda. Nao ha atalho para voltar (grep `navigate(-1)` so em useNavigationHelpers e useSwipeBack). ModuleViewer.tsx:613 trata ESC por conta propria.
```

**Proposta.** Corrigir a descricao (promete 'voltar' mas nao faz) e adicionar 'Alt+Seta esquerda' (ja nativo no navegador, so documentar) e `g` + `b` = Voltar via useSmartBack. ESC na pagina (sem overlay, sem foco em input) NAO navega (evita perda de dados); ESC so fecha o overlay do topo (integrar com contador de overlays). Mostrar o atalho no tooltip do DesktopBackButton.

**Exemplo prático.**

Gestor desktop abre ajuda de atalhos (?): lista 'Esc = Fechar modal/voltar', mas Esc nao volta. Esperado: ajuda mostra 'G B = Voltar' funcional e Esc descrito como 'Fechar painel aberto'.
```ts
{ key:'b', description:'Voltar', action: goBack } // grupo G + tecla
```

**Benefícios.** Gestor/admin power user navega sem mouse; ajuda deixa de mentir; reduz fechamento acidental de form por ESC.

**Referência.** WCAG 2.2 SC 2.1.4 Character Key Shortcuts: https://www.w3.org/WAI/WCAG22/Understanding/character-key-shortcuts.html ; WAI-ARIA APG Keyboard interface: https://www.w3.org/WAI/ARIA/apg/practices/keyboard-interface/

**Aceite.** RTL: pressionar g depois b chama goBack uma vez; texto da ajuda confere com o comportamento; Esc sem overlay nao navega.

### 28. Corrigir `navigate()` durante render e destino nao preservado em SeasonalEventDetail

- **Impacto:** baixo · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/pages/SeasonalEventDetail.tsx:70` · deep link e Voltar / redirect sem entrada fantasma

**Como está hoje**

```
src/pages/SeasonalEventDetail.tsx:70-72 `if (!user) { navigate("/auth"); return null; }` chamado no corpo do componente (efeito colateral em render, push, sem `?redirect=`), em vez de usar ProtectedRoute; a rota esta em App.tsx:245 com `<ProtectedRoute>` (ja protege), logo o ramo e redundante e perigoso. A pagina nao tem botao Voltar (sem ArrowLeft; unico navigate('/') em 93 no estado de erro).
```

**Proposta.** Remover o `navigate('/auth')` de render (ProtectedRoute ja redireciona com replace e `?redirect=`, ProtectedRoute.tsx:65-66); caso se mantenha, mover para `<Navigate to='/auth' replace/>`. Adicionar BackLink 'Voltar para Conquistas/Eventos' (ver proposta do BackLink) e 404 amigavel quando o evento nao existe, com Voltar seguro.

**Exemplo prático.**

Sessao expira dentro de /eventos/42 no celular: hoje navigate push para /auth sem lembrar o evento; Voltar volta ao evento e rebate no /auth (laco). Esperado: /auth?redirect=/eventos/42 com replace; apos login volta ao evento.
```tsx
if (!user) return <Navigate to={`/auth?redirect=${encodeURIComponent(location.pathname)}`} replace />;
```

**Benefícios.** Evita laco Voltar<->/auth e aviso de React 'update during render'; colaborador volta ao evento apos relogar.

**Referência.** React docs, 'You Might Not Need an Effect' / side effects in render: https://react.dev/learn/you-might-not-need-an-effect ; React Router v7 Navigate: https://reactrouter.com/api/components/Navigate

**Aceite.** Teste: render sem usuario resulta em `Navigate` com replace e redirect param; nenhum navigate() chamado durante render (sem warning no console).

---

## Bloco 3 — Histórico de navegação e breadcrumbs

### 29. Devolver o usuario a pagina original apos login (returnTo)

- **Impacto:** medio · **Esforço:** S · **Checagem:** checado
- **Onde:** `src/pages/Auth.tsx:107` · returnTo apos login

**Como está hoje**

```
ProtectedRoute.tsx:65-66 grava o destino: `const currentPath = window.location.pathname + window.location.search; return <Navigate to={`${redirectTo}?redirect=${encodeURIComponent(currentPath)}`} replace />`. Auth.tsx:107 le: `new URLSearchParams(window.location.search).get("redirect") || "/"`, mas os submits fazem `navigate("/")` (Auth.tsx:167, 188, 208), o passkey faz `onSuccess={() => navigate("/")}` (306) e App.tsx:224 renderiza `user ? <Navigate to="/" replace /> : <Auth/>`. Inferencia (NAO verificado em runtime): ao logar, `user` fica truthy, a rota /auth vira Navigate para "/" e desmonta Auth antes do efeito da linha 105 usar o redirect.
```

**Proposta.** Criar helper `getSafeReturnTo(search)` em src/lib (aceita so caminho interno iniciando com '/' e nao '//', senao '/'). Usar o MESMO helper em: Auth.tsx (todos os navigate('/') de login, signup, 2FA e passkey), App.tsx:224-226 (`<Navigate to={getSafeReturnTo(location.search)} replace/>` para /auth, /forgot-password, /reset-password) e efeito da linha 105. Borda: redirect para rota que o role nao acessa cai em 'Acesso Negado' (ver proposta de pagina de acesso negado). Nao incluir /auth no returnTo (evita loop). Guardar tambem o `location.hash`.

AJUSTE DA REVISAO: Correções técnicas na proposta:

1) A linha carregante é src/App.tsx:224, nao Auth.tsx. Trocar apenas os `navigate("/")` de Auth.tsx (167/188/208/306) NÃO resolve: quando `user` vira truthy, App.tsx:224 troca o elemento da rota e o `<Navigate to="/">` ganha de qualquer navigate que a Auth tenha disparado, além de desmontar o componente. Fix mínimo = `<Navigate to={getSafeReturnTo(location.search)} replace />` em App.tsx:224 + o helper no efeito de Auth.tsx:107. Os navigate das linhas 167/188/208/306 podem passar a usar o helper por consistência, mas não são o que conserta.

2) O guard do helper está incompleto para OWASP. `startsWith('//')` não cobre `/\evil.com` nem `/%5Cevil.com` (navegador trata `\` como `/`), e `!r.startsWith('/auth')` é prefixo largo demais (barraria uma futura `/autorizacoes`). Versão correta:

export function getSafeReturnTo(search: string): string {
  const r = new URLSearchParams(search).get('redirect');
  if (!r || r[0] !== '/') return '/';
  if (/^[/\\]{2}/.test(r.slice(1)) || r[1] === '/' || r[1] === '\\') return '/';
  if (/[\u0000-\u001f\u007f]/.test(r)) return '/';
  const path = r.split(/[?#]/)[0];
  if (path === '/auth' || path === '/forgot-password' || path === '/reset-password') return '/';
  return r;
}

Não decodificar de novo: `URLSearchParams.get` já decodifica uma vez; um segundo `decodeURIComponent` reabre o bypass por `%252F%252F`.

3) Tirar "guardar o location.hash" do escopo. ProtectedRoute.tsx:65 só captura `pathname + search` — incluir hash exige um segundo edit lá, e o hash em /auth já é usado para os tokens do callback do Supabase (Auth.tsx:82-86 lê `access_token`/`refresh_token` de `window.location.hash`). Nenhuma rota do repo usa hash como deep link. Ganho zero, risco não zero.

4) Tirar a dependência da "pagina de acesso negado": ela já existe em ProtectedRoute.tsx:103-121 e renderiza inline (não redireciona), então redirect para rota sem permissão já cai numa tela tratada, sem loop.

5) Buraco que a proposta não cobre: login com Google continua perdendo o destino. Auth.tsx:225 usa `redirect_uri: window.location.origin`, ou seja volta sempre em "/". Para cobrir, o returnTo teria que ir no `redirect_uri` (`${window.location.origin}${returnTo}`) — se não for fazer, declarar na PR que Google fica de fora.

6) Aceite mais barato e igualmente válido: a Auth.tsx tem dependências pesadas (supabase, lovable, twoFactorService, checkIpAccess) e não existe nenhum teste RTL dela hoje (só há src/test/*.test.ts de autoria de conteúdo). Testar a page inteira exige mocar meia dúzia de módulos. Trocar o aceite por: (a) teste unitário do helper com os casos `/campanhas/x?aba=ranking` -> igual, `https://evil.com` -> '/', `//evil.com` -> '/', `/\evil.com` -> '/', `/auth` -> '/', ausente -> '/'; (b) um teste com MemoryRouter montando só o elemento da rota /auth com `user` truthy e `?redirect=/campanhas/x`, afirmando que a URL final é /campanhas/x.

**Exemplo prático.**

Gestora recebe link de WhatsApp /campanhas/abc/ranking-equipes, sessao expirada -> /auth?redirect=%2Fcampanhas%2Fabc%2Franking-equipes -> digita senha -> hoje cai no Dashboard e precisa achar a campanha; depois cai direto no ranking.
```ts
export function getSafeReturnTo(search: string) {
  const r = new URLSearchParams(search).get('redirect');
  return r && r.startsWith('/') && !r.startsWith('//') && !r.startsWith('/auth') ? r : '/';
}
```

**Benefícios.** Negocio: links de notificacao/e-mail/WhatsApp convertem em acao (resgate, pesquisa, campanha) em vez de morrer no login. Usuario: nao precisa reencontrar a tela; menos abandono apos sessao expirada.

**Referência.** NN/g, 'Login walls' e fluxo de retorno; OWASP Unvalidated Redirects https://cheatsheetseries.owasp.org/cheatsheets/Unvalidated_Redirects_and_Forwards_Cheat_Sheet.html

**Aceite.** Teste (vitest/RTL com MemoryRouter): deslogado em /campanhas/x?aba=ranking, apos signIn mockado a URL final e /campanhas/x?aba=ranking; redirect=https://evil.com e redirect=//evil.com resultam em '/'.

<details><summary>Checagem do estado atual</summary>

Tudo que a proposta descreve confere literalmente no HEAD b214547 (o briefing cita 6bde6fc; o repo está em b214547).

1) Quem grava o destino — src/components/rbac/ProtectedRoute.tsx:64-66: `if (!user) { const currentPath = window.location.pathname + window.location.search; return <Navigate to={`${redirectTo}?redirect=${encodeURIComponent(currentPath)}`} replace />; }` com `redirectTo = "/auth"` (linha 47). São 83 ocorrências de ProtectedRoute em src/App.tsx, logo o parâmetro é escrito em praticamente toda rota.

2) Quem lê — src/pages/Auth.tsx:105-109: `useEffect(() => { if (!authLoading && user) { const redirect = new URLSearchParams(window.location.search).get("redirect") || "/"; navigate(redirect, { replace: true }); } }, [user, authLoading, navigate]);`

3) Quem atropela — src/App.tsx:224: `<Route path="/auth" element={user ? <Navigate to="/" replace /> : <PageTransition><Auth /></PageTransition>} />` (idem 225 /forgot-password e 226 /reset-password). Quando `user` fica truthy, o elemento da rota /auth deixa de ser `<Auth/>`, o componente desmonta e o `<Navigate to="/">` vence — o efeito da linha 105 nunca entrega o destino. Reforço na própria Auth.tsx:114: `if (authLoading || user) return <AuthLoadingScreen />;`.

4) Os navigate hardcoded existem exatamente nas linhas citadas: Auth.tsx:167 (login sem 2FA), 188 (signup), 208 (2FA) e 306 (`<PasskeyLogin defaultEmail={email} onSuccess={() => navigate("/")} />`), todos `navigate("/")`.

5) Não está resolvido em nenhum outro lugar: grep em todo src por `"redirect"` / `redirect=` retorna só 2 ocorrências — ProtectedRoute.tsx:66 (escreve) e Auth.tsx:107 (lê). Não existe helper de returnTo em src/lib nem src/hooks. src/hooks/useAuth.tsx:118 e 122 fazem `window.location.href = "/auth"` no signOut (sem redirect, correto). Nada do shadcn/Radix toca nisso — é react-router puro.

Conclusão: o `?redirect=` é código morto hoje. A inferência da proposta está certa, e a causa raiz é App.tsx:224, não Auth.tsx:107.

O que a proposta erra: a "pagina de acesso negado" que ela trata como dependência JÁ EXISTE inline em ProtectedRoute.tsx:103-121 (`<h1 className="text-2xl font-bold mb-2">Acesso Negado</h1>` + `<Link to="/">Voltar ao Dashboard</Link>`), e esse caminho renderiza em vez de redirecionar — logo não há risco de loop por role negada.

Impacto real: os deep links existem de fato (public/sw.js:112-120 monta `url = '/achievements'` / `'/profile'` e public/sw.js:183-184 faz `clients.openWindow(url)`), e a rota do exemplo existe (src/App.tsx:310 `/campanhas/:id/ranking-equipes`). Mas o fallback é o Dashboard com navegação completa, não um beco sem saída, e só afeta quem clica com sessão expirada — friccao, nao bloqueio. "alto" está inflado; é medio. Esforço S confere: o conserto carregante é 1 helper + App.tsx:224 + Auth.tsx:107.

Nada quebra: `location` já está no escopo de AnimatedRoutes (src/App.tsx:217 `const location = useLocation();`), nenhuma rota sai do ar, nenhum atalho ou foco do Radix é tocado.

</details>

### 30. Abas da Loja e do Admin na URL (?tab=)

- **Impacto:** medio · **Esforço:** S · **Checagem:** checado
- **Onde:** `src/pages/AdminPanel.tsx:81` · aba ativa na URL

**Como está hoje**

```
AdminPanel.tsx:81 `const [activeTab, setActiveTab] = useState("overview");` e AdminPanel.tsx:131 `<Tabs value={activeTab} onValueChange={setActiveTab}>`. Shop.tsx:122 `<Tabs defaultValue="shop" className="space-y-8">` (sem estado controlado nem URL). Em todo o src so 6 paginas usam useSearchParams (Runbook, ActionPlans, ResetPassword, IncidentMetrics, ExecutiveMonthlyReport, Postmortems) - Admin e Loja nao.
```

**Proposta.** Criar hook `useUrlState(key, default, {replace:true})` baseado em useSearchParams e usa-lo para a aba. Admin: `?tab=users|rewards|...`; Loja: `?tab=history`. Valor invalido na URL cai no default. Troca de aba usa `replace` (nao empilha historico). Borda: preservar os outros params ao trocar; abas dependentes de role nao devem abrir via URL se o usuario nao tem acesso.

AJUSTE DA REVISAO: 1) Corrija exemplo e aceite: não há aba `rewards` em `/admin`. Use valor real de `src/components/admin/AdminTabsList.tsx:9-31`, ex.: aceite = "Abrir `/admin?tab=users` mostra Usuários; F5 mantém; Voltar sai de /admin em vez de percorrer cada troca de aba". O cenário "edita item de recompensa e volta" é navegação entre rotas (`/admin` → `/loja/admin`, App.tsx:305), não troca de aba — o ganho real em /admin é voltar de qualquer rota/sidebar para a aba onde o admin estava (hoje sempre cai em `overview`, AdminPanel.tsx:81). 2) Não crie o hook do zero: generalize o padrão já existente em `src/hooks/useGoalBetUrlSync.ts` + `src/lib/goalBetUrlState.ts` (precedência URL > default, `replace: true`, remoção do param no default, preservação de params de terceiros) para não ficar com duas convenções de query string no repo. 3) O snippet está tecnicamente arriscado: `setSp(p => { p.set(...); return p; })` muta a instância memoizada devolvida por `useSearchParams` (react-router-dom ^7.18.6, package.json:98). Use cópia: `setSp(prev => { const next = new URLSearchParams(prev); v === def ? next.delete(key) : next.set(key, v); return next; }, { replace: true })`. 4) Whitelist: exporte o array `tabs` de AdminTabsList.tsx e valide contra `tabs.map(t => t.value)`; valor desconhecido cai em `overview`. Decida o que fazer com `AdminPanel.tsx:183` (`TabsContent value="penalties"` sem trigger): ou some da whitelist (fica inalcançável como hoje), ou ganha trigger — não deixe `?tab=penalties` abrindo painel sem aba acesa. 5) Remova da descrição a borda "abas dependentes de role": AdminTabsList renderiza as 22 abas sem checagem de role e a página inteira já é `requiredRole="admin"` (App.tsx:270, AdminPanel.tsx:199) — não há aba por role para proteger. 6) Na Loja, se for mexer, sincronize junto o `activeCategory` (`src/pages/Shop.tsx:35`, valores `all|product|benefit|experience`, botões em Shop.tsx:143-150): é o filtro que o usuário realmente perde, e sozinho o toggle de 2 abas não justifica o PR. 7) Impacto `alto` está inflado: beneficia só admin (rota admin-only) e um toggle de 2 abas na Loja; `medio` com esforço S.

**Exemplo prático.**

Admin esta em Painel Admin > Recompensas, clica em Editar item, volta: hoje reabre em 'overview'; com URL volta em ?tab=rewards. Pode mandar o link '/admin?tab=users' ao RH.
```ts
export function useUrlState(key: string, def: string) {
  const [sp, setSp] = useSearchParams();
  const value = sp.get(key) ?? def;
  const set = (v: string) => setSp(p => { v === def ? p.delete(key) : p.set(key, v); return p; }, { replace: true });
  return [value, set] as const;
}
```

**Benefícios.** Admin em tela densa retoma o trabalho no ponto certo; links compartilhaveis para suporte e treinamento.

**Referência.** NN/g 'Tabs, Used Right' https://www.nngroup.com/articles/tabs-used-right/ ; WCAG 2.2 SC 2.4.5 Multiple Ways

**Aceite.** Abrir /admin?tab=rewards mostra Recompensas; F5 mantem; Voltar nao percorre cada troca de aba.

<details><summary>Checagem do estado atual</summary>

Os três fatos citados conferem literalmente: `src/pages/AdminPanel.tsx:81` `const [activeTab, setActiveTab] = useState("overview");`; `src/pages/AdminPanel.tsx:131` `<Tabs value={activeTab} onValueChange={setActiveTab}>`; `src/pages/Shop.tsx:122` `<Tabs defaultValue="shop" className="space-y-8">` (abas `shop` em Shop.tsx:141 e `history` em Shop.tsx:188, sem estado controlado). `activeTab` só aparece em AdminPanel.tsx:81 e :131 (grep) — ou seja, nada troca de aba programaticamente hoje, a reescrita é puramente aditiva. NÃO está resolvido em outro lugar, mas o inventário da proposta está incompleto: além das 6 páginas, existe `src/hooks/useGoalBetUrlSync.ts:26` `const [searchParams, setSearchParams] = useSearchParams();` com exatamente o padrão pedido já implementado e documentado ("A URL é reescrita com `replace` para não poluir o histórico... parâmetros no padrão são removidos", useGoalBetUrlSync.ts:21-24, apoiado em `src/lib/goalBetUrlState.ts` que preserva params de terceiros) — é o precedente a generalizar, não um hook a inventar do zero. Não quebra nada: `src/App.tsx:222` `<Routes location={location} key={location.pathname}>` usa pathname (não `location.key`), então mudar `?tab=` não remonta a página nem redispara `PageTransition`; Radix `Tabs` controlado via `value`/`onValueChange` mantém roving tabindex e `aria-selected` (`src/components/ui/tabs.tsx` é wrapper puro de `@radix-ui/react-tabs`); nenhum atalho ou link depende de `tab=` (grep em GlobalSearch.tsx, useNavigationHelpers.ts, AppSidebar.tsx: zero ocorrências). ERRO FACTUAL da proposta: não existe aba "rewards"/Recompensas no `/admin`. As 22 abas estão em `src/components/admin/AdminTabsList.tsx:9-31` (`overview, metrics, users, departments, organization, alerts, pdi-alerts, history, leagues, goals, surveys, feedback, announcements, celebrations, mood, positions, ninebox, pdi, enps, ip-whitelist, rbac, password-reset`); Recompensas é rota separada `/loja/admin` (`src/App.tsx:305`, alcançada pelo QuickLink em AdminPanel.tsx:92). Logo o `exemplo_pratico` e o `aceite` ("Abrir /admin?tab=rewards mostra Recompensas") são impossíveis de cumprir como escritos. Dois detalhes de implementação que a proposta não viu: (1) `AdminPanel.tsx:183` `<TabsContent value="penalties"><PenaltyRulesManager /></TabsContent>` é conteúdo órfão — não há trigger `penalties` em AdminTabsList.tsx, então `?tab=penalties` renderizaria o painel sem aba acesa; (2) o array `tabs` de AdminTabsList.tsx:9 não é exportado, então a whitelist de valores válidos exige exportá-lo. Escopo/impacto: `/admin` é `requiredRole="admin"` (App.tsx:270 + AdminPanel.tsx:199), público pequeno; a Loja tem só 2 abas, ganho quase nulo. O repo tem 23 páginas com `Tabs` (grep em src/pages/*.tsx), e a proposta cobre 2.

</details>

### 31. Preservar returnTo no login com Google (OAuth) e no reset de senha

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/pages/Auth.tsx:225` · returnTo apos login

**Como está hoje**

```
Auth.tsx:225: `lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin })` - o retorno vai para a raiz do site e perde o `?redirect=`. Auth.tsx:94 limpa a URL com `window.history.replaceState({}, document.title, window.location.pathname)` no callback, tambem descartando a query.
```

**Proposta.** Antes de abrir o OAuth, gravar o returnTo seguro em sessionStorage (`tg:returnTo`, com TTL de 10 min) e, no callback (Auth.tsx ~85-100) e quando App renderizar a raiz autenticada, consumir a chave uma unica vez e dar `navigate(returnTo, {replace:true})`. Em /forgot-password e /reset-password manter o mesmo mecanismo. Borda: usuario abre dois logins em abas diferentes (usar a chave mais recente); chave expirada -> '/'. Nunca guardar token ou dado pessoal, so o caminho.

**Exemplo prático.**

Colaborador mobile clica no push 'Nova pesquisa de clima' (/clima), esta deslogado, escolhe 'Entrar com Google' -> volta ao Google e cai em /clima, nao no Dashboard.
```ts
sessionStorage.setItem('tg:returnTo', JSON.stringify({p: getSafeReturnTo(location.search), t: Date.now()}));
```

**Benefícios.** Fecha o buraco do returnTo no metodo de login mais usado em celular; reduz suporte do tipo 'cliquei no aviso e fui parar na home'.

**Referência.** OAuth 2.0 BCP (state/redirect) https://datatracker.ietf.org/doc/html/rfc9700 ; NN/g 'Don't lose user context'

**Aceite.** Teste unitario do helper (grava/consome uma vez/expira). Manual: deslogado abrir /clima, entrar com Google, URL final /clima.

### 32. Restaurar scroll tambem em containers internos (Dashboard com overflow-auto)

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/pages/Index.tsx:167` · restauracao de scroll

**Como está hoje**

```
Index.tsx:167: `<div id="main-content" className={`flex-1 overflow-auto relative z-10 ...`}` - o Dashboard rola dentro de um div, nao na janela. useScrollRestoration usa apenas `window.scrollY` / `window.scrollTo` (useNavigationHelpers.ts:41, 52), portanto nunca salva nem restaura a posicao do Dashboard.
```

**Proposta.** Generalizar o hook para aceitar um `scrollRef` (`useScrollRestoration({ container: ref })`) e registrar o container `#main-content` do Dashboard e de qualquer layout com overflow proprio (checar PageShell/MobilePageLayout). Chave por `location.key`. Borda: ScrollToTopFAB (mobile/ScrollToTopFAB.tsx) deve observar o mesmo container, senao o botao some/erra.

**Exemplo prático.**

Colaborador rola o Dashboard ate 'Desafio semanal', abre Conquistas e volta: hoje volta ao topo; passa a voltar ao Desafio.
```tsx
const ref = useRef<HTMLDivElement>(null);
useScrollRestoration({ container: ref });
<div id="main-content" ref={ref} className="overflow-auto ...">
```

**Benefícios.** A tela mais visitada deixa de 'resetar' a cada retorno; ganho direto no mobile, onde rolar e caro.

**Referência.** Material Design 3 - Navigation: 'preserve state when navigating back' https://m3.material.io/foundations/adaptive-design/large-screens/navigation ; Apple HIG Navigation https://developer.apple.com/design/human-interface-guidelines/navigation

**Aceite.** Rolar Dashboard 600px, ir a /conquistas, Voltar: scrollTop de #main-content ~600.

### 33. Breadcrumb/voltar no celular: trilha de contexto em vez de 'Visualizando X'

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/components/navigation/PageShell.tsx:101` · breadcrumb mobile

**Como está hoje**

```
PageShell.tsx:101-107 renderiza breadcrumbs so no desktop `{!isMobile && !hideBreadcrumbs && <GlobalBreadcrumbs .../>}`; no mobile mostra apenas `Visualizando {title}` (linhas ~103-106). O botao voltar do PageShell e `{!isMobile && !hideBackButton && <DesktopBackButton .../>}` (linha ~96); no mobile depende de MobileHeader (NAO lido) e do gesto de borda.
```

**Proposta.** No mobile mostrar o ultimo ancestral como link compacto ('< Trilhas') acima do titulo, usando o mesmo routeConfig do breadcrumb (parent). Alvo de toque >= 44x44 px. Em niveis 3+ mostrar so o pai imediato. Remover o texto 'Visualizando' (nao agrega).

**Exemplo prático.**

Colaborador em /campanhas/ID ve '< Campanhas' fixo no cabecalho e toca para subir um nivel, sem depender do gesto de borda nem do historico.
```tsx
{isMobile && parent && <Link to={parent.path} className="min-h-11 inline-flex items-center"><ChevronLeft/>{parent.label}</Link>}
```

**Benefícios.** Orientacao em celular sem ocupar espaco; reduz abandono por desorientacao em paginas de nivel 3.

**Referência.** Apple HIG Navigation bars (back button com titulo do pai) https://developer.apple.com/design/human-interface-guidelines/navigation-bars ; WCAG 2.2 SC 2.5.8 Target Size (Minimum)

**Aceite.** Em viewport 375px /campanhas/:id mostra '< Campanhas' com altura >= 44px e navega para /campanhas.

### 34. Mover foco e anunciar a pagina nova a cada troca de rota (SPA a11y)

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/components/navigation/PageShell.tsx:74` · entrada de rota / foco

**Como está hoje**

```
PageShell.tsx:74-76 so faz `window.scrollTo(0, 0)` com comentario 'Focus management' e `<main className="focus:outline-none" tabIndex={-1}>` (linha ~139) mas nunca chama `.focus()`. SkipLinks.tsx:16 aponta para `#main-content`, que so existe em Index.tsx:167 (`grep 'id="main-content"' src` so retorna Index e uma story): em ~60 paginas com PageShell o skip link nao tem alvo.
```

**Proposta.** Dar `id="main-content"` ao <main> do PageShell e demais layouts; em mudanca de pathname (nao de query) focar o <h1> da pagina (tabIndex -1) e atualizar uma live region `aria-live=polite` com o titulo. Nao roubar foco em POP com scroll restaurado nem quando o foco ja esta num campo (ex.: busca). Respeitar `prefers-reduced-motion` no PageTransition.

**Exemplo prático.**

Usuario de teclado/leitor de tela abre 'Trilhas': hoje o foco fica no link anterior da sidebar e nada e anunciado; passa a ouvir 'Trilhas de aprendizado' e Tab vai direto ao conteudo.
```tsx
const h1 = useRef<HTMLHeadingElement>(null);
useEffect(() => { h1.current?.focus({ preventScroll: true }); }, [location.pathname]);
```

**Benefícios.** Cumprimento de acessibilidade em SPA; skip link funcional; navegacao por teclado coerente.

**Referência.** WCAG 2.2 SC 2.4.1 Bypass Blocks e 4.1.3 Status Messages https://www.w3.org/WAI/WCAG22/Understanding/bypass-blocks.html ; Gov.UK 'Accessible SPA routing' (pattern)

**Aceite.** Teste: apos navigate, document.activeElement e o h1; `#main-content` existe em todas as rotas autenticadas.

### 35. Evitar historico empilhado: usar replace em trocas de estado da mesma tela

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/components/mobile/MobileBottomNav.tsx:55` · push vs replace

**Como está hoje**

```
Unico padrao com replace e ActionPlans.tsx:67 `setSearchParams(next, { replace: true })` e IncidentMetrics.tsx:66. Fora dessas, o app nao tem politica: App.tsx:222 usa `key={location.pathname}` (remonta so por pathname, ok) mas Auth.tsx:167,188,208 usam `navigate("/")` sem replace apos login (fica /auth no historico: Voltar leva de volta ao login ja logado, onde App.tsx:224 redireciona de novo). MobileBottomNav.tsx:~55 `navigate(path)` e sidebar tambem sempre push, inclusive ao tocar na aba ja ativa.
```

**Proposta.** Regra unica documentada em docs/agentes: (a) mudanca de filtro/aba/pagina = replace; (b) selecionar item de lista -> detalhe = push; (c) login/logout/redirect = replace; (d) tocar na aba/item ja ativo da navegacao = nao navega (ou rola ao topo). Aplicar em MobileBottomNav, SidebarNavGroup, Auth e nos novos useUrlState. Borda: manter push quando a rota muda de fato.

**Exemplo prático.**

Colaborador toca 5 vezes em 'Metas' na barra inferior: hoje cria 5 entradas (Voltar 5x ainda mostra Metas); passa a ignorar e a rolar ao topo. Apos login, Voltar nao volta ao formulario de login.
```ts
const go = (p: string) => location.pathname === p ? window.scrollTo({top:0,behavior:'smooth'}) : navigate(p);
```

**Benefícios.** Voltar do navegador/gesto previsivel; menos 'preso em loop'.

**Referência.** web.dev 'History API: pushState vs replaceState' https://developer.mozilla.org/en-US/docs/Web/API/History/replaceState ; Material Design 3 - Navigation bar: 'tapping the active destination scrolls to top' https://m3.material.io/components/navigation-bar/guidelines

**Aceite.** Teste: 5 cliques em um item ativo nao aumentam history.length; login usa replace.

### 36. Gesto de voltar na borda nao deve concorrer com carrosseis nem sobrepor o do navegador

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/hooks/useSwipeNavigation.ts:20` · gesto de voltar mobile

**Como está hoje**

```
useSwipeNavigation.ts:20-37: `touch.clientX < edgeSize` (30px) com `deltaX > threshold (50)` e `deltaY < threshold` chama `goBack()` a qualquer rota, inclusive '/' (Dashboard) e /auth, sem checar `target` (carrossel/swipeable) e sem desfazer feedback visual. Ativado globalmente em App.tsx:212 (`useSwipeNavigation()`). iOS Safari e Android 14+ ja tem gesto de voltar nativo na borda, gerando voltar duplo. As deps do efeito (linha 41) omitem goBack/haptic.
```

**Proposta.** Desligar o gesto customizado em modo PWA standalone iOS/Android que ja possui o nativo (detectar `display-mode: standalone` + UA), manter apenas onde nao ha gesto nativo. Ignorar quando o toque comecou dentro de `[data-no-swipe-back]`, input, carrossel (SwipeableCard/SwipeableListItem) ou quando a rota e raiz. Corrigir deps do efeito. Sem 'haptic' se nao navegar.

**Exemplo prático.**

Colaborador arrasta um cartao SwipeableListItem perto da borda esquerda: hoje pode disparar Voltar e sair da tela; passa a so arrastar o cartao.
```ts
if ((e.target as HTMLElement).closest('[data-no-swipe-back],input,textarea')) return;
if (location.pathname === '/') return;
```

**Benefícios.** Elimina voltar duplo ou acidental no principal dispositivo do colaborador.

**Referência.** Apple HIG - Gestures (edge swipe reservado ao sistema) https://developer.apple.com/design/human-interface-guidelines/gestures ; Android 'Gesture navigation: back' https://developer.android.com/design/ui/mobile/guides/foundations/system-bars

**Aceite.** Teste do hook: swipe de borda em '/' nao chama goBack; toque iniciado em [data-no-swipe-back] idem.

### 37. Restaurar scroll so no voltar/avancar e rolar ao topo em navegacao nova

- **Impacto:** medio · **Esforço:** M · **Checagem:** checado
- **Onde:** `src/hooks/useNavigationHelpers.ts:34` · restauracao de scroll

**Como está hoje**

```
useNavigationHelpers.ts:34-63: o Map `scrollPositions` e por `location.pathname` e restaura SEMPRE que o pathname muda: `const savedPosition = scrollPositions.current.get(location.pathname); if (savedPosition !== undefined) { requestAnimationFrame(() => window.scrollTo(0, savedPosition)) } else { window.scrollTo(0, 0) }`. Nao usa `useNavigationType()` nem `location.key`. O hook roda em App.tsx:210-214 (ScrollRestorationProvider) E de novo em PageShell.tsx:71 `useScrollRestoration();` seguido de PageShell.tsx:74-76 `window.scrollTo(0, 0)` no mount (efeitos competindo).
```

**Proposta.** Reescrever o hook com chave `location.key` (nao pathname) e `useNavigationType()`: em POP restaura o valor salvo para aquela entrada de historico; em PUSH/REPLACE rola ao topo (ou para o elemento do `#hash`). Salvar com listener de scroll throttled (rAF) e no cleanup, em sessionStorage (sobrevive a F5). Remover o hook duplicado do PageShell e o scrollTo(0,0) do mount. Borda: conteudo assincrono ainda sem altura na restauracao - tentar ate ~1s ou ate `document.body.scrollHeight >= alvo`; trocar de aba via ?tab nao deve rolar.

AJUSTE DA REVISAO: A direção está certa (chave por entrada de histórico + tipo de navegação), mas três pontos da proposta estão tecnicamente errados e dois quebram coisa que existe:

1. ERRADO — onde restaurar. O trecho de código da proposta (`useEffect` no provider com `rAF`) não funciona neste app: com 85 páginas `lazy` + `AnimatePresence mode="wait"` de 0,3s, o efeito do provider roda antes de a página nova montar; o alvo ainda não tem altura e o `scrollTo` é descartado. A restauração tem de acontecer DEPOIS do mount do conteúdo (no PageShell, ou no provider com a espera/retry que a proposta só previu como "borda" — aqui ela é o caminho principal, não a borda).

2. QUEBRA — REPLACE não pode rolar ao topo. `src/pages/ActionPlans.tsx:67`, `src/pages/IncidentMetrics.tsx:66` e `src/pages/ExecutiveMonthlyReport.tsx:108` fazem `setSearchParams(next, { replace: true })` para seleção/filtro. REPLACE gera `location.key` NOVO, então a regra "PUSH/REPLACE → rola ao topo" joga o usuário ao topo a cada clique de filtro — exatamente o que a proposta queria evitar. Regra correta: POP → restaura; PUSH → topo; REPLACE → não mexe no scroll.

3. QUEBRA — hash. Hoje o efeito é keyed em `location.pathname`, então navegação só de hash NÃO dispara scroll. Com `location.key` ela passa a disparar e briga com `src/pages/SecurityRunbook.tsx:325-335` (`el.scrollIntoView({ behavior: "smooth", block: "start" })`). Se o hook for mexer em `#hash`, tem de ceder quando a página já trata o hash; o mais seguro é não tratar hash no hook.

4. Remover `PageShell.tsx:64` (instância morta) e `PageShell.tsx:66-68` só no MESMO commit em que a restauração passar a funcionar — senão, sem nada resetando, a página nova herda o offset da anterior (pior que hoje).

5. Faltou: `history.scrollRestoration = "manual"` (hoje ausente no repo), senão o browser continua concorrendo em POP e F5.

6. `sessionStorage` por `location.key` sobrevive ao F5 — isso está certo: o React Router lê a chave de `history.state` (`node_modules/react-router/dist/development/chunk-6KYCQHYJ.mjs:144` `globalHistory.state && globalHistory.state.key || "default"`), que o browser preserva no reload. Mas precisa de TTL/limite, senão a chave acumula sem fim.

7. Troque a referência a `<ScrollRestoration>` do React Router: ela exige data router (`createBrowserRouter`) e o app usa `<BrowserRouter>` em `src/App.tsx:319` — citá-la como solução induz a erro.

8. Impacto: rebaixar de alto para médio e reescrever o exemplo. O ganho real é "Voltar deixa de perder a posição em listas longas"; o sintoma "abre já rolada" que a proposta vende não ocorre nas 60 páginas com PageShell, inclusive a Loja do próprio exemplo.

**Exemplo prático.**

Admin rola a Loja ate o item 40, clica em 'Administrar Loja' (hoje abre ja rolado ate a posicao antiga de /loja/admin, se visitou antes) e depois aperta Voltar: Loja reabre exatamente no item 40; abrir uma pagina nova sempre comeca no topo.
```ts
const type = useNavigationType();
useEffect(() => {
  const y = type === 'POP' ? Number(sessionStorage.getItem('scroll:'+location.key)) : 0;
  requestAnimationFrame(() => window.scrollTo(0, y || 0));
}, [location.key]);
```

**Benefícios.** Usuario nao se perde em listas longas (loja, feed, logs de auditoria); elimina o 'pulo' ao abrir pagina nova ja rolada.

**Referência.** web.dev 'Back/forward cache' e comportamento de history.scrollRestoration https://web.dev/articles/bfcache ; React Router <ScrollRestoration> https://reactrouter.com/en/main/components/scroll-restoration

**Aceite.** Teste do hook com MemoryRouter: PUSH -> scrollTo(0,0); POP -> scrollTo(valor salvo da entrada). Manual: rolar /loja, abrir item, Voltar, mesma posicao.

<details><summary>Checagem do estado atual</summary>

O código descrito confere, mas o EFEITO descrito não.

Confere (li agora):
- `src/hooks/useNavigationHelpers.ts:34-63` é literalmente o que a proposta cita: `scrollPositions = useRef<Map<string, number>>(new Map())` (L36), salva em `scrollPositions.current.set(location.pathname, window.scrollY)` (L41) e no efeito L53-62 `const savedPosition = scrollPositions.current.get(location.pathname); if (savedPosition !== undefined) { requestAnimationFrame(() => { window.scrollTo(0, savedPosition); }); } else { window.scrollTo(0, 0); }`. Não há `useNavigationType` nem `location.key` no arquivo.
- Duplicação existe: `src/App.tsx:210-213` `function ScrollRestorationProvider(...) { useScrollRestoration(); useSwipeNavigation(); }`, montado em `src/App.tsx:323`; e `src/components/navigation/PageShell.tsx:64` `useScrollRestoration();` seguido de `PageShell.tsx:66-68` `useEffect(() => { window.scrollTo(0, 0); }, []);`. Linhas da proposta estão deslocadas (ela diz 71 e 74-76; são 64 e 66-68).

NÃO confere (o sintoma e o exemplo):
1. O `Map` é `useRef` por INSTÂNCIA do hook. Em `PageShell` a instância morre a cada rota, porque `src/App.tsx:222` monta `<Routes location={location} key={location.pathname}>` — logo o Map do PageShell está SEMPRE vazio e aquela instância só faz `window.scrollTo(0, 0)`. `PageShell.tsx:64` é peso morto que duplica o `scrollTo(0,0)` de duas linhas abaixo.
2. Quem escreve por ÚLTIMO é o PageShell, não o provider. As 85 páginas são lazy (`src/App.tsx:30` `const Profile = lazy(() => import("./pages/Profile"));`, 85 ocorrências de `lazy(`) dentro de `<Suspense>` (`App.tsx:324`) e de `<AnimatePresence mode="wait">` (`App.tsx:220`) com saída de 0,3s (`src/components/navigation/PageTransition.tsx:60-62` `duration: 0.3`). O efeito do provider (e seu `requestAnimationFrame`) dispara no commit da troca de rota, ANTES de a página nova existir; o `scrollTo(0,0)` do PageShell roda depois, no mount. Resultado: nas 60 páginas com PageShell (`grep -rln PageShell src/pages` = 60) a página abre no TOPO — e o Voltar também não restaura nada.
3. O `exemplo_pratico` cita exatamente páginas com PageShell: `src/pages/Shop.tsx:62` `<PageShell`, rotas `/loja` e `/loja/admin` em `src/App.tsx:244` e `:305`. Então "hoje abre já rolado até a posição antiga de /loja/admin" é falso ali. O problema real é o oposto: o Voltar perde a posição.
4. Nada no repo desliga a restauração nativa: `grep -rn "scrollRestoration" src/ index.html` = 0 resultados, ou seja `history.scrollRestoration` segue `auto` e o browser também mexe no scroll.

Não está resolvido em outro lugar: não há teste do hook (`find src -name "*useNavigationHelpers*"` → só o próprio arquivo), não há container de scroll próprio (`overflow-y-auto` ausente em `PageShell.tsx`, `MobilePageLayout.tsx`, `index.css`, `App.tsx` → o scroller é a janela) e `<ScrollRestoration>` do React Router não serve: o app usa `<BrowserRouter>` (`src/App.tsx:319`), não data router — apesar de o pacote instalado ser react-router-dom 7.18.6 (não v6, como diz o contexto da tarefa).

</details>

### 38. Filtro de categoria da Loja e busca de logs na URL (padrao em varias telas)

- **Impacto:** medio · **Esforço:** M · **Checagem:** checado
- **Onde:** `src/pages/Shop.tsx:35` · filtros e busca na URL

**Como está hoje**

```
Shop.tsx:35 `const [activeCategory, setActiveCategory] = useState<"all" | RewardCategory>("all");` (filtro aplicado em Shop.tsx:46). AuditLogs.tsx:24 `const [searchQuery, setSearchQuery] = useState("");` com selectedAction/selectedUserId/startDate/endDate tambem em useState (linhas 31-48; so ha SavedFiltersBar, nao URL). AdminPanel.tsx:82 `searchQuery` idem. Lista de arquivos com o padrao: Shop.tsx, AuditLogs.tsx, AdminPanel.tsx, GlobalSearch.tsx:32-36 (busca/filtros em useState), LearningTrails.tsx, Leagues.tsx, SocialFeed.tsx, Achievements.tsx (NAO li os quatro ultimos: verificar antes).
```

**Proposta.** Aplicar `useUrlState` (proposta da aba) aos filtros: Loja `?cat=`, AuditLogs `?q=&action=&user=&from=&to=`, Trilhas `?cat=&dif=`. Busca de texto: estado local + debounce 300 ms gravando com `replace`. Filtro vazio some da URL. Borda: datas validadas (ISO) ao ler; params desconhecidos ignorados; ao 'Limpar filtros' remover as chaves.

AJUSTE DA REVISAO: Impacto baixado de alto para medio: (1) a Loja tem 4 categorias num unico grid (Shop.tsx:144-148: TODOS/PRODUTOS/BENEFICIOS/EXPERIENCIAS) — perder o filtro custa um clique, nao ha retrabalho; (2) AuditLogs e so admin (src/App.tsx:235 `requiredRole="admin"`), entao "colar a URL para o colega" so funciona entre admins, e o retrabalho de refiltrar ja tem solucao em producao (SavedFiltersBar); (3) o ganho que sobra e Voltar preservando o filtro e link compartilhavel.

Correcoes tecnicas da proposta:
1. Loja: `?cat=` restaura a categoria mas NAO a aba — src/pages/Shop.tsx:122 `<Tabs defaultValue="shop">` e nao controlado, ou seja voltar de /loja cai sempre em "shop" mesmo que o usuario estivesse em "Histórico". Inclua `?tab=shop|history` com `value`/`onValueChange`, senao o aceite "mesma lista" falha para quem estava no historico.
2. Trilhas: os params nao sao `?cat=&dif=`. Os filtros reais sao src/pages/LearningTrails.tsx:34 `selectedDepartment` e :35 `activeTab` (all|enrolled|completed|available) → use `?dep=&tab=`. Nao existe filtro de dificuldade nessa pagina (difficultyFilter existe so em GlobalSearch.tsx:34).
3. Tire Leagues.tsx e Achievements.tsx do escopo: Leagues nao tem filtro algum (0 useState) e Achievements usa Tabs nao controlado sem estado proprio. Incluir Achievements exigiria converter Radix Tabs de `defaultValue` para `value`/`onValueChange` — mudanca de comportamento sem ganho pedido.
4. Tire GlobalSearch.tsx do escopo: e um dialog transitorio (`const [open, setOpen] = useState(false)` :30). Gravar `q`/filtros dele na URL polui o historico a cada tecla e, no Voltar, reabre o modal com a busca antiga. O debounce de 300 ms que a proposta propoe ja esta la (:38).
5. Escopo honesto = 3 telas: Shop (`?cat=&tab=`), AuditLogs (`?q=&action=&user=&from=&to=`) e LearningTrails (`?dep=&tab=`). AdminPanel.tsx:82 e opcional (`?q=&tab=`).
6. Em AuditLogs, decida a precedencia contra SavedFiltersBar: hoje `onApply` escreve nos setters (AuditLogs.tsx:105 em diante). Com URL state, aplicar filtro salvo tem que escrever na URL tambem, e um filtro default salvo nao pode sobrescrever params vindos de um link colado — URL ganha de filtro default, senao o aceite "abrir a URL reproduz o filtro" falha.
7. `useUrlState` nao existe: ou e criado nesta tarefa, ou use `useSearchParams` direto como ja fazem ActionPlans.tsx:39 e IncidentMetrics.tsx:53 — nada de dependencia nova.
8. Corrija o exemplo pratico: nao existe tela de detalhe de log (AuditTable.tsx nao navega). O cenario real e sair para outra rota e voltar, que de fato zera o estado por causa do remount (App.tsx:222 `key={location.pathname}`).
9. Esforco segue M por causa de AuditLogs (5 params + datas ISO validadas + conciliacao com SavedFiltersBar). Loja isolada e S (~6 linhas).

**Exemplo prático.**

Gestor filtra Auditoria por acao='reward_redeemed' + ultimos 7 dias, abre o detalhe de um log (ou outra tela) e volta: filtro intacto; cola a URL no chat e o colega ve a mesma lista.
```ts
const [cat, setCat] = useUrlState('cat', 'all');
const filtered = cat === 'all' ? rewards : rewards?.filter(r => r.category === cat);
```

**Benefícios.** Elimina retrabalho de refiltrar em tela densa; permite suporte a enviar 'link do problema'.

**Referência.** NN/g 'Filters: preserve state' https://www.nngroup.com/articles/filter-categories-values/ ; web.dev 'URL as state' (Navigation API/history) https://web.dev/articles/url-state

**Aceite.** Aplicar filtro, navegar e Voltar: mesma lista; abrir a URL em aba anonima (logado) reproduz o filtro.

<details><summary>Checagem do estado atual</summary>

Ancoras conferem literalmente. src/pages/Shop.tsx:35 `const [activeCategory, setActiveCategory] = useState<"all" | RewardCategory>("all");` e :46 `const filteredRewards = activeCategory === "all" ? rewards : rewards?.filter((r) => r.category === activeCategory);`. src/pages/AuditLogs.tsx:22-26 tem os cinco filtros em useState (`selectedAction`, `selectedUserId`, `searchQuery`, `startDate`, `endDate`) — a proposta diz "linhas 31-48", o certo e 22-26. src/pages/AdminPanel.tsx:82 `const [searchQuery, setSearchQuery] = useState("");` (e :81 `activeTab`). `grep -rn "useUrlState" src/` nao retorna nada: o hook nao existe, a proposta depende de outra.

NAO esta resolvido para essas telas, e o remount e real: src/App.tsx:222 `<Routes location={location} key={location.pathname}>` e PageTransition com `key={location.pathname}` — sair de /audit e voltar desmonta a pagina e zera o useState. Precedente de solucao ja existe no proprio repo (sem lib nova): src/pages/ActionPlans.tsx:39, src/pages/IncidentMetrics.tsx:53, src/pages/Postmortems.tsx:246, src/pages/ExecutiveMonthlyReport.tsx:53 e src/hooks/useGoalBetUrlSync.ts:26 usam `useSearchParams`.

Parcialmente resolvido em AuditLogs: src/pages/AuditLogs.tsx:10 e :105 usam `SavedFiltersBar` (src/components/filters/SavedFiltersBar.tsx + hooks/useSavedFilters), que ja persiste e reaplica o conjunto de filtros no servidor, inclusive filtro default. Sobra a URL compartilhavel e o Voltar — nao o "retrabalho de refiltrar".

Erros na lista de arquivos (os que a propria proposta marcou como nao lidos): src/pages/Leagues.tsx tem 0 ocorrencias de `useState` em 196 linhas (so `const { myLeague, leaderboard, history, isLoading, error } = useLeagues();` :20) — nao tem filtro nenhum. src/pages/Achievements.tsx nao tem `useState`; a aba e Radix nao controlado (:195 `<Tabs defaultValue="all" className="space-y-8">`). src/pages/LearningTrails.tsx:34-35 e `selectedDepartment` + `activeTab`, nao categoria/dificuldade.

Debounce de busca ja existe onde ha busca por texto: src/components/GlobalSearch.tsx:38 `const debouncedSearchQuery = useDebounce(searchQuery, 300);`.

Nao quebra acessibilidade do Radix: as categorias da Loja sao `Button` comuns (src/pages/Shop.tsx:143-163, `onClick={() => setActiveCategory(cat.id as any)}` :153), nao TabsTrigger. E escrever so query string nao re-dispara transicao de pagina, porque a key de AnimatedRoutes/PageTransition e `location.pathname`, nao `location.key`.

Exemplo pratico e ficcao em parte: nao existe detalhe de log para abrir — src/components/audit/AuditTable.tsx (121 linhas) nao tem `navigate`, `onClick` nem `Link`.

</details>

### 39. Modulo/licao ativo da trilha na URL e Voltar fecha o visualizador

- **Impacto:** medio · **Esforço:** M · **Checagem:** checado
- **Onde:** `src/pages/TrailDetail.tsx:130` · breadcrumb em area profunda (Trilha > Modulo)

**Como está hoje**

```
TrailDetail.tsx:130 `const [activeModuleId, setActiveModuleId] = useState<string | null>(null);` e :131 `const [showViewer, setShowViewer] = useState(false);`. O visualizador e modal: TrailDetail.tsx:524-531 `{showViewer && activeModule && (<ModuleViewer module={activeModule} onComplete={handleModuleComplete} onClose={() => setShowViewer(false)} />)}`. Rotas: so `/trails/:id` (App.tsx:238), nao existe /trails/:id/modulos/:moduleId. Efeito 150-158 escolhe o primeiro modulo incompleto toda vez.
```

**Proposta.** Registrar rota `/trails/:id/modulo/:moduleId` (ou `?m=`) que abre o ModuleViewer; abrir = push, concluir/proximo modulo = replace, fechar = navigate(-1) com fallback para /trails/:id. Voltar do navegador/gesto fecha o modulo em vez de sair da trilha. Breadcrumb ganha 'Trilhas > {nome da trilha} > Modulo N'. Borda: moduleId inexistente -> toast e volta a trilha; usuario nao matriculado -> CTA de matricula.

AJUSTE DA REVISAO: Impacto rebaixado para médio: o progresso dentro do módulo já é preservado por localStorage (ModuleViewer.tsx:568 + playerResume.ts:109), então o custo real do Voltar é reabrir a trilha, não refazer a lição; e o deep link para gestor é capacidade nova, não correção de regressão.

A proposta como escrita (nova rota `/trails/:id/modulo/:moduleId`) QUEBRA três coisas existentes — use a variante `?m=<moduleId>`, que é mais barata e não quebra nada:

1. Remount da página inteira. src/App.tsx:221 `<Routes location={location} key={location.pathname}>` dentro de `<AnimatePresence mode="wait">` (:220) e src/components/navigation/PageTransition.tsx:19 `key={location.pathname}`: mudar o PATHNAME desmonta e remonta TrailDetail com saída+entrada sequenciais de 0,25s cada (PageTransition.tsx:24-26), e PageShell.tsx:74-76 `useEffect(() => { window.scrollTo(0, 0); }, [])` joga a lista de módulos para o topo ao fechar. Query string não entra na `key`, logo `?m=` abre/fecha sem remount, sem flash e sem perder scroll.

2. Breadcrumb regride. src/components/navigation/GlobalBreadcrumbs.tsx usa mapa estático `routeConfig` e, no fallback dinâmico (:186-196), só rotula o último segmento quando o pai está no mapa (`const parentPath = "/" + pathSegments.slice(0, -1).join("/")`). Hoje `/trails/<uuid>` rende "Dashboard > Trilhas > Detalhes" (:191-195, `label: isId ? "Detalhes" : segment`); com `/trails/<uuid>/modulo/<id>` o pai seria `/trails/<uuid>/modulo`, que não está no mapa, e a trilha DESAPARECE do breadcrumb ("Dashboard > Trilhas"). Além disso não existe nenhuma API para rótulo dinâmico: "Trilhas > {nome da trilha} > Módulo N" exige estender GlobalBreadcrumbs (prop de override ou contexto), o que é trabalho separado — hoje nem o nome da trilha aparece. Trate o breadcrumb como etapa própria ou corte do escopo.

3. ESC dessincroniza. src/components/lms/ModuleViewer.tsx:613-615 `if (event.key === "Escape") { event.stopPropagation(); onClose(); }`. Se `onClose` continuar só `setShowViewer(false)`, o ESC fecha visualmente e a URL fica no módulo — o Voltar seguinte reabre o viewer. `onClose` tem de ser o mesmo caminho de navegação (limpar `?m=`), e `showViewer` deixa de existir como estado: derive de `searchParams.get("m")`.

4. "concluir/próximo módulo = replace" está errado quanto ao código: handleModuleComplete (TrailDetail.tsx:170-195) FECHA o viewer (`setShowViewer(false)`, :187) e só adianta `activeModuleId` (:190-193) — não abre o próximo. Ao concluir, o correto é limpar o parâmetro (voltar a /trails/:id com o próximo módulo destacado), não `replace` para o próximo moduleId; senão o comportamento muda sem pedido.

5. Extra que a proposta não cita e é barato: o swipe de borda (useSwipeNavigation.ts:16-22, listener em `window`) dispara com o viewer aberto; com `?m=` ele passa a fechar o módulo em vez de sair da trilha, que é exatamente o aceite pedido.

Aceite reescrito: abrir módulo → URL fica `/trails/:id?m=<moduleId>`; Voltar/gesto/ESC limpam `?m=` e mantêm a trilha montada (sem flash de transição, sem scroll ao topo); F5 em `/trails/:id?m=<id>` reabre o módulo; `m` inexistente → toast e trilha sem módulo aberto.

**Exemplo prático.**

Colaborador no celular le o Modulo 3, aperta Voltar (gesto): hoje sai da trilha inteira para /trails, perde onde estava; com a rota volta ao detalhe da trilha com o Modulo 3 destacado. O link /trails/ID/modulo/MOD3 pode ser enviado pelo gestor ('faca este modulo').
```tsx
<Route path="/trails/:id/modulo/:moduleId" element={<ProtectedRoute><TrailDetail/></ProtectedRoute>} />
```

**Benefícios.** Fluxo de aprendizagem (principal motor de engajamento) deixa de punir o gesto de voltar; deep link para treinamento.

**Referência.** Apple HIG - Navigation (modal vs hierarquia) https://developer.apple.com/design/human-interface-guidelines/navigation ; Material Design 3 - Navigation: back behavior https://m3.material.io/foundations/design-tokens/overview

**Aceite.** Abrir modulo, Voltar fecha o modulo (URL volta a /trails/:id); F5 em /trails/:id/modulo/X reabre o modulo.

<details><summary>Checagem do estado atual</summary>

Confere no essencial, com 2 imprecisões. Confirmado hoje: src/pages/TrailDetail.tsx:130 `const [activeModuleId, setActiveModuleId] = useState<string | null>(null);` e :131 `const [showViewer, setShowViewer] = useState(false);`; o visualizador é modal local em :523-533 (`<AnimatePresence>` / `{showViewer && activeModule && (` / `<SectionErrorBoundary sectionName="Visualizador de Módulo">` / `onClose={() => setShowViewer(false)}`); rota única em src/App.tsx:238 `<Route path="/trails/:id" element={<ProtectedRoute><PageTransition><TrailDetail /></PageTransition></ProtectedRoute>} />` (só :237 `/trails` e :238). Nenhum `useSearchParams` em trilhas (grep: só useGoalBetUrlSync, Runbook, ActionPlans, ResetPassword, IncidentMetrics, ExecutiveMonthlyReport, Postmortems). O gesto de voltar realmente sai da trilha: src/App.tsx:212 `useSwipeNavigation();` global → src/hooks/useNavigationHelpers.ts:21-26 `if (hasHistory.current && window.history.length > 2) { navigate(-1); }`, e o listener é em `window` (useSwipeNavigation.ts:41) sem checar modal aberto. IMPRECISÃO 1: o efeito de src/pages/TrailDetail.tsx:149-158 não roda "toda vez" — está guardado por `if (trail?.modules && isEnrolled && !activeModuleId)` (:150), só escolhe enquanto o estado é nulo (ou seja, em remount). IMPRECISÃO 2 (reduz o impacto): parte da perda já está resolvida — src/components/lms/ModuleViewer.tsx:568 `const [savedResume] = useState<ResumeState | null>(() => loadResume(user?.id, module.id));` + :765-769 (`{describeResume(savedResume, totalItems)}` ... `Retomar`) com persistência em src/lib/playerResume.ts:109-127 (`window.localStorage.setItem(resumeKey(...))`, posição/respostas/checks). Voltar perde a página da trilha, não o ponto de leitura dentro do módulo. Sobre quebrar acessibilidade do Radix: não há Radix aqui — o viewer é div própria (ModuleViewer.tsx:727-730 `role="dialog"` / `aria-modal="true"` / `className="fixed inset-0 z-[100] ..."`) com focus trap e ESC artesanais (:608-643).

</details>

### 40. Aviso de alteracoes nao salvas tambem na navegacao interna (hoje so fechar/atualizar aba)

- **Impacto:** medio · **Esforço:** M · **Checagem:** checado
- **Onde:** `src/hooks/useUnsavedChanges.ts:12` · confirmacao ao sair

**Como está hoje**

```
useUnsavedChanges.ts:12-39 usa so `useBeforeUnload` e `window.addEventListener("beforeunload")`; nao ha bloqueio de rota. Unico uso: Mentoria.tsx:796 `useUnsavedChanges(hasUnsavedChanges);`. `grep -rn useBlocker src` = 0. App.tsx:326-328 usa `<BrowserRouter>` (router sem data API, onde useBlocker nao funciona). Editores admin/gestor (QuestBuilder, ShopAdmin, ClimateSurveyAdmin, WebhookSubscriptionNew) nao usam o hook.
```

**Proposta.** Migrar App.tsx para `createBrowserRouter`/`RouterProvider` (necessario para `useBlocker`) e estender o hook: se isDirty e a navegacao muda de pathname, abrir AlertDialog 'Descartar alteracoes?' [Continuar editando | Descartar]. Cobre links, sidebar, breadcrumb e Voltar. Aplicar em QuestBuilder, ShopAdmin, ClimateSurveyAdmin, WebhookSubscriptionNew, TrailModuleEditor. Borda: nao bloquear apos salvar com sucesso (zerar isDirty antes do navigate) nem trocar de aba via ?tab.

AJUSTE DA REVISAO: A premissa técnica está certa, mas três dos cinco alvos da `descricao` estão errados e falta a borda que de fato quebra:

1. **Alvos inválidos — a sujeira não mora nessas páginas:**
   - `src/pages/ShopAdmin.tsx` tem 56 linhas e **zero `useState`**: é só `<Tabs>` com `<RewardsManager/>`, `<PurchasesManager/>`, `<PromotionsManager/>` (linhas 24-50). Montar o guard aqui nunca dispararia.
   - `src/pages/ClimateSurveyAdmin.tsx:48-49` só tem `const [isCreating, setIsCreating] = useState(false);` e `requestedId`. O formulário é `src/components/climate/ClimateSurveyForm.tsx:47-54` (`title`, `description`, `surveyType`, `startsAt`...). O guard vai no componente, não na página.
   - `src/components/trails/TrailModuleEditor.tsx:184` é `<Dialog open={open} onOpenChange={onOpenChange}>` — **modal, não rota**. Fechar o modal não muda `pathname`, logo `useBlocker` nunca dispara ali; o que falta é confirmar no `onOpenChange`, usando o `ConfirmDialog` que o arquivo já importa (linha 24). Sai da lista de useBlocker.
   - Alvos que realmente se sustentam: `src/pages/QuestBuilder.tsx:26-41` (15 `useState`, inclusive `steps`, com `useNavigate` na linha 3) e `src/pages/WebhookSubscriptionNew.tsx:33-43` (+ `navigate` em 108, 119 e 248).

2. **Quebra os testes existentes (não previsto):** `src/test/useUnsavedChanges.test.tsx:39` faz `renderHook(() => useUnsavedChanges(true))` **sem wrapper de router** — passa hoje porque `useBeforeUnload` não exige contexto. `useBlocker` exige: `node_modules/react-router/dist/development/chunk-6KYCQHYJ.mjs:6544` → `useDataRouterContext("useBlocker")`. Colocar `useBlocker` dentro do mesmo hook derruba os 4 testes. Correção: hook separado (`useUnsavedNavigationGuard`) e manter `useUnsavedChanges` como está.

3. **A migração não precisa reescrever 89 rotas (esforço L → M):** basta um data router com uma rota splat única envolvendo a árvore atual — `createBrowserRouter([{ path: "*", element: <RootLayout/> }])` com `RootLayout` contendo o `<Providers>` + `<AnimatePresence mode="wait"><Routes>...` de `src/App.tsx:216-313`. Atenção: hoje `Providers` envolve o `BrowserRouter` (`App.tsx:318-319`); com `RouterProvider` ele passa a ficar **dentro** do element da rota. É seguro porque o `queryClient` é criado em escopo de módulo (`src/components/Providers.tsx:18`) e nenhum provider usa `useNavigate`/`useLocation` (grep em `useAuth.tsx`, `IpAccessGuard.tsx`, `GlobalMessageProvider.tsx` = 0 ocorrências). `AnimatePresence`/`PageTransition` e `useScrollRestoration` (`App.tsx:210-211`) seguem funcionando.

4. **Borda que falta no aceite (acessibilidade/Radix):** o `AlertDialog` do Radix fecha com `Esc` e com clique no overlay. Se fechar sem chamar `blocker.reset()`, a navegação fica pendurada em `blocked` e o app trava toda navegação seguinte. O aceite tem que incluir: `Esc`/overlay = `blocker.reset()` ("Continuar editando"); `blocker.proceed()` só no "Descartar". Os atalhos (`useKeyboardShortcuts.ts`) e o swipe (`useSwipeNavigation.ts:13` usa `navigate()`) passam a ser interceptados também — desejado, mas o dialog precisa funcionar no mobile.

5. Detalhe de referência: o `<BrowserRouter>` está em `src/App.tsx:319-339`, não em 326-328. A lib instalada é `react-router-dom` 7.18.6 (`package.json:98`), não v6 — o fato não muda, porque em v7 `useBlocker` continua exigindo data router.

**Exemplo prático.**

Gestor monta uma quest com 8 etapas, clica sem querer em 'Painel Gestor' na sidebar: hoje perde tudo sem aviso; passa a ver o dialogo e escolhe 'Continuar editando'.
```ts
const blocker = useBlocker(({currentLocation, nextLocation}) => isDirty && currentLocation.pathname !== nextLocation.pathname);
```

**Benefícios.** Evita perda de dado de trabalho longo; menos retrabalho de gestores e admins.

**Referência.** NN/g 'Confirmation dialogs can prevent errors' https://www.nngroup.com/articles/confirmation-dialog/ ; WCAG 2.2 SC 3.3.4 Error Prevention

**Aceite.** Teste RTL: formulario sujo + clique em Link abre dialogo; 'Descartar' navega; formulario limpo nao abre.

<details><summary>Checagem do estado atual</summary>

Estado atual confere no essencial. `src/hooks/useUnsavedChanges.ts:2` `import { useBeforeUnload } from "react-router-dom";`, linha 15 `useBeforeUnload(` e linha 37 `window.addEventListener("beforeunload", handler);` — nenhum bloqueio de rota no arquivo (52 linhas lidas na íntegra). Único consumidor em produção: `src/pages/Mentoria.tsx:796` `useUnsavedChanges(hasUnsavedChanges);` com a sujeira derivada em 790-795 (`title.trim() !== "" || description.trim() !== "" || icon !== "🎯" ...`); os outros hits de `useUnsavedChanges` em `src/` são só o teste `src/test/useUnsavedChanges.test.tsx`. `grep -rn "useBlocker" src` = 0 ocorrências (só aparece dentro de `node_modules`). `src/App.tsx:319` `<BrowserRouter` fechando em 339, e `useBlocker` exige data router: `node_modules/react-router/dist/development/chunk-6KYCQHYJ.mjs:6544` `let { router, basename } = useDataRouterContext("useBlocker" /* UseBlocker */);` — então o diagnóstico "não funciona com BrowserRouter" está correto (versão instalada: `react-router-dom` 7.18.6, `react-router` 7.18.5, não v6). Nenhum dos editores citados usa o hook (grep de `isDirty|hasUnsaved|beforeunload` nos 5 arquivos = 0).

Não está resolvido em outro lugar: nada no Radix/shadcn bloqueia navegação do router; o único outro `beforeunload` do repo é `src/hooks/useNavigationHelpers.ts:44` (`saveScroll`, scroll restoration, propósito diferente).

Impacto rebaixado de alto para medio: o dano por evento é alto (perder uma quest longa), mas a superfície real hoje é pequena e restrita a gestor/admin — `src/pages/QuestBuilder.tsx:26-41` e `src/pages/WebhookSubscriptionNew.tsx:33-43` são os únicos alvos da lista com estado de formulário próprio; `ShopAdmin.tsx` (56 linhas, zero `useState`) e `ClimateSurveyAdmin.tsx:48-49` não têm, e `TrailModuleEditor.tsx:184` é `<Dialog>`, não rota.

Esforço rebaixado de L para M: dá para obter o data router com uma rota splat única envolvendo a árvore de `src/App.tsx:216-313`, sem converter as 89 rotas em objetos; nenhum provider de `src/components/Providers.tsx` usa `useNavigate`/`useLocation`, e o `queryClient` é de escopo de módulo (linha 18), então mover `Providers` para dentro do element da rota é seguro.

</details>

### 41. Fechar modal/gaveta com o Voltar (mobile) em vez de sair da pagina

- **Impacto:** medio · **Esforço:** M · **Checagem:** checado
- **Onde:** `src/components/mobile/MobileBottomNav.tsx:36` · modal e historico

**Como está hoje**

```
MobileBottomNav.tsx:~97-100 abre 'Mais' como bottom sheet com `showMore` em useState e so fecha em `useEffect(() => setShowMore(false), [location.pathname])` (linhas 36-38), sem entrada de historico. TrailDetail.tsx:524-531 abre ModuleViewer como modal por useState. Shop.tsx:33 `selectedReward` idem. Em todos, Voltar/gesto de borda sai da PAGINA e deixa a gaveta/modal aberto ou perdido.
```

**Proposta.** Hook `useBackClosesOverlay(open, close)`: ao abrir faz `history.pushState({overlay:true}, '')`; no `popstate` fecha o overlay e consome a entrada; ao fechar por X/backdrop chama history.back() se a entrada for do overlay. Aplicar no bottom sheet 'Mais', modal de resgate, ModuleViewer, GlobalSearch/CommandPalette mobile e Dialog/Sheet de detalhe (src/components/ui/{dialog,sheet,drawer}.tsx por wrapper opcional `closeOnBack`). Borda: modal de confirmacao destrutiva nao deve ser fechado por Voltar sem aviso.

AJUSTE DA REVISAO: Impacto rebaixado de alto para medio (bug real, mas sem perda de dado): o sheet já tem duas saídas funcionais (backdrop `MobileBottomNav.tsx:81`, drag-down `:93-97`) e o ModuleViewer já salva progresso (`ModuleViewer.tsx:568 loadResume(...)`) e fecha no Escape (`:613`). O que de fato dói é o PWA standalone (`vite.config.ts:23`) sair do app.

O snippet do `exemplo_pratico` está ERRADO e cria entrada fantasma — corrigir 4 pontos antes de implementar:

1. Navegação com o overlay aberto. `MobileBottomNav.tsx:50-54 handleNavClick` faz `navigate(path); setShowMore(false);`. Com o `pushState` do overlay vivo, o `navigate` empilha a rota SOBRE a entrada fantasma: o Voltar na página nova devolve o usuário a uma entrada com a URL da página anterior e exige dois Voltar. O hook precisa de um `closeAndConsume()` usado também no `handleNavClick` (consumir a entrada do overlay antes de navegar), não só no X/backdrop. Isso contraria o critério de `aceite` ("fechar pelo X não deixa entrada fantasma") — o caminho de fechar por item do menu também precisa estar no aceite.

2. StrictMode. `src/main.tsx:1 import { StrictMode } from "react"` — o effect roda duas vezes em dev e empilha dois `pushState` por abertura. Precisa de guard por `useRef` + `history.state` marcado, idempotente.

3. Conflito com o swipe próprio do app. `src/hooks/useSwipeNavigation.ts:33-36` chama `goBack()`, que é `useSmartBack` e decide por `window.history.length > 2` (`useNavigationHelpers.ts:21`). A entrada extra do overlay infla `history.length` e muda essa decisão; e o listener é global no `window` (`:41-42`), dispara com o sheet aberto. O hook tem que fechar o overlay E impedir o `navigate(-1)` do swipe no mesmo gesto, senão fecha a gaveta e sai da página.

4. Duplicata do bottom nav. Na home mobile o `MobileBottomNav` renderiza DUAS vezes: `src/App.tsx:333 <MobileGlobalComponents />` → `App.tsx:201 {!hideBottomNav && <MobileBottomNav />}` e `src/pages/Index.tsx:218 {isMobile && <MobileBottomNav />}` (há um terceiro em `src/components/mobile/MobilePageLayout.tsx:198`). São estados `showMore` independentes e seriam dois listeners de `popstate`. Resolver a duplicata primeiro, ou o hook fecha a gaveta errada.

Escopo do wrapper em `src/components/ui/{dialog,sheet,drawer}.tsx`: manter `closeOnBack` como opt-in, como a proposta já diz — default-on atingiria 104 usos de Dialog/AlertDialog/Sheet/Drawer/CommandDialog em 82 arquivos, incluindo 11 arquivos com `<AlertDialog` (destrutivos), exatamente a borda que a proposta reconhece. Esforço M vale para hook + sheet "Mais" + Shop/ModuleViewer/GlobalSearch opt-in; virar L se quiser cobrir os 104.

Sem risco de acessibilidade do Radix: os dists de vaul, @radix-ui/react-dialog e cmdk não têm `popstate`, então não há handler para conflitar. Ponto a mais, não pedido: o sheet "Mais" (`MobileBottomNav.tsx:83-100`) não tem `role="dialog"`, `aria-modal`, Escape nem focus trap — diferente do `ModuleViewer.tsx:727-728`. Isso é lacuna real, mas é outra tarefa.

**Exemplo prático.**

Colaborador abre 'Mais' na barra inferior e usa o gesto de voltar: a gaveta fecha e continua na mesma tela (hoje volta para a pagina anterior).
```ts
useEffect(() => { if (!open) return; history.pushState({ov:1}, ''); const h = () => close(); addEventListener('popstate', h); return () => removeEventListener('popstate', h); }, [open]);
```

**Benefícios.** Corrige o comportamento mais estranho do Android/PWA (voltar sai do contexto).

**Referência.** Material Design 3 - Bottom sheets: back gesture dismisses https://m3.material.io/components/bottom-sheets/guidelines ; Android Predictive Back https://developer.android.com/guide/navigation/custom-back/predictive-back-gesture

**Aceite.** Abrir sheet, disparar popstate: sheet fecha e pathname nao muda; fechar pelo X nao deixa entrada fantasma.

<details><summary>Checagem do estado atual</summary>

O defeito central confere e NÃO está resolvido em nenhum lugar.

1. Bottom sheet "Mais" sem entrada de histórico — confere, com linhas erradas. `src/components/mobile/MobileBottomNav.tsx:41`: `const [showMore, setShowMore] = useState(false);` (a proposta diz 36; linha 36 é o `}` da `interface MobileBottomNavProps`). O effect está em `:46-48`, não 36-38: `// Close more menu when route changes` / `useEffect(() => { setShowMore(false); }, [location.pathname]);`. O sheet é framer-motion puro (`:83-100`, `drag="y"`), fecha só por backdrop (`:81 onClick={() => setShowMore(false)}`) e drag-down (`:93-97 if (info.offset.y > 100 || info.velocity.y > 500)`). Nenhuma integração com histórico.

2. Zero tratamento de histórico no repo. `grep -rn "popstate|pushState|replaceState|history.back()|window.history" src/` retorna exatamente 3 linhas, nenhuma de overlay: `src/hooks/useNavigationHelpers.ts:21 if (hasHistory.current && window.history.length > 2)`, `src/pages/Auth.tsx:94 window.history.replaceState({}, document.title, window.location.pathname)`, `src/pages/NotFound.tsx:72 onClick={() => window.history.back()}`.

3. Nenhuma lib resolve. `grep -rl popstate node_modules/{vaul,@radix-ui/react-dialog,cmdk}/dist` → vazio. Radix Dialog dá Escape/focus trap/scroll-lock, não botão Voltar.

4. É PWA standalone, então o Voltar realmente sai do app: `vite.config.ts:23 display: "standalone"`.

5. Imprecisões da proposta: `src/pages/Shop.tsx:33` é useState, mas o modal é Radix — `Shop.tsx:195 <Dialog open={!!selectedReward} onOpenChange={() => { setSelectedReward(null); ... }}>`, não um modal manual. `TrailDetail.tsx:131 const [showViewer, setShowViewer] = useState(false)` e o modal em `:523-531` (não 524-531); e o `ModuleViewer` já tem `role="dialog"` + `aria-modal="true"` (`src/components/lms/ModuleViewer.tsx:727-728`), Escape (`:613 if (event.key === "Escape")`) e persistência de progresso (`:568 const [savedResume] = useState<ResumeState | null>(() => loadResume(user?.id, module.id))`). `GlobalSearch.tsx:153 <CommandDialog open={open} onOpenChange={setOpen}>` (cmdk, também sem histórico).

</details>

### 42. Paginacao e ordenacao em listas longas refletidas na URL (?page=)

- **Impacto:** medio · **Esforço:** M · **Checagem:** não checada
- **Onde:** `src/pages/AuditLogs.tsx:31` · paginacao na URL

**Como está hoje**

```
Busca `grep -rn useSearchParams src/pages src/components` retorna apenas 6 paginas, nenhuma e lista paginada de usuario final ou admin (ex.: AuditLogs.tsx usa useMemo em memoria, linhas 31-48, sem page). Nao existe `?page=` em nenhuma rota de listagem (provado pela lista do grep).
```

**Proposta.** Nas listas com paginacao ou 'carregar mais' (Auditoria, Postmortems, usuarios do Admin, historico de resgates), gravar `?page=N` (e `sort`) com `replace`; ao mudar filtro resetar page para 1. Para 'carregar mais'/infinito, guardar `?n=` ou ancora por id do ultimo item. Borda: page maior que o total -> ultima pagina; botao Anterior/Proximo como <Link> (abre em nova aba).

**Exemplo prático.**

Admin esta na pagina 7 de Auditoria, abre o perfil de um usuario e volta: hoje recomeca na 1; passa a voltar na 7.
```tsx
const [page, setPage] = useUrlState('page','1');
<Link to={`?page=${Number(page)+1}`} replace>Proxima</Link>
```

**Benefícios.** Auditorias e investigacoes longas deixam de exigir 'andar' de novo ate o ponto; aceleracao para admin.

**Referência.** Material Design 3 - Pagination guidance / NN/g 'Pagination vs infinite scroll' https://www.nngroup.com/articles/item-list-view-all/

**Aceite.** /audit?page=3 abre na pagina 3 apos F5 e apos Voltar.

### 43. Titulo da aba unico por rota (hoje so 44 de 87 paginas)

- **Impacto:** medio · **Esforço:** M · **Checagem:** não checada
- **Onde:** `src/components/SEOHead.tsx:64` · titulo da aba / historico do navegador

**Como está hoje**

```
SEOHead.tsx:64 `document.title = fullTitle;`, usado em 44 arquivos de src/pages (`grep -rln SEOHead src/pages | wc -l` = 44, de 87 paginas). Outras paginas setam `document.title` manualmente com formatos diferentes: SalesCampaigns.tsx:31 'Campanhas de Vendas | Gamificação', CampaignTeamRanking.tsx:73 'Ranking por equipe · {nome}', WebhooksAdmin.tsx:68 'Observabilidade de Webhooks — Últimas 24h' (separadores | · — misturados). index.html:17 fixa o titulo padrao, que fica em AdminPanel e demais sem SEOHead. ThemeInjector.tsx:32 `if (org.name) document.title = org.name;` pode sobrescrever.
```

**Proposta.** Um unico hook `useRouteTitle()` no AnimatedRoutes (App.tsx) que le o titulo do mesmo routeConfig do breadcrumb (e do override de entidade) e aplica `${titulo} | Task Gifts`. Remover os document.title manuais e deixar SEOHead so para meta tags. Ordem do titulo: especifico primeiro (melhor na lista do Voltar longo e em abas fixadas). Ajustar ThemeInjector para sufixo, nao substituicao. Anunciar a mudanca a leitor de tela (live region 'Pagina X carregada').

**Exemplo prático.**

Gestor com 4 abas abertas (Painel Gestor, Auditoria, Ranking, Loja) distingue cada uma; no menu de historico do navegador aparecem nomes claros em vez de 4x 'Task Gifts | Plataforma...'.
```ts
useEffect(() => { document.title = `${label} | Task Gifts`; }, [label]);
```

**Benefícios.** Orientacao em multitarefa (admin em varias abas), historico legivel, SEO/compartilhamento coerente.

**Referência.** WCAG 2.2 SC 2.4.2 Page Titled https://www.w3.org/WAI/WCAG22/Understanding/page-titled.html ; web.dev 'Document has a <title>' https://web.dev/articles/document-title

**Aceite.** Teste que percorre as rotas de App.tsx e afirma titulo diferente do default para cada uma (exceto '/').

### 44. Notificacao: abrir destino com push, deep link e retorno logico ao fechar

- **Impacto:** medio · **Esforço:** M · **Checagem:** não checada
- **Onde:** `src/components/NotificationCenter.tsx:196` · voltar depois de abrir notificacao

**Como está hoje**

```
NotificationCenter.tsx:196-209: `setOpen(false); if (/^https?:\/\//i.test(url)) { window.open(url, "_blank", "noopener,noreferrer"); } else { navigate(url); }` - sempre push, sem `state` de origem. lib/notificationUrl.ts:10-30 mapeia tipo -> rota genericaa ('challenge: "/"', 'quest: "/estatisticas"', 'auction: "/leilao"'), sem id da entidade nem aba. Ao tocar, o item pode ficar marcado como lido mesmo se a navegacao falhar (markAsRead antes, linha 202).
```

**Proposta.** 1) Passar `navigate(url, { state: { from: 'notification', backTo: location.pathname + location.search } })` e fazer o hook de voltar priorizar `state.backTo`. 2) Quando a notificacao ja esta na mesma rota, usar `replace` para nao empilhar. 3) Ampliar o payload (`data.url` com id e `?tab=`) nos produtores. 4) Se rota exigir role que o usuario nao tem, mostrar 'Acesso negado' com link para o painel (nao a '/'). Borda: notificacao de rota removida -> 404 com busca e volta.

**Exemplo prático.**

Colaborador esta no Feed, abre o sino, toca 'Novo resgate aprovado' -> vai a /loja?tab=history; Voltar o leva de volta ao Feed na mesma posicao, nao ao Dashboard.
```ts
navigate(url, { state: { backTo: location.pathname + location.search } });
```

**Benefícios.** Notificacoes viram atalho sem custo de perder o contexto; maior taxa de cliques repetidos no sino.

**Referência.** Material Design 3 - Notifications (tap action e back stack) https://m3.material.io/foundations/content-design/notifications ; Android 'Navigate from a notification' https://developer.android.com/develop/ui/views/notifications/navigation

**Aceite.** Teste: navigate chamado com state.backTo; Voltar volta a rota de origem; mesma rota usa replace.

### 45. Busca global leva ao resultado certo (usuario/quest) e nao empilha historico

- **Impacto:** medio · **Esforço:** M · **Checagem:** não checada
- **Onde:** `src/components/GlobalSearch.tsx:70` · busca global e historico

**Como está hoje**

```
GlobalSearch.tsx:70-74: `case "trail": navigate(`/trails/${id}`); case "quest": navigate("/manager"); case "user": navigate(`/profile`);` - quest vai para o painel genérico e usuario sempre para o proprio /profile (id ignorado). Sempre push (sem replace), e o estado de busca/filtro (linhas 32-36) e descartado ao fechar.
```

**Proposta.** Resolver destinos por entidade: usuario -> `/profile?user=<id>` (ou /profile/:id, se a rota existir; hoje NAO existe: criar ou documentar), quest -> `/manager?quest=<id>`. Ao selecionar com a busca aberta a partir de uma tela de busca, usar replace se destino == pagina atual. Reabrir a busca restaura a ultima consulta por 5 min (sessionStorage). Borda: resultado sem permissao -> mensagem, nao navegar.

**Exemplo prático.**

Gestor busca 'Marina' e clica no usuario: hoje abre o PROPRIO perfil, o que parece bug; passa a abrir o perfil da Marina e Voltar reabre a busca com 'Marina'.
```ts
case 'user': navigate(`/profile?user=${id}`); break;
```

**Benefícios.** Corrige falha de confianca na busca; gestor encontra pessoas e quests em 2 cliques.

**Referência.** NN/g 'Search: Showing results in context' https://www.nngroup.com/articles/search-interface/ ; WCAG 2.2 SC 2.4.5 Multiple Ways

**Aceite.** Selecionar usuario X abre perfil de X (URL com id); Voltar retorna a tela anterior.

### 46. Pagina de acesso negado e 404 com caminho de recuperacao (voltar, busca, link anterior)

- **Impacto:** medio · **Esforço:** M · **Checagem:** não checada
- **Onde:** `src/pages/NotFound.tsx:72` · estados de erro de rota

**Como está hoje**

```
ProtectedRoute.tsx:~117 mostra 'Acesso Negado' com so um `<Link to="/">Voltar ao Dashboard</Link>` (sem dizer qual permissao, sem voltar). NotFound.tsx:72 `onClick={() => window.history.back()}` e `<Link to="/">Ir para o Dashboard</Link>`, sem mostrar o caminho digitado (so console.warn em DEV, linha 9), sem sugestao/busca. NotFound (App.tsx:~318 `<Route path="*" element={<NotFound />} />`) nao esta dentro de PageTransition/ProtectedRoute, ou seja, em /rota-inexistente deslogado mostra 404 sem pedir login.
```

**Proposta.** Exibir o caminho solicitado (texto), botao 'Voltar' via useSmartBack, campo que abre o CommandPalette/GlobalSearch com o ultimo segmento pre-preenchido e 'Rotas parecidas' (distancia de edicao contra routeConfig). Acesso negado: explicar o papel exigido ('Requer gestor'), oferecer 'Solicitar acesso' e voltar ao pai logico. Aplicar titulo de aba 'Pagina nao encontrada'. Borda: nao vazar existencia de rotas admin a nao-admin (mensagem unica para 404 e 403).

**Exemplo prático.**

Colaborador abre link antigo /loja/historico: ve 'Nao achamos /loja/historico. Voce quis dizer: Loja? Trilhas?' e toca 'Loja'.
```tsx
const guess = closestRoutes(location.pathname, Object.keys(routeConfig), 3);
```

**Benefícios.** Links quebrados (campanhas e e-mails antigos) deixam de ser beco sem saida; menos chamados de suporte.

**Referência.** NN/g '404 error pages: design guidelines' https://www.nngroup.com/articles/404-error-pages/ ; WCAG 2.2 SC 3.3.3 Error Suggestion

**Aceite.** Teste: /xyz mostra o caminho e sugestoes; botao Voltar usa o hook; titulo da aba atualizado.

### 47. Link compartilhavel de qualquer tela: botao 'Copiar link' e estados de detalhe na URL

- **Impacto:** medio · **Esforço:** M · **Checagem:** não checada
- **Onde:** `src/pages/Shop.tsx:33` · link compartilhavel

**Como está hoje**

```
Estados de tela importantes vivem so em useState: TrailDetail.tsx:130-132 (modulo ativo, viewer, editor), Shop.tsx:33 `selectedReward` (item aberto), AdminPanel.tsx:81, ActionPlans.tsx:41 e o unico que sincroniza (`useState<string | null>(searchParams.get("plan"))` + setSearchParams replace, linhas 64-69). Nenhum componente de 'copiar link' em navigation/ (ls src/components/navigation: DesktopBackButton, GlobalBreadcrumbs, MobileBackButton, PageShell, PageTransition, TopLoadingBar, index).
```

**Proposta.** 1) `selectedReward` em `?item=<id>`: abrir = push, fechar = Voltar/replace; id invalido -> toast. 2) Adicionar 'Copiar link' (navigator.clipboard + share sheet via `navigator.share` no mobile) ao cabecalho do PageShell. 3) Padrao `useUrlState` ja proposto. Borda: URLs com dados pessoais (nao colocar e-mail/nome); links de admin exigem login (returnTo cobre).

**Exemplo prático.**

Gestor ve um item de R$ na Loja e manda '/loja?item=abc' no Teams; colega abre e o modal ja vem aberto. No celular, 'Compartilhar' abre a share sheet do sistema.
```ts
await navigator.share?.({ title: document.title, url: location.href }) ?? navigator.clipboard.writeText(location.href);
```

**Benefícios.** Cola entre equipes e suporte; reduz mensagem 'onde clico para chegar nisso'.

**Referência.** web.dev 'Web Share API' https://web.dev/articles/web-share ; NN/g 'Deep linking' / URL usability https://www.nngroup.com/articles/url-as-ui/

**Aceite.** Abrir /loja?item=ID abre o item; botao copia a URL atual e mostra toast.

### 48. Centralizar o mapa de rotas (titulo, pai, role, rotulo) numa unica fonte

- **Impacto:** medio · **Esforço:** L · **Checagem:** não checada
- **Onde:** `src/App.tsx:223` · consistencia de navegacao

**Como está hoje**

```
Rotas em App.tsx:223-317 (89), rotulos/pais em GlobalBreadcrumbs.tsx:55-100 (so ~50 entradas), itens do sidebar em AppSidebar.tsx (~90-125) e da barra inferior em MobileBottomNav.tsx:13-30 (inclui 'Painel Admin' para todos os perfis, linha 29, que levaria um colaborador ao 'Acesso Negado'), titulos de aba espalhados (proposta de titulo). Quatro listas independentes que ja divergem (ex.: '/leilao', '/campanhas' ausentes do breadcrumb).
```

**Proposta.** Criar `src/routes/routeMap.ts` com `{ path, label, parent, minRole, icon, group, inSidebar, inMobileMore }` e gerar a partir dele: `<Route>`s, breadcrumb, titulo de aba, sidebar, barra 'Mais' e o fallback de voltar. Teste de contrato que falha se uma rota de App.tsx nao estiver no mapa. Esconder 'Painel Admin' na barra inferior para nao-admins. Migrar por etapas (primeiro breadcrumb+titulo).

**Exemplo prático.**

Ao criar /campanhas/:id/ranking-equipes, o dev adiciona 1 linha e ganha breadcrumb, titulo e voltar corretos; o colaborador nunca ve 'Painel Admin' em 'Mais'.
```ts
export const routeMap = { '/campanhas/:id': { label: 'Campanha', parent: '/campanhas', minRole: 'user' } } as const;
```

**Benefícios.** Evita a divergencia crescente (89 rotas); cada nova tela nasce com navegacao completa; menos bugs de 'link para rota sem rotulo'.

**Referência.** React Router 'Route objects' https://reactrouter.com/en/main/route/route ; Material Design 3 - Navigation: consistent destinations https://m3.material.io/foundations/navigation/overview

**Aceite.** Teste de contrato: toda <Route> de App.tsx tem entrada no mapa; barra 'Mais' para role=user nao inclui /admin.

### 49. Marcar item ativo corretamente (barra inferior e sidebar com rotas aninhadas)

- **Impacto:** baixo · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/components/sidebar/SidebarNavGroup.tsx:57` · estado ativo da navegacao

**Como está hoje**

```
SidebarNavGroup.tsx:57 e :132: `const isActive = currentPath === item.path || (item.path !== "/" && currentPath.startsWith(item.path));`. Com itens '/engajamento' e '/engajamento/opinioes' (AppSidebar.tsx ~106-110), ambos ficam ativos em /engajamento/opinioes; '/loja' fica ativo em '/loja/admin'. MobileBottomNav.tsx:~62: `return location.pathname.startsWith(path)` ('/leagues' casaria '/leaguesX'; sem limite de segmento).
```

**Proposta.** Funcao unica `isRouteActive(current, item, allItems)` em src/lib: casa por segmento (`current === p || current.startsWith(p + '/')`) e so marca o item de caminho MAIS LONGO. Usar `aria-current="page"` apenas quando for exatamente a rota; `aria-current="location"` para ancestral. Mesmo helper na barra inferior e no sidebar.

**Exemplo prático.**

Em /engajamento/opinioes so 'Canal de Opinioes' fica destacado; em /loja/admin, 'Administrar Loja'.
```ts
const active = items.filter(i => cur === i.path || cur.startsWith(i.path + '/')).sort((a,b)=>b.path.length-a.path.length)[0];
```

**Benefícios.** Usuario entende onde esta e nao ve dois itens 'selecionados'.

**Referência.** WAI-ARIA aria-current https://www.w3.org/TR/wai-aria-1.2/#aria-current ; NN/g 'Menu design: indicate current location' https://www.nngroup.com/articles/menu-design/

**Aceite.** Teste unitario do helper com os pares /engajamento vs /engajamento/opinioes e /loja vs /loja/admin.

### 50. Transicao de pagina que respeita voltar/avancar e preferencia de movimento

- **Impacto:** baixo · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/components/navigation/PageTransition.tsx:19` · transicao e historico

**Como está hoje**

```
App.tsx:221-222 `<AnimatePresence mode="wait"> <Routes location={location} key={location.pathname}>` e PageTransition.tsx:19-27: `initial={{ opacity: 0, y: 10, filter: "blur(4px)" }} ... exit={{ opacity: 0, y: -10, filter: "blur(4px)" }} transition={{ duration: 0.25 }}` sempre igual (nao distingue push de pop) e sem `useReducedMotion`. PageShell.tsx:151-159 envolve em OUTRO PageTransition (ja dentro do de App.tsx:223+), animando duas vezes. `mode="wait"` adiciona 250 ms de espera na saida em toda navegacao; `filter: blur` e caro em celulares simples.
```

**Proposta.** Usar `useNavigationType()`: PUSH desliza/entra por baixo, POP inverte (direcao), REPLACE so fade. `useReducedMotion()` -> sem transform/blur. Remover a camada duplicada (PageShell ou App). Trocar `mode="wait"` por `popLayout` ou limitar a 150 ms. Remover `filter: blur` em mobile. Nao animar troca so de query (`key` por pathname ja ok).

**Exemplo prático.**

Colaborador navega Dashboard > Trilha > Modulo e volta: a tela anterior entra pela esquerda, reforcando o modelo mental de 'voltar'; quem tem 'reduzir movimento' ativo ve so troca instantanea.
```ts
const type = useNavigationType(); const reduce = useReducedMotion();
initial={reduce ? false : { opacity:0, x: type==='POP' ? -24 : 24 }}
```

**Benefícios.** Feedback de direcao, menos latencia percebida e conformidade com acessibilidade de movimento.

**Referência.** WCAG 2.2 SC 2.3.3 Animation from Interactions https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html ; Material Design 3 - Motion: shared axis https://m3.material.io/styles/motion/transitions/transition-patterns

**Aceite.** Teste: com prefers-reduced-motion mockado nenhum transform e aplicado; POP usa x negativo.

---

## Bloco 4 — Feedback visual de transição e carregamento

### 51. Ativar startTransition do React Router para manter a tela anterior ate o chunk chegar

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/App.tsx:318` · Transicao de rota / lazy chunk

**Como está hoje**

```
src/App.tsx:318-319 `<BrowserRouter\n    >` sem prop `future`. grep -rn "startTransition\|useTransition" src nao retorna uso em navegacao (so 'useTransitionPredictionMarket', nome nao relacionado). Navegar para rota lazy suspende e substitui a tela imediatamente pelo fallback.
```

**Proposta.** Passar `future={{ v7_startTransition: true, v7_relativeSplatPath: true }}` ao BrowserRouter para a navegacao rodar em transicao: o React mantem a pagina atual na tela enquanto o chunk baixa. Combinar com TopLoadingBar real (proposta propria) para sinalizar a espera. Borda: com a tela antiga mantida, o clique precisa de feedback imediato (aba ativa + barra), senao parece que o toque falhou.

**Exemplo prático.**

Gestor no desktop clica em /reports; ve o Dashboard atual com a barra no topo avancando ate o relatorio estar pronto, em vez de piscar para tela de loading e voltar.

**Benefícios.** Elimina o flash de fallback em conexoes boas (chunk <300 ms) e reduz a sensacao de tela em branco.

**Referência.** React docs useTransition/Suspense (https://react.dev/reference/react/Suspense#preventing-already-revealed-content-from-hiding); React Router future flags (https://reactrouter.com/en/6.28.0/upgrading/future#v7_starttransition)

**Aceite.** Em Slow 3G, ao navegar entre duas paginas lazy a pagina de origem permanece visivel ate o chunk chegar (sem PageLoader intermediario).

### 52. Eliminar a dupla transicao (App + PageShell) e remover o blur animado

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/components/navigation/PageTransition.tsx:20` · PageTransition / duracao e easing

**Como está hoje**

```
Cada rota e envolvida em PageTransition no App (src/App.tsx:224-310, ex.: `<PageTransition><Shop /></PageTransition>`) e PageShell tambem envolve em PageTransition (src/components/navigation/PageShell.tsx:141 `<PageTransition>`). src/components/navigation/PageTransition.tsx:20-22 anima `filter: "blur(4px)"` + y 10 em initial/exit, 0.25 s.
```

**Proposta.** Remover o PageTransition de dentro do PageShell (manter apenas o da rota) e trocar a animacao por opacidade (+ translateY de 8 px opcional), sem `filter`. Animar blur forca repaint por frame e fica irregular em Android de entrada; a dupla camada faz as 60 telas com PageShell animarem duas vezes aninhadas. Borda: pagina que nao usa PageShell (Auth, NotFound) continua animada pelo wrapper da rota; NotFound (App.tsx:311) hoje nem tem wrapper.

**Exemplo prático.**

Colaborador abre /conquistas no celular: hoje a pagina entra com blur e dois fades empilhados; depois entra com fade de 150 ms e texto nitido desde o primeiro quadro.

**Benefícios.** Menos jank em celulares simples, menos CPU/bateria, texto legivel durante a transicao.

**Referência.** Material Design 3 Motion duration (https://m3.material.io/styles/motion/easing-and-duration/applying-easing-and-duration); web.dev Animations guide (https://web.dev/articles/animations-guide)

**Aceite.** No React DevTools, uma rota com PageShell tem 1 motion.div de transicao (nao 2); a animacao nao contem a propriedade filter.

### 53. Remover o atraso de saida (mode=wait) e encurtar a transicao para <=150 ms

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/App.tsx:221` · Latencia percebida

**Como está hoje**

```
src/App.tsx:221 `<AnimatePresence mode="wait">` com `<Routes location={location} key={location.pathname}>` (222); PageTransition.tsx exit {opacity 0, y -10} em 0.25 s. Com mode=wait a pagina nova so monta apos a saida terminar (250 ms) e entao anima mais 250 ms.
```

**Proposta.** Trocar para transicao sem fase de saida (somente enter com fade 120-150 ms, ou mode="popLayout"/sem AnimatePresence). Regra: ate 100 ms o usuario sente instantaneo; hoje o minimo antes de ver a pagina nova e 250 ms, mesmo com dados em cache. Manter transicao direcional (slide) apenas em fluxos de detalhe (/trails -> /trails/:id) no mobile.

**Exemplo prático.**

Gestor alterna entre /manager e /reports 10 vezes por dia: hoje cada clique custa ~500 ms de animacao; depois ~150 ms.

**Benefícios.** Navegacao mais rapida para usuarios recorrentes (gestor/admin), menos sensacao de lentidao.

**Referência.** NN/g Response Times (https://www.nngroup.com/articles/response-times-3-important-limits/); Material Design 3 Duration (https://m3.material.io/styles/motion/easing-and-duration/tokens-specs)

**Aceite.** Tempo entre clique e primeiro quadro da pagina nova medido no DevTools Performance cai de ~250 ms para <=150 ms em rota ja em cache.

### 54. Respeitar prefers-reduced-motion nas animacoes do framer-motion (MotionConfig)

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/components/Providers.tsx:44` · prefers-reduced-motion

**Como está hoje**

```
src/index.css:1112 `@media (prefers-reduced-motion: reduce)` so afeta CSS (animation-duration/transition-duration). framer-motion anima via JS e ignora isso. grep -rn MotionConfig src retorna 0. PageTransition de navegacao (navigation/PageTransition.tsx) nao chama useReducedMotion; existe src/components/PageTransition.tsx que usa useReducedMotion (linha 5) mas ninguem importa (grep por 'components/PageTransition' = 0 resultados). PageLoader (App.tsx:128-180) tem animacoes `repeat: Infinity`.
```

**Proposta.** Envolver a arvore em `<MotionConfig reducedMotion="user">` (em Providers) para desligar transform/layout animations de todo o framer-motion quando o SO pede menos movimento (opacity continua). Apagar o src/components/PageTransition.tsx morto ou aproveitar sua logica. PageLoader e splash devem trocar pulso infinito por indicador estatico. Borda: toggle 'reduzir animacoes' do AccessibilityProvider (src/components/accessibility/AccessibilityProvider.tsx:49) deve alimentar o mesmo valor.

**Exemplo prático.**

Usuaria com vestibulopatia ativa 'Reduzir movimento' no iOS: hoje a pagina ainda desliza 10 px com blur, os aneis do PageLoader pulsam e o PullToRefresh gira; depois so ha troca de opacidade.

**Benefícios.** Acessibilidade real (nao so CSS) e conformidade; sem custo para os demais usuarios.

**Referência.** WCAG 2.2 SC 2.3.3 Animation from Interactions (https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html); framer-motion MotionConfig (https://motion.dev/docs/react-motion-config)

**Aceite.** Com a preferencia do SO ativa, navegar entre rotas nao produz transform (y) nem rotate no PageLoader/PullToRefresh; grep MotionConfig retorna Providers.tsx.

### 55. Corrigir o salto de layout da barra inferior e do padding no mobile (useIsMobile inicia indefinido)

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/hooks/use-mobile.tsx:10` · Layout shift ao carregar

**Como está hoje**

```
src/hooks/use-mobile.tsx:10 `useState<boolean | undefined>(undefined)` e so seta no useEffect (linhas 12-20), retornando `!!isMobile` = false no primeiro render. src/App.tsx MobileGlobalComponents: `if (!isMobile) return null;` (antes de renderizar MobileBottomNav). src/pages/Index.tsx:167 `${isMobile ? 'pb-24' : ''}`. Resultado: primeiro paint em layout desktop, depois barra inferior entra e conteudo ganha 96 px.
```

**Proposta.** Inicializar com `useState(() => typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches)` (SPA pura, nao ha SSR), eliminando o primeiro render errado; opcionalmente reservar o espaco da barra com CSS (`pb-[calc(6rem+env(safe-area-inset-bottom))] md:pb-0`) em vez de depender de JS. Aplicar tambem a useIsMobileWithHydration (linhas 33-50).

**Exemplo prático.**

Colaborador abre o app no celular: hoje o dashboard aparece com sidebar placeholder/desktop e ~1 quadro depois a barra inferior surge e tudo se move; depois ja nasce em modo mobile.

**Benefícios.** CLS menor, sem 'pulo' visivel no primeiro load e na troca de orientacao.

**Referência.** web.dev CLS (https://web.dev/articles/cls) e matchMedia init (https://react.dev/reference/react/useSyncExternalStore)

**Aceite.** Gravacao de Performance em viewport 390 px mostra 0 layout shifts atribuidos a MobileBottomNav/pb-24 no carregamento do /.

### 56. Tocar som/haptico de sucesso so quando a acao realmente conclui

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/components/ui/button.tsx:62` · Feedback de acao em botao

**Como está hoje**

```
src/components/ui/button.tsx:62-80 (handleClick): para variant hero/premium chama `triggerHaptic("success")` e `playSound("success")` no CLIQUE, antes de onClick/mutacao; so depois `onClick?.(e)`. Se a API falha (ex.: useShop.ts:61-63 `toast.error`) o usuario ja ouviu/sentiu sucesso.
```

**Proposta.** No clique usar feedback neutro (haptic 'light', sem som de sucesso); mover success/error para os onSuccess/onError das mutacoes (ou para um helper `useActionFeedback`) para o sinal casar com o resultado. Borda: variantes destructive devem pedir confirmacao antes de qualquer haptic de erro.

**Exemplo prático.**

Resgate na loja com saldo insuficiente no servidor: hoje o botao 'hero' toca som de sucesso e depois aparece toast de erro; depois so toca o som de erro quando a API recusa.

**Benefícios.** Feedback confiavel; evita falsa sensacao de sucesso em resgates e check-ins.

**Referência.** Apple HIG Playing haptics (https://developer.apple.com/design/human-interface-guidelines/playing-haptics); NN/g Visibility of system status (https://www.nngroup.com/articles/ten-usability-heuristics/)

**Aceite.** Forcando erro 500 no resgate nenhum som/haptico de sucesso e emitido; no sucesso o som toca apos o onSuccess.

### 57. Pull-to-refresh com falha visivel, confirmacao de sucesso e escopo da pagina

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/components/mobile/PullToRefresh.tsx:58` · Feedback de acao / latencia

**Como está hoje**

```
src/components/mobile/PullToRefresh.tsx:~58-62 `catch (error) { haptic.trigger("error"); }` sem mensagem visual; src/components/navigation/PageShell.tsx:~72-76 handleRefresh chama `queryClient.invalidateQueries()` (TODAS as queries do app) e so da haptic. O touchmove chama `e.preventDefault()` (PullToRefresh ~39) em handler React (passivo) com `e.cancelable`.
```

**Proposta.** Mostrar no indicador um estado 'Atualizado agora' (check, 800 ms) em sucesso e 'Falha ao atualizar - tentar de novo' em erro (toast ou chip no topo), e limitar a invalidacao as queries ativas da rota (`invalidateQueries({ refetchType: 'active' })`). Registrar o touchmove como listener nao passivo via ref/useEffect para o preventDefault funcionar sem aviso. Respeitar reduced-motion no giro do icone. NAO VERIFICADO em dispositivo real o comportamento do preventDefault passivo.

**Exemplo prático.**

Colaborador puxa a lista de /feed sem rede: hoje o indicador volta ao zero sem explicacao; depois aparece 'Sem conexao - nao foi possivel atualizar'.

**Benefícios.** Fim do silencio em falha de rede; menos refetch desnecessario (custo e bateria).

**Referência.** Material Design 3 Pull to refresh (https://m3.material.io/foundations/interaction/gestures); NN/g Visibility of system status

**Aceite.** Em Offline o pull exibe mensagem de erro visivel; em sucesso mostra confirmacao; o DevTools mostra refetch apenas das queries ativas.

### 58. Recuperar de falha de chunk (deploy novo) com retry e tela especifica

- **Impacto:** medio · **Esforço:** M · **Checagem:** checado
- **Onde:** `src/App.tsx:30` · Lazy chunk lento / falha

**Como está hoje**

```
~85 `lazy(() => import(...))` em src/App.tsx:30-114 sem wrapper de retry (grep -rn 'lazyWithRetry' src = 0). src/components/GlobalErrorBoundary.tsx:15-19 mostra 'Ops! Algo deu errado ... Nossa equipe foi notificada.' para qualquer erro; src/main.tsx:56-57 ignora /Loading chunk \d+ failed/ no Sentry, entao ninguem e notificado, ao contrario do texto. vite.config.ts:15 registerType autoUpdate.
```

**Proposta.** Criar `lazyWithRetry(factory)` (1 retry apos 800 ms; se falhar de novo e for erro de import dinamico, fazer um unico `location.reload()` protegido por flag em sessionStorage). No GlobalErrorBoundary detectar `Failed to fetch dynamically imported module` / ChunkLoadError e mostrar 'Nova versao disponivel - Atualizar' (sem 'equipe notificada'). Borda: nao entrar em loop de reload; offline mostra 'Sem conexao' com tentar de novo.

AJUSTE DA REVISAO: Impacto rebaixado de alto para médio: o precache do SW (vite.config.ts:91) cobre a aba enquanto o SW antigo controla, a falha é intermitente (só abas abertas atravessando deploy, e PWA instalado só quebra depois que o SW novo assume) e um F5 manual já resolve. "Evita erro após cada deploy" é exagero.

Correções técnicas na proposta:
1) Detectar pela string do Vite, não do webpack: `/Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed/i`. `ChunkLoadError`/`Loading chunk N failed` não ocorre nesta stack (rolldown) — deixar só como fallback.
2) Preferir o evento oficial `window.addEventListener('vite:preloadError', e => { e.preventDefault(); ... })` para o caso de preload, junto com o `lazyWithRetry` (o evento cobre o modulepreload, o wrapper cobre o import em si).
3) Flag de sessionStorage tem que ser LIMPA depois de um carregamento bem-sucedido (ex. no próximo import que resolve, ou num `setTimeout` após montar a rota). Como está descrito, após o primeiro deploy da sessão a flag fica suja e o segundo deploy cai no erro sem auto-recuperação.
4) "preserva a confiança" sim, mas "preserva o estado" não: `location.reload()` também perde o estado da aba. Ajustar o benefício para "recupera sozinho em vez de travar", não "preserva o estado".
5) Borda offline: a tela de erro NÃO pode delegar ao OfflineIndicator — ele está dentro do Suspense (src/App.tsx:327) que acabou de estourar, e de todo modo só dispara um toast do sonner (src/components/OfflineIndicator.tsx:23). O fallback precisa checar `navigator.onLine` ele mesmo e, se offline, mostrar "Sem conexão" + "Tentar de novo" SEM reload.
6) Observabilidade: `"Failed to fetch"` em src/main.tsx:54 vai continuar engolindo o erro no Sentry, então não haverá como medir se o fix funcionou. Antes de reportar ganho, ou restringir esse ignoreErrors, ou registrar o caso com `logger.error` (src/services/loggingService.ts:65) / tag própria no Sentry.
7) Corrigir as referências do próprio texto da proposta: GlobalErrorBoundary.tsx:19 e :21 (não 15-19) e main.tsx:54-55 (não 56-57).
8) Esforço M confirmado, mas o custo está nos 85 call sites (src/App.tsx:30-114) + teste; o helper em si é ~20 linhas. Trocar `lazy(` por `lazyWithRetry(` nessas 85 linhas é mecânico — manter diff mínimo, sem reordenar imports.

**Exemplo prático.**

Colaborador deixa a aba aberta, publicamos deploy, ele toca em Ranking e o chunk antigo da 404: hoje ve 'Ops! Algo deu errado' e perde o estado; depois a pagina recarrega sozinha uma vez e abre Ranking.

**Benefícios.** Evita erro apos cada deploy (Vercel publica a cada merge), preserva a confianca e reduz suporte.

**Referência.** web.dev Handle service worker updates (https://web.dev/articles/service-worker-lifecycle); Vite docs vite:preloadError (https://vite.dev/guide/build#load-error-handling)

**Aceite.** Simulando 404 do chunk de /loja a tela nao mostra 'Ops!': ha 1 retry e depois reload unico ou aviso de atualizacao; sem loop.

<details><summary>Checagem do estado atual</summary>

Verificado no HEAD local (b214547, não 6bde6fc) — o núcleo do estado atual confere, com 2 citações erradas.

CONFERE:
1) `grep -c "lazy(() => import" src/App.tsx` = 85, primeira em src/App.tsx:30 (`const Profile = lazy(() => import("./pages/Profile"));`), última em src/App.tsx:114 (`const CampaignHistory = lazy(() => import("./pages/CampaignHistory"));`). `grep -rn "lazyWithRetry\|preloadError\|ChunkLoadError\|dynamically imported" src vite.config.ts index.html` = 0 saída. Nenhum util de retry em src/lib (ls | grep retry/chunk/lazy = vazio).
2) O fallback genérico é alcançado mesmo: src/App.tsx:321 `<GlobalErrorBoundary>` envolve o único `<Suspense fallback={<PageLoader />}>` de src/App.tsx:324, que por sua vez envolve TODO o shell (TopLoadingBar, OfflineIndicator:327, SkipLinks, CommandPalette, AnimatedRoutes). Rejeição de `lazy()` lança no render e cai nesse boundary.
3) O texto existe, mas em src/components/GlobalErrorBoundary.tsx:19 `<h2 ...>Ops! Algo deu errado</h2>` e :21 `Encontramos um problema inesperado. Nossa equipe foi notificada.` — a proposta cita "15-19", errado (15 é o `<AlertTriangle />`).
4) vite.config.ts:15 `registerType: "autoUpdate"` confere.

CITAÇÃO ERRADA (mecanismo): a proposta diz que src/main.tsx:56-57 ignora `/Loading chunk \d+ failed/`. O array está em main.tsx:48-57 e a regex está na linha 55, não 56. Mais relevante: `/Loading chunk \d+ failed/` é texto do webpack e NUNCA casa com Vite/rolldown, que lança "Failed to fetch dynamically imported module". Quem de fato engole o erro é `"Failed to fetch"` em src/main.tsx:54 (ignoreErrors do Sentry casa por substring). Conclusão da proposta ("ninguém é notificado, ao contrário do texto") continua certa — a evidência citada é que está trocada.

NÃO ESTÁ RESOLVIDO EM OUTRO LUGAR, mas há mitigação parcial não citada: vite.config.ts:91 `globPatterns: ["**/*.{js,css,html,ico,png,svg,woff2}"]` + vite.config.ts:87-89 (`maximumFileSizeToCacheInBytes: 4 * 1024 * 1024`, comentário "para que chunks legítimos ... não fiquem fora do precache") põem todo chunk no precache do SW. Enquanto o SW antigo controla a aba, o chunk antigo vem do cache e não dá 404. Não existe aviso de nova versão no app: `grep -rn "useRegisterSW\|virtual:pwa-register\|needRefresh\|updateSW\|skipWaiting\|clientsClaim" src vite.config.ts` = 0 — então quando o SW novo assume (autoUpdate), a aba aberta perde o chunk antigo e aí sim quebra. Ou seja: falha intermitente, não "após cada deploy".

AGRAVANTE A FAVOR DA PROPOSTA: o botão "Tentar novamente" (GlobalErrorBoundary.tsx:27 `onClick={resetErrorBoundary}`) é inútil nesse caso — `React.lazy` guarda a promise rejeitada e relança o mesmo erro para sempre. Por isso o retry tem que ficar DENTRO do factory, como a proposta descreve; está tecnicamente correto.

NÃO QUEBRA NADA: não toca rota (src/App.tsx:311 `<Route path="*" element={<NotFound />} />` intacto), não toca atalhos (useKeyboardShortcuts/CommandPalette), não toca Radix/acessibilidade — o fallback é div própria, sem Dialog/Sheet.

</details>

### 59. Unificar a cadeia de loaders do primeiro acesso (auth -> RBAC -> chunk -> hidratacao)

- **Impacto:** medio · **Esforço:** M · **Checagem:** checado
- **Onde:** `src/components/rbac/ProtectedRoute.tsx:55` · Skeleton por tela vs spinner generico

**Como está hoje**

```
No login/abertura passam em sequencia 4 indicadores diferentes: ProtectedRoute spinner Loader2 (src/components/rbac/ProtectedRoute.tsx:55-60, authLoading) e outro igual na checagem de role (85-90, rbacLoading); PageLoader de tela cheia (src/App.tsx:116); placeholder vazio da sidebar (src/pages/Index.tsx:151-160 `hidden lg:block w-64 ... aria-hidden`); e o spinner de pagina (Profile/Duels). Nenhum compartilha layout.
```

**Proposta.** Criar um unico `<AppShellSkeleton>` (sidebar skeleton no desktop, header + barra inferior no mobile) usado por ProtectedRoute (auth/rbac), PageLoader e Suspense de rota, para que a transicao splash -> auth -> rbac -> chunk -> dados seja o mesmo esqueleto que so troca o miolo. Borda: usuario sem permissao mostra tela de acesso negado (ja existe) sem passar pelo esqueleto de conteudo.

AJUSTE DA REVISAO: Aceitar o problema, recusar o desenho. Três correções:

1. **Tirar a sidebar do skeleton.** Como `AppSidebar` só existe em `Index.tsx:153` e `PersonalStats.tsx`, o esqueleto compartilhado tem de ser neutro (cabeçalho + bloco de conteúdo), sem coluna lateral. Quem quiser sidebar no esqueleto é só a `/` — e lá já existe o placeholder certo (`Index.tsx:151-163`), que deve ficar como está. Reescrever o `exemplo_pratico`: em `/manager` o estável é breadcrumb + barra de título do `PageShell`, não "menu".

2. **Atacar o Suspense único, não só os spinners.** Mover `TopLoadingBar`, `OfflineIndicator`, `SkipLinks` e `MobileGlobalComponents` para FORA do `<Suspense>` de `src/App.tsx:324` e deixar só `<AnimatedRoutes />` dentro (ou pôr um Suspense por rota). Sem isso, trocar o `PageLoader` por skeleton não resolve: o chrome continua desmontando a cada chunk e o aceite ("sem trocar de loader mais de 1 vez") não passa.

3. **Deduplicar o que é trivial e tem ganho imediato:** o bloco de `ProtectedRoute.tsx:55-61` e `:84-90` é idêntico — extrair para uma constante no mesmo arquivo; e os anéis `motion.div` de `Profile.tsx:131` e `Duels.tsx:61` usam o mesmo esqueleto neutro. Note que o 2º spinner só aparece em rota com `requiredRole` (`ProtectedRoute.tsx:70-81`), então "4 telas em sequência" não é o caso comum: em `/`, `/profile` e `/duelos` a sequência real é PageLoader → Loader2 → página (2 trocas). Daí impacto medio, não alto.

4. **A11y que a proposta esqueceu:** o esqueleto deve ter `aria-hidden="true"` nas formas + um `<p className="sr-only" role="status">Carregando…</p>`, e carregar `id="main-content"` (alvo do SkipLinks, hoje só em `Index.tsx:166`). Hoje nenhum dos 5 loaders anuncia nada.

**Exemplo prático.**

Gestor abre /manager pelo atalho do PWA: hoje spinner -> logo pulsando -> spinner -> pagina; depois uma estrutura estavel (menu + cabecalho) onde so o conteudo muda.

**Benefícios.** Percepcao de uma carga continua em vez de 3-4 telas diferentes; menos 'flicker'.

**Referência.** NN/g Skeleton screens (https://www.nngroup.com/articles/skeleton-screens/); web.dev Optimize LCP (https://web.dev/articles/optimize-lcp)

**Aceite.** Gravando o carregamento de /manager no DevTools, os quadros entre splash e conteudo mostram a mesma estrutura (sem trocar de loader mais de 1 vez).

<details><summary>Checagem do estado atual</summary>

Os 4 indicadores citados existem, todos lidos agora:

1. `src/components/rbac/ProtectedRoute.tsx:55-61` — `if (authLoading) { return (<div className="min-h-screen flex items-center justify-center bg-background"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>); }`.
2. `src/components/rbac/ProtectedRoute.tsx:84-90` — bloco `if (rbacLoading)` com markup **byte a byte idêntico** ao de 55-61 (mesmo `min-h-screen flex items-center justify-center bg-background` + `Loader2 w-8 h-8`). Logo não são dois visuais diferentes: é o mesmo quadro duas vezes. E ele só roda em rota com RBAC — `ProtectedRoute.tsx:70-81` (`needsRBACCheck` → `if (!needsRBACCheck) return <>{children}</>`), então `/` (`src/App.tsx:223`), `/profile` (`:231`) e `/duelos` (`:246`) são `<ProtectedRoute>` puro e **nunca** mostram o segundo spinner.
3. `src/App.tsx:116` — `function PageLoader()` full screen com `Shield`, pulse rings e `"Preparando sua experiência 10/10..."`. Confere.
4. `src/pages/Index.tsx:151-163` — `isHydrated ? (<AppSidebar .../>) : (<div className="hidden lg:block w-64 shrink-0 bg-card border-r border-border" aria-hidden="true" />)`. Confere (o comentário na linha 151 já diz "prevents layout shift during hydration").
5. Spinner de página: existe, mas **não é `Loader2`** — é anel `motion.div` girando: `src/pages/Profile.tsx:131` e `src/pages/Duels.tsx:61`, ambos `w-12 h-12 rounded-full border-4 border-primary border-t-transparent`. Quinto visual, idêntico entre si.

Nada disso está resolvido em outro lugar: `src/components/ui/skeleton.tsx:38` é só a primitiva `Skeleton()`; não existe `AppShellSkeleton` nem skeleton de shell (único `Skeleton` em `components/dashboard|navigation` é `src/components/dashboard/LazyWidget.tsx`). Nenhum dos loaders tem `role="status"`, `aria-busy` ou texto sr-only — nem o atual, nem a proposta prevê.

DEFEITO QUE DERRUBA A PROPOSTA COMO ESCRITA: a sidebar **não é global**. `AppSidebar` é renderizado em exatamente dois arquivos — `src/pages/Index.tsx:153` e `src/pages/PersonalStats.tsx` (grep de `AppSidebar` em `src/` retorna só eles + o próprio componente). `/manager` usa `PageShell` (`src/pages/ManagerDashboard.tsx:12`, `import { PageShell } from "@/components/navigation"`), e `src/components/navigation/PageShell.tsx:1-13` importa `GlobalBreadcrumbs`, `DesktopBackButton`, `MobileHeader`, `PullToRefresh` — **nenhuma sidebar**. Então um `AppShellSkeleton` com "sidebar skeleton no desktop" mostraria uma coluna de 256px que desaparece quando `ManagerDashboard` monta: cria um layout shift novo em ~87 das 89 rotas. O `exemplo_pratico` ("estrutura estável menu + cabeçalho" no /manager) descreve um shell que não existe nessa rota.

CAUSA REAL do flicker, que a proposta não endereça: há **um único** `<Suspense>`, na raiz, em `src/App.tsx:324` — `<Suspense fallback={<PageLoader />}>` envolvendo `TopLoadingBar`, `OfflineIndicator`, `SkipLinks`, `MobileGlobalComponents` e `AnimatedRoutes`. Não há Suspense por rota. Logo qualquer chunk lazy desmonta o chrome inteiro (inclusive o `MobileBottomNav` global de `MobileGlobalComponents`) e pinta o `PageLoader` de tela cheia.

Não quebra Radix nem atalho: os loaders não usam Radix, e `PageTransition` (`src/components/navigation/PageTransition.tsx:19`, `key={location.pathname}`) fica DENTRO do `ProtectedRoute`, então trocar skeleton→children no mesmo path não remonta. Único risco de a11y: `id="main-content"` (alvo do SkipLinks) só existe em `src/pages/Index.tsx:166` — o skeleton precisa carregá-lo ou o skip link fica sem destino durante a carga.

</details>

### 60. Barra de topo guiada por carregamento real, unica e sem timer fake

- **Impacto:** medio · **Esforço:** M · **Checagem:** não checada
- **Onde:** `src/components/navigation/TopLoadingBar.tsx:42` · Barra de progresso de rota

**Como está hoje**

```
src/components/navigation/TopLoadingBar.tsx:42 `const finishTimer = setTimeout(completeLoading, 300);` com comentario 'This should ideally be triggered by actual content loading'. Progresso e inventado por setInterval 150 ms. A barra e montada DUAS vezes: src/App.tsx:325 e src/components/navigation/PageShell.tsx:83 (60 paginas usam PageShell). grep -rn useIsFetching src retorna 0.
```

**Proposta.** Manter uma unica instancia (App) e derivar o estado de: (a) navegacao pendente (useNavigation nao existe em BrowserRouter; usar um contexto setado pelo wrapper de Suspense/prefetch) e (b) `useIsFetching() + useIsMutating()` do TanStack Query. Mostrar somente apos 100 ms de espera (evita piscar), crescer assintoticamente e completar so quando ambos zerarem; fade-out de 200 ms. Respeitar reduced-motion (sem animacao de scaleX, so opacidade). Borda: refetch em background (staleTime 5 min) nao deve acender a barra; filtrar por `query.state.fetchStatus` de queries sem dados.

**Exemplo prático.**

Admin abre /audit; a query de logs leva 2,4 s. Hoje a barra some aos 300 ms e a tela fica vazia sem sinal. Depois a barra ate 2,4 s e some quando a tabela renderiza.
```tsx
const fetching = useIsFetching({ predicate: q => q.state.data === undefined });
const visible = useDelayedFlag(fetching > 0 || routePending, 100);
```

**Benefícios.** Sinal honesto de latencia (>1 s = progresso), fim das duas barras sobrepostas e de dois intervalos por navegacao.

**Referência.** Material Design 3 Progress indicators (https://m3.material.io/components/progress-indicators/guidelines); NN/g Response Times

**Aceite.** Com uma query simulada de 2 s a barra permanece visivel por ~2 s e some ao renderizar; existe um unico elemento `fixed top-0 h-0.5` no DOM por navegacao.

### 61. Avisar atualizacao do PWA antes de recarregar (registerType prompt)

- **Impacto:** medio · **Esforço:** M · **Checagem:** não checada
- **Onde:** `vite.config.ts:15` · Primeiro load / PWA

**Como está hoje**

```
vite.config.ts:15 `registerType: "autoUpdate"`. grep -rn 'virtual:pwa-register\|registerSW' src = 0 resultados: nenhum codigo de UI trata a atualizacao do service worker.
```

**Proposta.** Mudar para `registerType: "prompt"` e usar `useRegisterSW` de virtual:pwa-register/react para exibir um toast persistente 'Nova versao pronta - Atualizar' (acao) quando `needRefresh` for true; aplicar `updateServiceWorker(true)` so ao clicar, ou automaticamente se nao houver formulario sujo/rota critica (checkout da loja, quiz em andamento). Borda: usuario no meio de um quiz ou resgate nao deve ser recarregado.

**Exemplo prático.**

Colaborador esta respondendo o Quiz diario; sai deploy. Hoje o SW novo assume e o proximo carregamento de chunk quebra/recarrega. Depois aparece toast 'Atualizar' que ele aciona ao terminar.

**Benefícios.** Sem perda de resposta em andamento; controle do momento da atualizacao.

**Referência.** web.dev Service worker lifecycle - updates (https://web.dev/articles/service-worker-lifecycle); vite-plugin-pwa prompt for update (https://vite-pwa-org.netlify.app/guide/prompt-for-update.html)

**Aceite.** Apos build novo servido, aparece o toast com acao Atualizar e a pagina nao recarrega ate o clique (exceto regra definida para rotas seguras).

### 62. Pre-carregar chunks por intencao (hover/foco/touchstart) e em ociosidade

- **Impacto:** medio · **Esforço:** M · **Checagem:** não checada
- **Onde:** `src/App.tsx:30` · Lazy chunk lento

**Como está hoje**

```
Nenhum prefetch: grep -rn 'prefetch\|preload' em src/components/AppSidebar.tsx src/components/sidebar src/components/mobile/MobileBottomNav.tsx retorna 0 e nao ha `onMouseEnter` com import(). Os imports lazy ficam inline em src/App.tsx:30-114, sem mapa reutilizavel.
```

**Proposta.** Extrair os loaders para `src/lib/routeChunks.ts` (`{ '/loja': () => import('@/pages/Shop'), ... }`), usar o mesmo objeto no lazy() e em um helper `prefetchRoute(path)` chamado em onPointerEnter/onFocus/onTouchStart dos itens de AppSidebar, MobileBottomNav e MobileDrawer, e em `requestIdleCallback` para as 5 rotas mais usadas (/loja, /trails, /feed, /conquistas, /leagues). Borda: respeitar `navigator.connection.saveData` e nao prefetchar rotas de role que o usuario nao tem.

**Exemplo prático.**

Gestor passa o mouse sobre 'Relatorios' na sidebar: o chunk comeca a baixar; ao clicar, a pagina abre sem fallback.

**Benefícios.** Navegacao percebida como instantanea na maioria dos cliques; menos tempo em fallback.

**Referência.** web.dev Prefetch/preload (https://web.dev/articles/link-prefetch) e Reduce JavaScript payloads with code splitting (https://web.dev/articles/reduce-javascript-payloads-with-code-splitting)

**Aceite.** Hover num item da sidebar dispara a requisicao do chunk (aba Network) e o clique seguinte nao renderiza fallback.

### 63. Substituir spinners de tela cheia por skeleton dentro do PageShell (evita pulo de layout)

- **Impacto:** medio · **Esforço:** M · **Checagem:** não checada
- **Onde:** `src/pages/Profile.tsx:130` · Skeleton por tela vs spinner generico

**Como está hoje**

```
Retornos antecipados de tela cheia, antes do PageShell: src/pages/Profile.tsx:130-131 e src/pages/Duels.tsx:60-61 (`min-h-screen flex items-center justify-center` + motion.div rotate 360); tambem src/pages/Shop.tsx:82 e src/pages/TrailDetail.tsx:200 (`animate={{ rotate: 360 }}`). Como o return acontece antes de `<PageShell title=...>` (Profile.tsx:146), titulo, breadcrumb e header sticky so aparecem apos carregar. Existem ~30 componentes Skeleton* prontos em src/components/ui/skeleton.tsx (SkeletonProfileHeader:686, SkeletonDuelList:371).
```

**Proposta.** Para cada pagina da lista (Profile, Duels, SeasonalEventDetail:75, Feedback:65, BIDashboard:77, Pdi:509, TrailDetail:200, Shop:82): renderizar PageShell com titulo imediatamente e colocar o skeleton equivalente no <main> enquanto `loading`. Borda: titulo dinamico (TrailDetail) usa titulo generico ate carregar, sem salto de altura (reservar a altura do header).

**Exemplo prático.**

Colaborador abre /profile: hoje um spinner solto; depois ve 'Perfil' no cabecalho, SkeletonProfileHeader e 4 cards de stats com a altura final.
```tsx
if (loading) return <PageShell title="Perfil"><SkeletonProfileHeader/><SkeletonStatGrid count={4}/></PageShell>;
```

**Benefícios.** Percepcao de velocidade maior, orientacao imediata e sem salto do header (CLS).

**Referência.** NN/g Skeleton screens (https://www.nngroup.com/articles/skeleton-screens/); web.dev CLS (https://web.dev/articles/cls); Material Design 3 Loading (https://m3.material.io/components/progress-indicators/guidelines)

**Aceite.** Nas 8 paginas listadas o titulo do PageShell e visivel no primeiro quadro de loading e nenhum `rotate: 360` de tela cheia permanece (grep retorna 0 nessas paginas).

### 64. Feedback padronizado de botao em acoes assincronas (spinner, aria-busy, largura estavel)

- **Impacto:** medio · **Esforço:** M · **Checagem:** não checada
- **Onde:** `src/components/ui/button.tsx:98` · Feedback de acao em botao

**Como está hoje**

```
src/components/ui/button.tsx:98-106 aceita `loading` (Loader2 + `loadingText || children`) mas sem `aria-busy` e sem travar largura (texto do loadingText muda a largura do botao). Usos que ignoram a prop e improvisam: src/pages/Attendance.tsx:94-95 `{checkIn.isPending ? "Registrando..." : "Check-in"}` sem spinner; src/components/shop/RewardCard.tsx:172 `disabled={... || isPurchasing}` com texto 'Processing...' (em ingles, no meio da UI em PT-BR) e sem spinner.
```

**Proposta.** Em Button: adicionar `aria-busy={loading}`, manter largura minima com `min-w` medida (ou renderizar o texto original invisivel + spinner absoluto), spinner com `motion-safe:animate-spin`, e `aria-disabled` em vez de remover do foco quando loading. Migrar mutacoes que improvisam (Attendance check-in/out, RewardCard, Kudos envio, resgate de missao) para `loading={mutation.isPending}`. Borda: dois cliques rapidos nao disparam duas mutacoes (loading=true ja desabilita).

**Exemplo prático.**

Colaborador toca em Check-in: hoje o botao muda o texto e a largura pula; depois mostra spinner + 'Registrando...' na mesma largura, e leitor de tela anuncia 'ocupado'.
```tsx
<Button loading={checkIn.isPending} loadingText="Registrando..." onClick={() => checkIn.mutate()}>Check-in</Button>
```

**Benefícios.** Feedback consistente, sem salto, acessivel; menos duplo clique.

**Referência.** WCAG 2.2 SC 4.1.3 Status Messages (https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html); Material Design 3 Buttons (https://m3.material.io/components/buttons/guidelines)

**Aceite.** Em Attendance e RewardCard o botao mostra spinner durante isPending, tem aria-busy=true e a largura nao muda entre estados.

### 65. Saldo de moedas e estoque da loja refletidos na hora do resgate, com rollback explicito

- **Impacto:** medio · **Esforço:** M · **Checagem:** não checada
- **Onde:** `src/hooks/useShop.ts:56` · Estado otimista com rollback (loja)

**Como está hoje**

```
src/hooks/useShop.ts:56-66 usePurchaseReward: sem onMutate; so em onSuccess faz invalidateQueries(shopKeys.all) e ['profiles'] e toast.success. src/pages/Shop.tsx:37 e 54-57 controlam `purchasingRewardId` (ja evita duplo clique no mesmo item), mas o saldo exibido (`userCoins`) so muda apos o refetch.
```

**Proposta.** Apos confirmar no dialogo, debitar o saldo localmente no cache do perfil e decrementar o estoque do item (onMutate), travar os demais botoes de resgate enquanto houver compra em andamento (evita gastar o mesmo saldo duas vezes), e em erro devolver o saldo com animacao e toast 'Resgate nao concluido - suas moedas foram devolvidas' + motivo. O servidor segue como fonte de verdade (onSettled invalida). Borda: erro de estoque esgotado atualiza o card para 'Esgotado' em vez de so um toast.

**Exemplo prático.**

Colaborador resgata 'Caneca' de 300 moedas: o contador no topo cai de 1200 para 900 imediatamente; se o servidor recusar, volta para 1200 e o card mostra 'Esgotado'.

**Benefícios.** Confianca no saldo, menos resgates repetidos por duvida, erro claro.

**Referência.** TanStack Query Optimistic Updates (https://tanstack.com/query/latest/docs/framework/react/guides/optimistic-updates); NN/g Error-message guidelines (https://www.nngroup.com/articles/error-message-guidelines/)

**Aceite.** Com resposta de API atrasada em 2 s o saldo ja mostra o debito; com resposta 4xx o saldo volta e o toast cita a devolucao.

### 66. Manter lista anterior visivel durante filtro/paginacao (keepPreviousData)

- **Impacto:** medio · **Esforço:** M · **Checagem:** não checada
- **Onde:** `src/components/Providers.tsx:18` · Skeleton vs spinner / latencia percebida (admin denso)

**Como está hoje**

```
grep -rn 'placeholderData\|keepPreviousData' src retorna 0 resultados, embora existam 272 useQuery em src/hooks. src/components/Providers.tsx:18-26 define queryClient com staleTime 5 min, sem placeholderData default. Trocar filtro/pagina muda a queryKey e a tabela vira skeleton/vazio a cada mudanca.
```

**Proposta.** Adotar `placeholderData: keepPreviousData` nos hooks de lista com filtro/paginacao/busca (audit logs, compras admin da loja, webhooks, campanhas, kudos) e sinalizar `isFetching && isPlaceholderData` com opacidade 60% + barra fina no topo da tabela (sem skeleton). Borda: ao trocar de entidade (outro id) nao reaproveitar dado anterior; manter altura minima da tabela.

**Exemplo prático.**

Admin em /audit troca o filtro de data: hoje a tabela inteira some em skeleton e perde a posicao de scroll; depois as linhas antigas ficam esmaecidas e sao substituidas ao chegar.

**Benefícios.** Menos piscadas, preserva scroll/foco, operacao mais fluida em tela densa.

**Referência.** TanStack Query Paginated/Lagged queries (https://tanstack.com/query/latest/docs/framework/react/guides/paginated-queries); NN/g Response Times

**Aceite.** Ao mudar filtro em AuditLogs a tabela nunca fica vazia entre requisicoes; ha indicador de atualizacao discreto.

### 67. Unificar toasts (Radix + Sonner) e posicionar acima da barra inferior mobile

- **Impacto:** medio · **Esforço:** M · **Checagem:** não checada
- **Onde:** `src/components/Providers.tsx:52` · Toast / feedback de acao

**Como está hoje**

```
src/components/Providers.tsx:52-53 monta `<Toaster />` (radix, ui/toaster) E `<Sonner />` ao mesmo tempo. useKudos.ts usa `useToast` (radix) enquanto useShop.ts:61-63 e OfflineIndicator.tsx:20-26 usam `toast` do sonner. src/components/ui/sonner.tsx:8-24 nao define `position`, `offset` nem `mobileOffset`; MobileBottomNav fica fixo no rodape.
```

**Proposta.** Escolher Sonner como unico sistema, converter os usos de `useToast` (hooks como useKudos/useAttendance/useDuels, ~35 arquivos a listar por grep) via wrapper `notify.success/error/loading/promise`, definir `position="top-center"` no mobile (ou `mobileOffset` = altura da barra + safe-area), duracao por tipo (erro 6 s com acao, sucesso 3 s), `role=status` e `aria-live`. Usar `toast.promise` para acoes >1 s (carregando -> sucesso/erro). Borda: nao empilhar mais de 3.

**Exemplo prático.**

Colaborador envia kudos: hoje toast radix num canto e, em outra acao, toast sonner em outro estilo/posicao, possivelmente sob a barra inferior; depois todos aparecem iguais e visiveis.

**Benefícios.** Consistencia visual, nenhuma mensagem escondida atras da navegacao.

**Referência.** WCAG 2.2 SC 4.1.3 Status Messages (https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html); Material Design 3 Snackbar (https://m3.material.io/components/snackbar/guidelines)

**Aceite.** grep em Providers mostra um unico Toaster; em viewport 390 px o toast nao sobrepoe a barra inferior; hooks usam o mesmo wrapper.

### 68. Restaurar scroll na volta so depois do conteudo existir e com um unico hook

- **Impacto:** medio · **Esforço:** M · **Checagem:** não checada
- **Onde:** `src/hooks/useNavigationHelpers.ts:34` · Layout shift / voltar

**Como está hoje**

```
useScrollRestoration e chamado duas vezes: src/App.tsx (ScrollRestorationProvider) e src/components/navigation/PageShell.tsx:66; cada chamada tem seu proprio `useRef(new Map())` (src/hooks/useNavigationHelpers.ts:34-36). A posicao so e gravada no cleanup do efeito e em `beforeunload` (linhas 38-51) e restaurada com `requestAnimationFrame(() => window.scrollTo(0, savedPosition))` (54-58), antes de a lista ter dados; PageShell.tsx:70 chama `window.scrollTo(0, 0)` no mount. Ordem real dos efeitos NAO VERIFICADA em runtime.
```

**Proposta.** Manter um unico mapa global (module-level ou contexto) chaveado por `location.key`, gravar a posicao no clique de saida (ou em onScroll com throttle) e restaurar quando a query principal sair de loading (ou apos o skeleton ocupar a altura final), em vez de no primeiro frame. Em navegacao 'PUSH' ir ao topo; em 'POP' restaurar. Remover o scrollTo(0,0) incondicional do PageShell.

**Exemplo prático.**

Colaborador rola o feed ate o 40o post, abre um perfil e volta: hoje pode cair no topo ou em posicao errada porque a lista ainda e curta; depois volta exatamente ao post.

**Benefícios.** Retorno ao contexto, principalmente em listas longas no celular.

**Referência.** web.dev Back/forward cache and scroll (https://web.dev/articles/bfcache); NN/g Back button (https://www.nngroup.com/articles/back-button-ux/)

**Aceite.** Rolar /feed, abrir um detalhe e voltar restaura o mesmo offset (+-8 px) mesmo com rede 3G lenta; so existe uma instancia do hook.

### 69. Progresso determinado em operacoes longas (importacao de campanhas, PDFs/exportacoes)

- **Impacto:** medio · **Esforço:** M · **Checagem:** não checada
- **Onde:** `src/components/campaigns/CampaignImportDialog.tsx:1` · Latencia percebida (>1 s = progresso)

**Como está hoje**

```
Operacoes pesadas: src/components/campaigns/CampaignImportDialog.tsx + src/lib/campaignImport.ts (importacao de planilha), src/lib/certificatePdf.ts, src/lib/boardStatsPdf.ts, src/lib/sequenceProcedureStatsExport.ts. grep -n 'progress\|onProgress' src/hooks/useCampaignImports.ts retorna 0; nao ha barra de progresso nem estado 'processando X de Y'.
```

**Proposta.** Para importacao e exportacao: mostrar etapa + contagem ('Validando 120/800 linhas'), botao Cancelar, estado de conclusao com resumo (importadas, ignoradas, com erro e link para baixar erros) e `aria-live=polite`. Processar em lotes cedendo ao event loop (ou Web Worker) para nao travar a UI. Borda: fechar o dialogo durante a importacao pede confirmacao ('a importacao continua em segundo plano?').

**Exemplo prático.**

Admin importa planilha de 800 vendas: hoje botao desabilitado e espera; depois barra de progresso com contagem e relatorio final.

**Benefícios.** Admin nao repete a importacao por achar que travou; menos duplicidade de dados.

**Referência.** NN/g Progress indicators (https://www.nngroup.com/articles/progress-indicators/); Material Design 3 Progress indicators (https://m3.material.io/components/progress-indicators/guidelines)

**Aceite.** Importando 800 linhas a UI mostra contador crescente e permite cancelar; ao final exibe resumo com numeros.

### 70. Fallback atrasado: nao mostrar PageLoader/skeleton antes de ~150 ms e manter 400 ms minimos

- **Impacto:** baixo · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/App.tsx:116` · Latencia percebida (<100 ms sem indicador)

**Como está hoje**

```
src/App.tsx:116-185 PageLoader aparece de imediato no primeiro render suspenso e inclui entrada animada (scale 0.8->1.1, 0.5 s) e texto 'Preparando sua experiencia 10/10...' (linha 181). src/components/rbac/ProtectedRoute.tsx:55-60 e 85-90 exibem spinner Loader2 imediatamente, sem atraso.
```

**Proposta.** Criar hook/componente `<DelayedFallback delay={150} minVisible={400}>` usado por PageLoader, ProtectedRoute e skeletons de rota: nada aparece antes de 150 ms (evita flash em chunk em cache), e quando aparece fica pelo menos 400 ms (evita pisca-pisca). Trocar o texto por copy neutra ('Carregando...') ou nenhuma. Borda: respeitar reduced-motion.

**Exemplo prático.**

Rota ja em cache abre em 80 ms: hoje ainda pisca o logo pulsando por um quadro; depois nao ha indicador nenhum.

**Benefícios.** Remove flashes visuais que fazem o app parecer lento mesmo quando e rapido.

**Referência.** NN/g Response Times (https://www.nngroup.com/articles/response-times-3-important-limits/); Material Design 3 Loading (https://m3.material.io/components/progress-indicators/guidelines)

**Aceite.** Com rota em cache nenhum fallback e renderizado (0 mudancas de DOM para o loader); com latencia 1 s o loader fica visivel por >=400 ms.

---

## Bloco 5 — Consistência e padrões de UI

### 71. Exigir confirmacao ou desfazer na exclusao de template de meta

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/components/admin/GoalsManager.tsx:146` · exclusao sem rede de seguranca

**Como está hoje**

```
src/components/admin/GoalsManager.tsx:146-148 `const handleDelete = (id: string) => { deleteMutation.mutate(id); };` ligado ao botao de lixeira em :322 sem nenhum dialog, e os tres botoes de icone da linha (:316,:319,:322) estao colados (gap-1) com a lixeira ao lado de Duplicar. Existe src/components/UndoToast.tsx (sonner + Undo2, duration 5000) usado apenas em pages/Duels.tsx.
```

**Proposta.** Regra do produto: acao destrutiva sem confirmacao precisa de desfazer; com confirmacao nao precisa. Para templates (baixo custo de recriar) usar UndoToast com soft-delete no cache otimista de TanStack Query: remove da lista, mostra 'Template removido. Desfazer' por 6s e so chama a mutation ao expirar (ou restaura no clique). Separar visualmente a lixeira (mais espaco, cor destructive so no hover). Caso de borda: usuario navega antes dos 6s - executar a exclusao pendente no unmount.

**Exemplo prático.**

Admin em tela densa clica sem querer na lixeira colada ao 'Duplicar' em /admin (aba Metas): hoje o template some na hora. Depois: toast 'Template "Vendas Q4" removido - Desfazer'.

**Benefícios.** Evita perda de dado por misclique, principal risco de listas densas de admin.

**Referência.** NN/g Error Prevention (undo over confirm) https://www.nngroup.com/articles/user-control-and-freedom/ ; Material Design 3 Snackbar action https://m3.material.io/components/snackbar/guidelines

**Aceite.** Excluir template mostra toast com Desfazer; clicar Desfazer restaura o card sem reload; deleteMutation so dispara apos o prazo.

### 72. Remover a dupla animacao de pagina (PageTransition no App e dentro do PageShell)

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/App.tsx:223` · transicao de pagina / micro-interacao

**Como está hoje**

```
App.tsx:223 `<ProtectedRoute><PageTransition><Index /></PageTransition></ProtectedRoute>` (87 ocorrencias de `<PageTransition` em App.tsx) E PageShell.tsx:141 retorna `<PageTransition>` de novo: 60 paginas animam duas vezes (opacity 0->1, y 10->0, `filter: blur(4px)` em navigation/PageTransition.tsx:20-23). Existem tambem duas implementacoes: src/components/PageTransition.tsx (usa useReducedMotion :74) e src/components/navigation/PageTransition.tsx (importada pelo App.tsx:4 e PageShell.tsx:7; nao li uso de useReducedMotion nela).
```

**Proposta.** Manter UMA transicao: a das rotas (App.tsx) e remover a de PageShell.tsx:141/149. Consolidar as duas implementacoes em uma que respeite prefers-reduced-motion (sem blur nem y, so fade 120ms) e use duracao do token do design system. Evitar `filter: blur` animado em tela de admin com tabelas (custo de GPU). Caso de borda: o key={location.pathname} refaz a animacao ao mudar so a query string/aba - usar a chave de rota, nao o pathname completo se a aba mudar a URL.

**Exemplo prático.**

Gestor desktop clica em 'Metas' e ve o conteudo piscar/desfocar duas vezes em sequencia; usuario com 'reduzir movimento' no SO ainda ve blur.

**Benefícios.** Navegacao mais rapida e menos tremida, acessivel a quem desativa movimento.

**Referência.** WCAG 2.2 SC 2.3.3 Animation from Interactions https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html ; web.dev prefers-reduced-motion https://web.dev/articles/prefers-reduced-motion

**Aceite.** React DevTools mostra 1 PageTransition por rota; com emulacao prefers-reduced-motion nao ha blur/translate; so um arquivo PageTransition no repo.

### 73. Botao de fechar unico (PT-BR, 24px+, com nome acessivel) em Dialog, Sheet e Toast

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/components/ui/dialog.tsx:45` · fechar

**Como está hoje**

```
ui/dialog.tsx:45-47 `<X className="h-4 w-4" /><span className="sr-only">Close</span>` (ingles, alvo ~16px sem padding); ui/sheet.tsx:60-62 identico com 'Close'; ui/toast.tsx:73-76 botao `toast-close=""` com `<X className="h-4 w-4"/>` e nenhum sr-only/aria-label (grep de sr-only|aria-label em toast.tsx retorna vazio); ui/drawer.tsx nao tem botao X. 43 arquivos usam `<X ` com tamanhos h-4 w-4 (9), w-4 h-4 (8), w-3.5 (5), w-3 h-3 (4).
```

**Proposta.** Criar `<CloseButton />` em ui/ (icone X, `size-8` minimo 32px com area clicavel 44px no mobile via `before:absolute before:-inset-2`, aria-label 'Fechar', foco visivel) e usar em Dialog, Sheet, Toast e nos 43 usos avulsos de X como botao de fechar. Posicao fixa: canto superior direito, nunca esquerdo. Caso de borda: dialog com `onPointerDownOutside` bloqueado (fluxo critico) mantem o X.

**Exemplo prático.**

Colaborador no celular tenta fechar o modal de resgate: alvo de 16px com o dedo, erra e toca no overlay; leitor de tela anuncia 'Close' em ingles.\n```tsx\n<DialogPrimitive.Close asChild><CloseButton /></DialogPrimitive.Close>\n```

**Benefícios.** Fechar confiavel com o polegar, idioma coerente, conformidade WCAG.

**Referência.** WCAG 2.2 SC 2.5.8 Target Size (Minimum) https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html ; Apple HIG Buttons (44pt) https://developer.apple.com/design/human-interface-guidelines/buttons

**Aceite.** Todos os overlays tem botao com aria-label 'Fechar' e alvo >= 24x24 (44 em mobile); grep 'sr-only">Close' retorna 0.

### 74. Restringir som/haptic automatico do Button (hoje toca 'erro' ao clicar Excluir)

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/components/ui/button.tsx:72` · micro-interacoes do botao

**Como está hoje**

```
ui/button.tsx:72-83: todo clique chama triggerHaptic e playSound; default `playSound("click")`, e `else if (variant === "destructive" || variant === "warning") playSound("error")` (linha ~83) antes de qualquer resultado; variant success/hero/premium tocam 'success' ao clicar. O ramo `asChild` (button.tsx:61-63 `return <Comp className=... {...props} />`) retorna cedo e nao dispara haptic/som, entao `<Button asChild><Link/></Button>` (NotFound.tsx:63) e `<Button>` se comportam diferente. `loadingText` (:98) tem 0 usos fora do proprio button.tsx. Respeito a configuracao de som do usuario depende de useFeedback.ts (nao li o suficiente para afirmar).
```

**Proposta.** Som/haptic so por opt-in explicito (`sound="success"`) ou disparado pelo RESULTADO da mutation (onSuccess/onError), nao pelo clique. Remover o default de som por variante; manter haptic 'light' leve e identico para asChild. Respeitar `prefers-reduced-motion` e a configuracao do SoundSettingsProvider (checar). Caso de borda: botao destructive de confirmacao nao deve soar 'erro' - o erro e quando a acao falha.

**Exemplo prático.**

Admin clica 'Excluir' no dialog de confirmacao e ouve o som de erro enquanto a acao esta dando certo; em escritorio aberto isso incomoda 40 pessoas.

**Benefícios.** Feedback sonoro com significado real; comportamento igual com e sem asChild; menos ruido no ambiente de trabalho.

**Referência.** Material Design 3 Sound https://m3.material.io/styles/sound/overview ; WCAG 2.2 SC 1.4.2 Audio Control https://www.w3.org/WAI/WCAG22/Understanding/audio-control.html

**Aceite.** Clique em Button destructive nao toca som; Button asChild e normal tem mesmo haptic; teste unitario cobre os dois ramos.

### 75. Formatar numeros e datas sempre em pt-BR com helpers unicos

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/components/MobileDrawer.tsx:225` · formatacao

**Como está hoje**

```
`toLocaleString()` sem locale: 58 ocorrencias (MobileDrawer.tsx:162,225,232 mostram XP e moedas; ui/power-ups.tsx:126, ui/team-challenges.tsx:171,272, ui/micro-interactions.tsx:225,329-330, ui/chart.tsx:212), contra 94 `toLocaleString("pt-BR")` + 7 com aspas simples; `toLocaleDateString()` sem locale x6 contra x11 com pt-BR; formatos date-fns: 'dd/MM/yyyy' x21, 'dd/MM/yyyy HH:mm' x8, 'dd/MM/yy HH:mm' x4, 'dd MMM' x5. Existe lib/ com helpers pontuais (wagerIntegrityExport.ts etc.) mas nenhum formatNumber/formatDate central encontrado em src/lib por grep.
```

**Proposta.** Criar src/lib/format.ts: `formatNumber(n)` (Intl.NumberFormat('pt-BR')), `formatCoins(n)` ('1.234 moedas'), `formatDate(d, 'short'|'long'|'datetime')`, `formatRelative`. Trocar os 58+6 usos sem locale e padronizar dd/MM/yyyy (curta) e 'd de MMMM' (longa). Fixar o locale pois navegador do colaborador pode estar em en-US. Caso de borda: abreviar milhares (12,3 mil) so em cards compactos de dashboard.

**Exemplo prático.**

Colaborador com celular em ingles ve '12,450 XP' (virgula de milhar) no drawer e '12.450' na Loja.

**Benefícios.** Numeros iguais em todas as telas, independente do aparelho; menos duvida sobre saldo.

**Referência.** web.dev Internationalization / Intl https://web.dev/articles/intl ; Material Design 3 Content design (dates/numbers) https://m3.material.io/foundations/content-design/style-guide/dates-and-times

**Aceite.** grep 'toLocaleString()\\|toLocaleDateString()' retorna 0; teste de snapshot com navigator.language en-US mostra ponto de milhar.

### 76. Dialog com altura maxima e rolagem interna (e folha inferior no celular)

- **Impacto:** medio · **Esforço:** M · **Checagem:** checado
- **Onde:** `src/components/ui/dialog.tsx:39` · modais

**Como está hoje**

```
ui/dialog.tsx:39 DialogContent: `fixed left-[50%] top-[50%] ... grid w-full max-w-lg ... gap-4 border bg-background p-6 ... sm:rounded-lg` sem `max-h-*` nem `overflow-y-auto` (grep de max-h|overflow em dialog.tsx e alert-dialog.tsx retorna vazio). Dos 95 `<DialogContent` no src, so 21 linhas definem `max-h-[...]` por conta propria (cada uma com valor diferente). Shop.tsx:259-262 usa DialogFooter dentro de dialog alto (`h-14` botoes) e a mesma pagina existe ui/drawer.tsx e ui/sheet.tsx para mobile.
```

**Proposta.** No componente base: `max-h-[calc(100dvh-2rem)] overflow-y-auto`, header e footer fixos (sticky) com a rolagem so no corpo; abaixo de 640px renderizar como Drawer/bottom sheet (reuso de ui/drawer.tsx) com alca de arrastar para fechar. Remover os 21 max-h avulsos. Caso de borda: teclado virtual do iOS - usar 100dvh e `scroll-padding`; formulario longo com erro de validacao rola ate o primeiro campo invalido.

AJUSTE DA REVISAO: A proposta quebra coisa e erra o alvo. Corrigida:

QUEBRA 1 (a propria causa que diz consertar). Por `max-h` + `overflow-y-auto` no MESMO no de dialog.tsx:39 faz o botao de fechar rolar para fora: src/components/ui/dialog.tsx:45 e `<DialogPrimitive.Close className="absolute right-4 top-4 ...">`, filho absoluto do elemento que passaria a rolar — em modal longo o X desaparece. Correto: manter o no externo com `max-h-[calc(100dvh-2rem)] overflow-hidden grid grid-rows-[auto_1fr_auto]`, deixar o X e o DialogHeader na faixa fixa e por `overflow-y-auto` somente no corpo (ou `sticky top-0 bg-background` no header e `sticky bottom-0` no DialogFooter, dialog.tsx:54-62).

QUEBRA 2. Nao remover os 21 `max-h` avulsos as cegas: os 5 chamadores com `overflow-hidden` (Shop.tsx:196, AvatarCustomizer.tsx:112, SuccessionPanel.tsx:117, OnboardingModal.tsx:125, TrailDependencyTree.tsx:441) ficam sem rolagem por causa do twMerge e precisam ser editados um a um. O "aceite" por grep de `max-h-[` nao detecta isso — troque por: nenhum `<DialogContent>` com `overflow-hidden` sem corpo rolavel interno.

QUEBRA 3. NAO trocar o proprio DialogContent por Drawer abaixo de 640px. DialogContent e `forwardRef` (dialog.tsx:30-33) e shop-admin/PurchaseGovernanceDialog.tsx:91 passa `ref={ref}`; os 95 call sites usam DialogHeader/DialogTitle/DialogFooter do Radix dialog, que dentro de um `DrawerPrimitive.Content` (drawer.tsx:31, vaul) ficam fora do contexto correto; e `max-w-2xl/3xl/4xl` perde sentido em bottom sheet. O caminho e adotar `ResponsiveDialog*` (responsive-dialog.tsx) tela por tela, nas que importam no celular (Shop resgate, PeerRecognition kudos, Checkins, GoalBetDialog), nao mutar a base.

QUEBRA 4. `responsive-dialog.tsx:126` usa `className="px-4 pb-safe-bottom"` e `pb-safe-bottom` NAO EXISTE: grep de "safe" em tailwind.config.ts nao retorna nada e src/index.css so define `.pb-bottom-nav-safe` (index.css:1271). Adotar o componente como esta entrega padding-bottom nulo. Troque por `pb-[calc(1rem+env(safe-area-inset-bottom))]` ou adicione o utilitario.

QUEBRA 5 (breakpoint). A proposta diz "abaixo de 640px", mas `useIsMobile` (src/hooks/use-mobile.tsx:3) usa `MOBILE_BREAKPOINT = 768`. Usar os dois cria a faixa 640-767px com dialog centrado e estilos de sheet. Padronize em 768 (o do hook).

ESCOPO FORA. "Formulario longo com erro de validacao rola ate o primeiro campo invalido" nao existe em lugar nenhum hoje e nao e parte de "altura maxima" — tire para etapa propria. `100dvh` ja tem utilitarios prontos em src/index.css:1224-1237 (`.max-h-screen-safe`), reuse em vez de inventar.

IMPACTO. Rebaixei para medio: o teto/rolagem faltando e real e atinge 74 dos 95 modais, mas os dois exemplos usados como prova sao os fracos (resgate nao tem teclado; kudos cabe em 667px sem teclado). Esforco M vale para o escopo corrigido (base com corpo rolavel + X fixo + limpar os 21 avulsos + consertar os 5 overflow-hidden). Com o bottom sheet nos 95 call sites e L — separe em duas etapas.

**Exemplo prático.**

Colaborador abre 'Resgatar item' ou formulario de Kudos em iPhone SE com teclado aberto: o topo do dialog (titulo e X) ou o botao 'Confirmar' fica fora da tela e nao ha como rolar. Depois: corpo rola, botoes sempre visiveis.\n```tsx\n<DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">\n```

**Benefícios.** Fluxos de resgate, kudos e formularios de admin completaveis no celular; desistencias por botao inacessivel caem.

**Referência.** Material Design 3 Dialogs / bottom sheets https://m3.material.io/components/bottom-sheets/overview ; WCAG 2.2 SC 1.4.10 Reflow https://www.w3.org/WAI/WCAG22/Understanding/reflow.html

**Aceite.** Em 375x667 com teclado simulado, o botao de confirmar do dialog de resgate e alcancavel; grep 'max-h-\\[' em DialogContent so em excecoes justificadas.

<details><summary>Checagem do estado atual</summary>

CONFERE (li agora, HEAD=b214547, nao 6bde6fc). src/components/ui/dialog.tsx:39 e literalmente `"fixed left-[50%] top-[50%] z-50 grid w-full max-w-lg translate-x-[-50%] translate-y-[-50%] gap-4 border bg-background p-6 shadow-lg duration-200 ... sm:rounded-lg"` — sem `max-h-*` e sem `overflow`. `grep -rn "max-h|overflow" src/components/ui/dialog.tsx src/components/ui/alert-dialog.tsx` retorna VAZIO. Contagem confirmada: 95 `<DialogContent` em src, 21 com `max-h-[...]` proprio e cada um com valor diferente (85vh, 80vh, 90vh: DemographicAttributesManager.tsx:408, ENPSDashboard.tsx:219, GoalBetDialog.tsx:174, Checkins.tsx:130 e 157 etc.). Caso real de dano: src/components/PeerRecognition.tsx:112 `<DialogContent><GiveKudosForm .../></DialogContent>` nu, com form de ~5 blocos (PeerRecognition.tsx:71-89: grid de badges, input, ScrollArea h-32, Textarea, Button "Enviar") — sem teto nem rolagem.

MAS DUAS CORRECOES DE FATO:
1) A metade "bottom sheet no celular" JA ESTA CONSTRUIDA e esta MORTA: src/components/ui/responsive-dialog.tsx:74-137 (`ResponsiveDialog`, `ResponsiveDialogContent` -> `DrawerContent` se `useIsMobile()`, senao `DialogContent`), 211 linhas, com Header/Title/Footer/Close espelhados. `grep -rn "responsive-dialog"` fora do proprio arquivo: ZERO importadores. E a alca de arrastar que a proposta pede ja existe em src/components/ui/drawer.tsx:39 (`<div className="mx-auto mt-4 h-2 w-[100px] rounded-full bg-muted" />`) + vaul. Entao nao se constroi nada novo: adota-se o que existe.
2) O exemplo-bandeira da proposta esta errado nos dois eixos. src/pages/Shop.tsx:195-267 (dialog "Confirmar Resgate") nao tem NENHUM input — nunca abre teclado virtual. E src/pages/Shop.tsx:196 e `<DialogContent className="max-w-md ... p-0 overflow-hidden rounded-[2rem] ...">`: como src/lib/utils.ts:4-6 usa `twMerge`, o `overflow-hidden` do chamador VENCE o `overflow-y-auto` que a proposta poria na base — ou seja, a correcao proposta nao conserta justamente o dialog que ela usa como prova. Mesmo caso em AvatarCustomizer.tsx:112, manager/SuccessionPanel.tsx:117, onboarding/OnboardingModal.tsx:125, TrailDependencyTree.tsx:441. A citacao "Shop.tsx:259-262 usa DialogFooter" tambem esta deslocada: o DialogFooter esta em Shop.tsx:249 e os botoes `h-14` em 253 e 260.

</details>

### 77. Unificar notificacoes em um unico sistema de toast (sonner)

- **Impacto:** medio · **Esforço:** M · **Checagem:** não checada
- **Onde:** `src/components/Providers.tsx:52` · toast sonner vs useToast

**Como está hoje**

```
Dois sistemas montados juntos: src/components/Providers.tsx:52-53 `<Toaster />` (radix) e `<Sonner />`. sonner: 659 chamadas toast.success/error em src; useToast: 95 `toast({` em 22 arquivos (ex.: hooks/useKudos.ts:26,50,108; useGoals, useCheckins, useLeagues, useNotifications, useAnnouncements, useCelebrations, useMoodTracker, pages/Checkins.tsx, pages/Goals.tsx, pages/QuestBuilder.tsx). use-toast.ts:5 `const TOAST_LIMIT = 1;` e :6 `TOAST_REMOVE_DELAY = 1000000`. Posicao do radix: ui/toast.tsx:17 `fixed top-0 ... sm:bottom-0 sm:right-0` (topo no celular, canto inferior no desktop); sonner sem `position` (sonner.tsx:10-24).
```

**Proposta.** Escolher sonner como unico sistema (659 vs 95 chamadas, ja tem toast.warning no OfflineIndicator e toast com acao no UndoToast). Criar src/lib/notify.ts com notify.success/error/info/warning/promise e migrar os 22 arquivos de useToast (`toast({title, description, variant:'destructive'})` vira `notify.error(title, {description})`). Remover `<Toaster />` radix, ui/toaster.tsx, ui/toast.tsx e hooks/use-toast.ts depois da migracao. Definir position unica (bottom-center no mobile acima do MobileBottomNav, bottom-right no desktop), duracoes por tipo (sucesso 4s, erro 8s com botao fechar) e limite de 3 empilhados. Caso de borda: com TOAST_LIMIT=1 o segundo toast radix apaga o primeiro (usuario perde a mensagem de erro se um sucesso chegar logo depois); toasts devem ter id para deduplicar (OfflineIndicator ja usa id).

**Exemplo prático.**

Colaborador envia Kudos (useKudos usa radix, aparece no TOPO no celular) e logo depois resgata item (sonner, aparece embaixo): hoje as duas confirmacoes surgem em lugares e estilos diferentes e a primeira some. Depois: ambas no mesmo lugar, empilhadas.\n```ts\n// src/lib/notify.ts\nimport { toast } from 'sonner';\nexport const notify = {\n  success: (m: string, o?: ExternalToast) => toast.success(m, { duration: 4000, ...o }),\n  error: (m: string, o?: ExternalToast) => toast.error(m, { duration: 8000, closeButton: true, ...o }),\n};\n```

**Benefícios.** Colaborador ve feedback sempre no mesmo lugar e sem perder mensagem; menos bundle (radix toast sai); um unico ponto para tema/dark, acessibilidade e som.

**Referência.** Material Design 3 Snackbar https://m3.material.io/components/snackbar/guidelines ; WCAG 2.2 SC 4.1.3 Status Messages https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html

**Aceite.** grep -rn 'use-toast' src retorna 0; `<Toaster />` radix removido de Providers.tsx; todos os toasts aparecem na mesma posicao em 390px e 1280px; teste de dois toasts seguidos mostra ambos.

### 78. Eliminar titulo duplicado quando a pagina ja esta dentro do PageShell

- **Impacto:** medio · **Esforço:** M · **Checagem:** não checada
- **Onde:** `src/components/navigation/PageShell.tsx:111` · header de pagina

**Como está hoje**

```
PageShell renderiza h1 + breadcrumbs (PageShell.tsx:111 `<h1 className="text-3xl md:text-5xl font-black ...">{title}</h1>`) mas paginas renderizam o proprio cabecalho: AdminPanel.tsx:113 `<PageShell title="Painel Administrativo">` e :124 `<h1 className="text-3xl font-bold">Painel Administrativo</h1>` + subtitulo; ManagerDashboard.tsx:155 e :161 `<h1 className="text-2xl font-bold ...">Dashboard do Gestor</h1>`; Attendance.tsx:164 `title="Ponto"` vs :175 `<h1>Controle de Ponto</h1>`. 52 paginas tem `<h1` proprio com ~12 combinacoes de classes (text-3xl font-bold x15, text-2xl font-bold x8, text-xl font-bold x6, text-3xl md:text-5xl font-black...). 60 de 87 paginas usam PageShell; 27 nao (Auth, SecurityDashboard, WebhooksAdmin, ExecutiveDashboard...).
```

**Proposta.** Definir contrato unico: PageShell (ou novo PageHeader) recebe title, subtitle, icon e `actions` (slot da acao primaria a direita) e e o UNICO dono do h1. Paginas removem seus h1 internos. Escala tipografica: h1 text-2xl md:text-3xl font-bold (a atual 5xl font-black ocupa 2 linhas em 390px e gasta altura em tela densa de admin). Migrar as 27 paginas fora do shell em lotes. Caso de borda: paginas com titulo dinamico (TrailDetail, SalesCampaignDetail) passam title do dado carregado e mostram Skeleton ate la.

**Exemplo prático.**

Admin abre /admin: hoje ve 'Painel Administrativo' gigante (shell) e logo abaixo outro 'Painel Administrativo' com icone Settings. Depois: um unico cabecalho com 'Gerenciamento centralizado da plataforma' como subtitle.\n```tsx\n<PageShell title="Painel Administrativo" subtitle="Gerenciamento centralizado da plataforma" icon={<Settings/>} actions={<Button>Novo</Button>}>\n```

**Benefícios.** Admin ganha ~150px de altura util; leitores de tela deixam de ouvir dois h1; titulo da pagina, breadcrumb e aba do navegador passam a coincidir.

**Referência.** WCAG 2.2 SC 2.4.6 Headings and Labels https://www.w3.org/WAI/WCAG22/Understanding/headings-and-labels.html ; NN/g Page titles https://www.nngroup.com/articles/page-titles/

**Aceite.** Cada rota autenticada tem exatamente 1 h1 (teste Playwright contando `h1`); AdminPanel/ManagerDashboard/Attendance sem h1 proprio; slot `actions` documentado em Storybook.

### 79. Fonte unica de nomes de tela (menu, breadcrumb, titulo, busca)

- **Impacto:** medio · **Esforço:** M · **Checagem:** não checada
- **Onde:** `src/components/navigation/GlobalBreadcrumbs.tsx:48` · nomenclatura de telas

**Como está hoje**

```
/ponto tem 4 nomes: AppSidebar.tsx:63 e MobileDrawer.tsx:38 'Ponto'; GlobalBreadcrumbs.tsx:84 'Registro de Ponto'; PageShell Attendance.tsx:164 'Ponto'; h1 Attendance.tsx:175 'Controle de Ponto'. /loja: sidebar AppSidebar.tsx:125 'Loja', breadcrumb GlobalBreadcrumbs.tsx:61 'Marketplace', CommandPalette.tsx:136 e GlobalSearch.tsx:123 'Loja de Recompensas', Shop.tsx:63 'Loja de Recompensas', MobileDrawer.tsx:45 chama /manager de 'Quests' enquanto breadcrumbs usam rotulos proprios. Cada lista (AppSidebar, MobileDrawer, MobileBottomNav, CommandPalette, GlobalSearch, GlobalBreadcrumbs:48-88) tem seu array de labels.
```

**Proposta.** Criar src/config/routes.ts com `{path, label, shortLabel, icon, group, roles}` e fazer AppSidebar, MobileDrawer, MobileBottomNav, CommandPalette, GlobalSearch, breadcrumbs e title do PageShell lerem dele. Regra: label curto no menu (Loja, Ponto), mesmo label como h1/breadcrumb; sinonimos ('Marketplace', 'Registro de Ponto') viram keywords de busca. Teste unitario: todo path de routes.ts existe em App.tsx.

**Exemplo prático.**

Colaborador toca em 'Ponto' no menu, ve 'Registro de Ponto' no breadcrumb e 'Controle de Ponto' no titulo e acha que abriu outra tela. Depois: 'Ponto' em todos.

**Benefícios.** Orientacao previsivel; elimina o tipo de bug da proposta seguinte (rota errada em lista isolada); onboarding/suporte falam de uma tela com um nome so.

**Referência.** NN/g Consistency and Standards https://www.nngroup.com/articles/ten-usability-heuristics/ ; WCAG 2.2 SC 3.2.4 Consistent Identification https://www.w3.org/WAI/WCAG22/Understanding/consistent-identification.html

**Aceite.** Uma unica fonte de labels; grep de 'Marketplace' e 'Registro de Ponto' em components retorna 0; teste cruza routes.ts com rotas de App.tsx.

### 80. Um unico landmark main por pagina e foco movido ao trocar de rota

- **Impacto:** medio · **Esforço:** M · **Checagem:** não checada
- **Onde:** `src/components/navigation/PageShell.tsx:134` · estrutura de pagina / foco

**Como está hoje**

```
PageShell.tsx:134 `<main className="focus:outline-none" tabIndex={-1}>` e paginas dentro dele abrem outro `<main>`: AdminPanel.tsx:130 `<main className="container max-w-7xl ...">`, Attendance.tsx:69. O comentario 'Focus management' (PageShell.tsx:66-69) so executa `window.scrollTo(0, 0)`; nada chama `.focus()` no main. Alem disso min-h-screen duplicado: PageShell.tsx:82 e 27 paginas com `min-h-screen bg-background` aninhado (AdminPanel.tsx:117, ManagerDashboard.tsx:157) gera rolagem extra.
```

**Proposta.** Paginas passam a usar `<div>`/`<section>` e so o shell tem `<main id="main-content">` (alvo do SkipLinks). No efeito de mount/rota: `mainRef.current?.focus({preventScroll:true})` e anunciar o titulo num `aria-live=polite` oculto. Remover min-h-screen e bg-background das paginas (o shell/layout ja define). Caso de borda: nao roubar foco quando a navegacao foi por voltar do navegador com scroll restaurado ou quando ha dialog aberto.

**Exemplo prático.**

Usuario de leitor de tela entra em /admin pelo menu: foco permanece no link do menu e o leitor nao anuncia a nova pagina; ao navegar pelos landmarks ouve dois 'main'.

**Benefícios.** Acessibilidade basica de SPA; sem barra de rolagem fantasma em desktop.

**Referência.** WCAG 2.2 SC 1.3.1 e 2.4.1 Bypass Blocks https://www.w3.org/WAI/WCAG22/Understanding/bypass-blocks.html ; web.dev SPA focus management https://web.dev/articles/focus

**Aceite.** axe nao reporta 'landmark-no-duplicate-main'; apos navegar, document.activeElement e o main; sem scroll vertical vazio em /admin.

### 81. Dar nome acessivel e tooltip a todo botao so-icone

- **Impacto:** medio · **Esforço:** M · **Checagem:** não checada
- **Onde:** `src/components/ui/button.tsx:33` · botoes de icone

**Como está hoje**

```
127 linhas com `size="icon..."`, 118 delas na mesma linha sem `aria-label`/`title` (contagem por linha; tags quebradas em varias linhas podem ter label na linha seguinte, NAO VERIFICADO por arquivo). Exemplos lidos: admin/GoalsManager.tsx:316,319,322 (Editar/Duplicar/Excluir sem rotulo), admin/DepartmentsManager.tsx:147 `<Button variant="ghost" size="icon" ...><Pencil className="w-4 h-4" /></Button>`, shop-admin/RewardsManager.tsx:160-163, admin/PositionsManager.tsx:233,377, admin/PenaltyRulesManager.tsx:292, admin/IpWhitelistManager.tsx:256, trails/TrailModuleEditor.tsx:287, admin/AnnouncementPublisher.tsx:266. Bom exemplo ja existente: MobileHeader.tsx:60 `aria-label="Abrir menu"`.
```

**Proposta.** Criar `IconButton` (envolve Button size icon) com prop obrigatoria `label: string` que vira aria-label + Tooltip (desktop) e falha no TypeScript se omitida. Regra de lint (eslint-plugin-jsx-a11y control-has-associated-label) para pegar os casos novos. Migrar por pasta, comecando pelas tabelas de admin. Caso de borda: botoes em celulas de tabela devem incluir o nome do item ('Excluir template Vendas Q4').

**Exemplo prático.**

Admin em tabela densa passa o mouse na lixeira e nao ve nada; leitor de tela diz so 'botao'.\n```tsx\n<IconButton label={`Excluir ${t.title}`} icon={Trash2} variant="ghost" onClick={...}/>\n```

**Benefícios.** Admin identifica a acao sem adivinhar; acessivel por teclado e leitor de tela; menos misclique destrutivo.

**Referência.** WCAG 2.2 SC 4.1.2 Name, Role, Value https://www.w3.org/WAI/WCAG22/Understanding/name-role-value.html ; Material Design 3 Icon buttons https://m3.material.io/components/icon-buttons/accessibility

**Aceite.** TypeScript recusa IconButton sem label; lint a11y passa nas pastas admin/ e shop-admin/; axe sem 'button-name'.

### 82. Padronizar o botao Voltar (desktop, mobile e telas avulsas)

- **Impacto:** medio · **Esforço:** M · **Checagem:** não checada
- **Onde:** `src/components/navigation/DesktopBackButton.tsx:44` · botao voltar

**Como está hoje**

```
Tres implementacoes: DesktopBackButton.tsx:56 `<ArrowLeft className="w-4 h-4"/>` + label; MobileBackButton.tsx:41 `<ChevronLeft className="h-6 w-6" />` em `w-10 h-10` (40px, so icone) e MobilePageLayout.tsx:131 `aria-label="Voltar"` proprio; paginas fazem o seu: Runbook.tsx:205 e WebhookSubscriptionDetail.tsx:275 `<ArrowLeft/> Voltar`, WebhookSubscriptionNew.tsx:120, WebhooksExecutive.tsx:70 (so icone com aria-label), CampaignHistory.tsx:97 'Voltar para campanhas', CampaignTeamRanking.tsx:186 'Voltar para a campanha', ForgotPassword.tsx:103 'Voltar ao login', SeasonalEventDetail.tsx:94 'Voltar ao inicio' e :111 `<DesktopBackButton label="Voltar">`, TrailDetail.tsx:213 'Voltar as Trilhas'. Rotulo e destino variam (Voltar / Voltar para X / Voltar ao X; 'para a campanha' vs 'para campanhas').
```

**Proposta.** Um componente BackButton responsivo: desktop = ArrowLeft + 'Voltar'; mobile = icone ChevronLeft/ArrowLeft (iOS/Android) com alvo 44px, sempre com aria-label 'Voltar para {pai}'. Destino vem de config/routes.ts (parent) com fallback para history -1 so se a origem for da propria app (state.from). Pagina avulsa passa apenas `to` e `label` opcional ja no formato 'Voltar para {Nome}'. Remover as 6 copias artesanais. Caso de borda: deep link (push) sem historico - ir ao pai logico, nunca sair do app.

**Exemplo prático.**

Colaborador chega em /trails/42 por notificacao push e toca Voltar: hoje depende do historico e pode sair do app; depois vai para /trails.

**Benefícios.** Voltar previsivel em todos os perfis; alvo tocavel no celular; um ponto de manutencao.

**Referência.** Material Design 3 Navigation (up vs back) https://m3.material.io/foundations/navigation/overview ; Apple HIG Navigation bars https://developer.apple.com/design/human-interface-guidelines/navigation-bars

**Aceite.** Todos os Voltar renderizam o mesmo componente; alvo >= 44px no mobile (teste de tamanho Playwright); deep link /trails/:id volta a /trails.

### 83. Adotar EmptyState em todas as listas vazias e aceitar link na acao

- **Impacto:** medio · **Esforço:** M · **Checagem:** não checada
- **Onde:** `src/components/ui/empty-state.tsx:24` · empty state

**Como está hoje**

```
Existe ui/empty-state.tsx:24 (icone, title, description, action, secondaryAction, compact) mas so 6 paginas o importam; 49 paginas tem texto proprio 'Nenhum/Nenhuma', 60 ocorrencias de linha: admin/DepartmentsManager.tsx:176 `<p className="text-muted-foreground">Nenhum departamento cadastrado</p>`, admin/UsersManager.tsx:248, admin/GoalsManager.tsx:298 (com ponto final), admin/DevelopmentPlanManager.tsx:122, admin/ENPSDashboard.tsx:184, ui/daily-challenges.tsx:342, graficos 'Nenhum dado disponivel' (AdminMetricsCharts.tsx:51, MetricsCharts.tsx:116, ENPSTrendChart.tsx:260,314) e shop/PurchaseHistory.tsx:45 `Nenhum Registro Encontrado` em uppercase italic. A API de acao (empty-state.tsx:9-12) so aceita `onClick`, sem `to`/Link, e usa Button size sm/default conforme compact.
```

**Proposta.** Estrutura unica: icone + titulo ('Nenhum departamento ainda') + descricao com o proximo passo + 1 acao primaria (colaborador: 'Ver trilhas'; admin: 'Criar primeiro departamento'). Variantes: `no-data` (primeira vez, CTA), `no-results` (filtro: 'Limpar filtros'), `error` (Tentar novamente). Estender action para `{label, onClick | to}`. Para graficos, variante `compact` com altura minima do grafico para nao pular layout. Migrar as 60 ocorrencias por pasta. Caso de borda: perfil sem permissao de criar nao ve CTA (texto neutro).

**Exemplo prático.**

Colaborador novo abre Historico de resgates: ve 'NENHUM REGISTRO ENCONTRADO' em itálico caixa-alta sem saida. Depois: 'Voce ainda nao resgatou nada' + botao 'Ver a loja'.

**Benefícios.** Tela vazia vira ponto de ativacao (primeiro resgate, primeira meta) em vez de beco sem saida; tom unico.

**Referência.** NN/g Empty states https://www.nngroup.com/articles/empty-state-interface-design/ ; Material Design 3 Empty states https://m3.material.io/foundations/content-design/overview

**Aceite.** grep -rn 'Nenhum[a]\\? .*\\(encontrad\\|cadastrad\\)' src retorna 0 fora de ui/empty-state; cada vazio tem acao ou mensagem de proximo passo; Storybook das 3 variantes.

### 84. Padronizar estado de carregamento de botoes e de pagina (Button.loading + Skeleton)

- **Impacto:** medio · **Esforço:** M · **Checagem:** não checada
- **Onde:** `src/components/ui/button.tsx:97` · loading

**Como está hoje**

```
Button ja suporta `loading` (button.tsx:97-103 mostra Loader2 + loadingText) mas so 28 usos de `loading={`; 75 usos manuais de `<Loader2 className="... animate-spin">` fora de ui/ (85 arquivos com animate-spin); `loadingText` tem 0 usos externos. Textos: 'Salvando...' x15 vs 'Salvando…' x4, 'Enviando...' x9, 'Criando...' x9; 'Carregando...' x16 vs 'Carregando…' x6. Shop.tsx:262 usa 'SINCRONIZANDO...'. Paginas: 53 usam Skeleton, so 6 arquivos usam LoadingState/PageLoader/Spinner; Suspense usa `<PageLoader />` (App.tsx:324).
```

**Proposta.** Regra: botao com mutation pendente usa `<Button loading loadingText="Salvando...">` (nunca Loader2 manual; texto padrao derivado do verbo), mantem a largura para nao pular. Carregamento de pagina/lista: Skeleton com a forma do conteudo (cards/linhas); spinner so para acao < 1s ou area pequena. Uma grafia de reticencias ('...' ASCII). Caso de borda: `loading` com `asChild` hoje e ignorado (button.tsx:61) - documentar/bloquear.

**Exemplo prático.**

Gestor clica 'Salvar' em Metas: em um dialog o botao vira spinner+'Salvando...' (largura muda), em outro nada indica que enviou e ele clica de novo (duplo envio).

**Benefícios.** Evita duplo clique/duplo envio; sensacao de velocidade percebida; menos codigo repetido.

**Referência.** web.dev Loading UX / skeleton https://web.dev/articles/cls ; NN/g Response times https://www.nngroup.com/articles/response-times-3-important-limits/

**Aceite.** grep de `animate-spin` em botoes de formulario cai a 0 (so Button/Spinner); codemod aplica loadingText; sem pulo de layout ao entrar em loading.

### 85. Vocabulario unico de moeda e termos de gamificacao em PT-BR

- **Impacto:** medio · **Esforço:** M · **Checagem:** não checada
- **Onde:** `src/pages/Shop.tsx:97` · copy / terminologia

**Como está hoje**

```
Moeda do produto aparece como 'moedas' (125x minusculo + 42x 'Moedas' em JSX), 'Pontos' (34x), 'Tokens' (5x) e 'coins' no codigo. Shop.tsx:64 subtitle 'Troque suas moedas...' mas :92 'Seu Tesouro Acumulado' e :97 `Tokens` na mesma tela. Anglicismos sem padrao: 'Quest(s)' 83x, 'Role' 30x (admin: 'Remover Role em Lote', 'Erro ao atribuir role'), 'Streak' 31x, 'Check-in' 15x, 'Kudos' ('Enviar Kudos' x4, 'Dar Kudos', 'Enviar Reconhecimento' x2, 'Reconhecimentos'). Marca: SEO 'Ligas & Divisoes | Gamify' (Leagues.tsx:31) e 'Mentoria | Gamify' (Mentoria.tsx:380) vs 20 titulos '| Task Gifts'; tagline em ingles 'Gamify your work' (SidebarLogo.tsx:13, MobileDrawer.tsx:123, AuthBranding.tsx:19). Nao ha 'tu' no codigo (grep por Teu/Tua/Tu retornou vazio; 'Voce' domina), entao voz esta ok.
```

**Proposta.** Glossario em docs/agentes/regras-dominio.md e arquivo src/lib/copy.ts (`TERMS = { currency: 'moedas', xp: 'XP', quest: 'missao', role: 'perfil de acesso', streak: 'sequencia' }`). Decisao de negocio do dono necessaria: nome da moeda (moedas) e se 'Quest' fica (ha rota /manager 'Quests' e 'Missoes' em docs). Trocar 'Tokens', 'Tesouro Acumulado' por 'moedas'; marca unica 'Task Gifts' em title/tagline; 'Role' -> 'perfil de acesso' em admin. Caso de borda: strings vindas do banco (nomes de badges) nao mudam.

**Exemplo prático.**

Colaborador ve 'Troque suas moedas' no topo da Loja e 'Tokens' no saldo: acha que sao duas moedas.

**Benefícios.** Colaborador entende o saldo e o que gasta; suporte usa uma palavra; marca consistente em abas/compartilhamentos.

**Referência.** NN/g Consistency and Standards https://www.nngroup.com/articles/ten-usability-heuristics/ ; Material Design 3 Content design https://m3.material.io/foundations/content-design/style-guide/overview

**Aceite.** grep -rn 'Tokens\\|Tesouro Acumulado\\|| Gamify\\|Gamify your work' src retorna 0; glossario publicado e usado pelos componentes de Loja e Header.

### 86. Guia de copy de botoes e mensagens (caixa, verbo e pontuacao)

- **Impacto:** medio · **Esforço:** M · **Checagem:** não checada
- **Onde:** `src/pages/Shop.tsx:255` · copy PT-BR

**Como está hoje**

```
Botoes misturam sentence case e Title Case: 'Salvar alteracoes', 'Salvar filtro' vs 'Enviar Reconhecimento', 'Criar Quest', 'Criar Nova Trilha', 'Confirmar Resgate', 'Remover Role em Lote', 'Remover de Departamentos em Lote'. 'Cancelar' x46 e a regra, mas Shop.tsx:255 usa 'Abortar' e :262 'CONFIRMAR AQUISICAO'/'SINCRONIZANDO...' (uppercase + `text-[10px] tracking-[0.3em]`, :253-262). Toasts de sucesso: 'Link copiado!' / 'Permissoes atualizadas com sucesso!' / 'Departamento atualizado' / 'Chave de API criada.' (!, ., nenhum). Erros: 'Erro ao salvar departamento' vs 'Nao foi possivel reordenar' vs 'Nome e obrigatorio' vs 'De um nome ao atributo' (imperativo). Retry: 'Tentar novamente' x17 (botao, infinitivo) vs 'Tente novamente' x31 (frase, imperativo) e 'Reload' x5. Confirmacao: 'Tem certeza?' (QuestsList.tsx:54).
```

**Proposta.** Regras escritas e aplicadas por lint simples (script em scripts/ci): (1) botao = verbo no infinitivo + objeto, sentence case ('Enviar reconhecimento'); (2) sem CAIXA ALTA no texto (usar CSS `uppercase` so em rotulos curtos de tabela); (3) toast de sucesso: frase curta sem '!' e sem ponto, no passado ('Departamento atualizado'); (4) erro: 'Nao foi possivel {acao}. {Como resolver}' com botao 'Tentar novamente'; (5) validacao: '{Campo} e obrigatorio' (nunca imperativo); (6) cancelar = 'Cancelar', confirmar = o verbo da acao. O dialog de compra da Loja volta ao padrao: 'Cancelar' / 'Confirmar resgate' / 'Resgatando...'. Caso de borda: texto em dialogo de pagamento/compra deve dizer o custo ('Resgatar por 500 moedas').

**Exemplo prático.**

Colaborador no fluxo de resgate ve 'Abortar' (parece destrutivo) e 'CONFIRMAR AQUISICAO' em 10px com letras espacadas; no resto do app a mesma decisao e 'Cancelar' / 'Confirmar'.

**Benefícios.** Fluxo de compra mais legivel e confiavel; tom consistente; menos duvida em erro.

**Referência.** Material Design 3 UI writing https://m3.material.io/foundations/content-design/style-guide/ui-writing ; NN/g UX writing https://www.nngroup.com/articles/ui-copy/

**Aceite.** grep de 'Abortar' e 'SINCRONIZANDO' retorna 0; lint de copy passa; 20 mensagens amostradas seguem as 6 regras.

### 87. Eliminar texto minusculo em px que ignora a preferencia de fonte do usuario

- **Impacto:** medio · **Esforço:** M · **Checagem:** não checada
- **Onde:** `src/styles/accessibility.css:32` · tipografia

**Como está hoje**

```
text-[8px] x25, text-[9px] x56, text-[10px] x306, text-[11px] x81 em src (468 ocorrencias); 338 `uppercase`, 385 `font-black`, 6 valores de `tracking-[0.1..0.4em]`. Exemplos: shop/RewardCard.tsx:65,83 `text-[8px] font-black uppercase tracking-[0.2em]`, :165 `text-[8px] ... text-red-500`, PageShell.tsx:101,124 `text-[10px]`, Shop.tsx:92 `text-[10px] md:text-xs ... tracking-[0.4em] text-amber-500/80`. styles/accessibility.css:32-38 `.font-large {font-size:112.5%}` e `.font-larger {125%}` escalam so o root (rem): valores em px nao acompanham.
```

**Proposta.** Criar escala tipografica em tokens (`text-caption` 12px/0.75rem minimo, `text-label` 12px uppercase tracking 0.05em) no tailwind.config e substituir text-[8..11px] por ela (rem). Limitar uppercase+tracking largo a 1 estilo de rotulo; font-black so em numeros de destaque. Badge de raridade/estado precisa >= 12px e contraste 4.5:1 (ex.: text-red-500 sobre red-500/10 em 8px nao passa). Caso de borda: layouts de card compactos (RewardCard) precisam de truncate/2 linhas.

**Exemplo prático.**

Colaborador com 'Fonte grande' ligada nas configuracoes de acessibilidade ve os selos 'LEGENDARIO' (8px) do mesmo tamanho de antes e ilegiveis no celular.

**Benefícios.** Leitura no celular, acessibilidade 'fonte grande' funcionando de fato, visual mais calmo.

**Referência.** WCAG 2.2 SC 1.4.4 Resize Text e 1.4.3 Contrast https://www.w3.org/WAI/WCAG22/Understanding/resize-text.html ; Material Design 3 Typography https://m3.material.io/styles/typography/type-scale-tokens

**Aceite.** grep 'text-\\[(8|9|10|11)px\\]' retorna 0; com .font-large os rotulos crescem; Lighthouse sem 'text too small'.

### 88. Remover selos de notificacao fixos e ligar a dados reais

- **Impacto:** medio · **Esforço:** M · **Checagem:** não checada
- **Onde:** `src/components/AppSidebar.tsx:125` · badges de menu

**Como está hoje**

```
Contadores estaticos no menu: MobileDrawer.tsx:45 `{ icon: Target, label: "Quests", badge: 3, path: "/manager" }`, MobileDrawer.tsx:48 `{ ..., label: "Loja", path: "/loja", badge: 2 }`, AppSidebar.tsx:125 `items: [{ icon: ShoppingBag, label: "Loja", path: "/loja", badge: 2 }]`. Sao constantes literais, nao vem de hook/consulta (nao ha chamada de dado nessas linhas). Contra regra do AGENTS.md 'sem mock, hardcode'.
```

**Proposta.** Remover os numeros fixos; criar hook useNavBadges() (TanStack Query) que devolve contagens reais (quests pendentes do usuario, ofertas novas na loja) e passar por props ao item. Estado zero = sem selo; acima de 99 = '99+'; selo com aria-label ('3 quests pendentes'). Para gestor, so mostrar em /manager. Caso de borda: offline - manter ultimo valor em cache sem animar.

**Exemplo prático.**

Colaborador sem nenhuma quest ve '3' em Quests e '2' em Loja para sempre e para de confiar em qualquer selo.

**Benefícios.** Selo volta a significar 'tem coisa nova' e puxa para a acao; confianca na navegacao.

**Referência.** Material Design 3 Badges https://m3.material.io/components/badges/guidelines ; Apple HIG Badges https://developer.apple.com/design/human-interface-guidelines/badges

**Aceite.** grep 'badge: [0-9]' em components retorna 0; selo some com contagem 0 e atualiza apos concluir quest; teste com mock de hook.

### 89. Pagina 404 e estados de erro/offline com a mesma estrutura e saida padrao

- **Impacto:** medio · **Esforço:** M · **Checagem:** não checada
- **Onde:** `src/pages/NotFound.tsx:63` · erro, offline e 404

**Como está hoje**

```
NotFound.tsx tem Link 'Home' (:63-68) e botao 'Voltar' (:69-76) proprios, mas o 404 nao usa PageShell nem EmptyState; OfflineIndicator.tsx:23 usa `toast.warning("Voce esta offline. Alguns recursos podem estar limitados.", {id:'offline-toast'})` (somente toast, sem faixa persistente nessa componente; existe tambem mobile/NetworkStatusBar.tsx, nao li se os dois coexistem); retry de erro: 'Tentar novamente' x17, 'Tente novamente' x31 (frase), 'Reload' x5 (ErrorBoundary.tsx:38 handleReload). Cada tela monta o proprio bloco de erro.
```

**Proposta.** Criar `ErrorState` (irmao do EmptyState: icone, titulo, descricao com causa em linguagem simples, 'Tentar novamente', 'Ir para o inicio') e usa-lo em NotFound, ErrorBoundary e nos erros de query (`isError`). Offline: um unico indicador persistente (faixa) em vez de toast + NetworkStatusBar duplicados, com leitura 'Sem conexao - suas alteracoes serao enviadas ao reconectar' so se houver fila (nao prometer o que nao existe). 404 mostra a URL tentada e sugere a busca (Ctrl+K). Caso de borda: erro 403 de rota por papel mostra 'Voce nao tem acesso' e nao 404.

**Exemplo prático.**

Gestor perde Wi-Fi no meio de aprovar resgates: ve toast que some em segundos e depois so botoes que falham; depois: faixa fixa + botoes de acao desativados com motivo.

**Benefícios.** Usuario sabe se o problema e dele, do app ou da rede e como sair; menos chamados de suporte.

**Referência.** NN/g Error-message guidelines https://www.nngroup.com/articles/error-message-guidelines/ ; Material Design 3 Error states https://m3.material.io/foundations/content-design/overview

**Aceite.** Um unico componente ErrorState usado em NotFound, ErrorBoundary e >= 5 telas; offline mostra faixa persistente (teste com DevTools offline); 404 oferece busca e inicio.

### 90. Enxugar variantes de Button e eliminar botoes primarios reimplementados via className

- **Impacto:** medio · **Esforço:** L · **Checagem:** não checada
- **Onde:** `src/components/ui/button.tsx:14` · botao primario vs secundario

**Como está hoje**

```
button.tsx:14-28 define 13 variantes (default, destructive, outline, secondary, success, warning, ghost, link, hero, glass, glow, premium, subtle). Uso explicito: outline x540, ghost x233, secondary x140, destructive x56, glow x45, subtle x20, default x16, link x5, hero x4, glass x4, premium x2, success x1. Primarios refeitos na mao: pages/Shop.tsx:260 `bg-white text-black hover:bg-zinc-200 ... h-14 rounded-2xl font-black uppercase text-[10px] tracking-[0.3em]`, pages/Goals.tsx:139 (mesmo conjunto), shop/RewardCard.tsx:177 `bg-white text-black hover:bg-zinc-200`. Alturas de controle: Button default h-11 (button.tsx:30), size sm `h-10 min-h-[44px]` (:31), mas Input `h-10` (ui/input.tsx:11) e Select `h-10` (ui/select.tsx:20) - lado a lado desalinham.
```

**Proposta.** Reduzir a 5 variantes semanticas: default (primaria, 1 por tela/dialog), secondary (alternativa), outline (terciaria), ghost (icone/linha), destructive; glow/hero/premium/glass/subtle/success/warning viram `tone` opcional so para marketing/gamificacao (Loja, conquistas). Regra: no maximo 1 botao primario por contexto; acao de cancelar nunca primaria. Alinhar altura de Input/Select/Button a 44px mobile e 40px desktop com um token --control-h. Substituir os 3 `bg-white text-black` por `variant="default"`. Caso de borda: tema escuro, onde primary precisa manter contraste >= 4.5:1.

**Exemplo prático.**

Em Shop.tsx o CTA de compra e branco com texto preto ate no tema claro (verificar em runtime), enquanto 'Salvar' do admin e azul: dois 'primarios' diferentes. Barra de filtros com Input h-10 ao lado de Button h-11 mostra degrau de 4px.

**Benefícios.** Hierarquia clara do que e a acao principal; menos CSS ad hoc; toolbars alinhadas.

**Referência.** Material Design 3 Buttons https://m3.material.io/components/buttons/guidelines ; NN/g Visual hierarchy of buttons https://www.nngroup.com/articles/ui-copy/

**Aceite.** Storybook mostra 5 variantes + tones documentados; grep de `bg-white text-black` em botoes retorna 0; Input/Select/Button com mesma altura em 390px e 1280px.

### 91. Trocar cores cruas do Tailwind por tokens semanticos (success/warning/destructive) e revisar dark mode

- **Impacto:** medio · **Esforço:** L · **Checagem:** não checada
- **Onde:** `src/index.css:85` · cores e dark mode

**Como está hoje**

```
index.css ja define tokens: :85 `--success: 150 70% 32%`, :87 `--warning`, :93 `--destructive` (e variante dark em :120). Mesmo assim 223 arquivos usam classes cruas (bg|text|border)-(red|green|amber|blue|...)-NNN (2187 ocorrencias) e 124 `bg-white`, 199 `text-white`, 62 `bg-black`: pages/Shop.tsx:105 `text-green-500`, RateLimitDashboard.tsx:160 `text-red-500` e :194 `text-green-500`, SecurityRunbook.tsx:449-450 `text-green-600/text-yellow-600/text-red-600`, Shop.tsx:65 `text-amber-500`; Shop.tsx:124 `<TabsList className="h-16 p-2 bg-zinc-900/80 ...">` (9 usos de bg-zinc-9xx/slate-9xx em pages/components) fixo escuro. Dark mode: nao rodei o app, NAO VERIFICADO visualmente; a incoerencia e inferida do codigo.
```

**Proposta.** Regra de lint (eslint-plugin-tailwindcss no-custom-classname + regex) proibindo `(red|green|amber|yellow|zinc|slate)-NNN` e `bg-white/text-white` fora de overlays; codemod: green->success, red->destructive, amber/yellow->warning, zinc-9xx->bg-card. Tokens com par `-foreground` e contraste testado nos dois temas (success claro 32% L ok; no dark 50% L). Caso de borda: raridade de item (legendary/epic) usa paleta propria -> tokens `--rarity-*`; graficos usam `--chart-n`.

**Exemplo prático.**

Admin muda para tema claro e a aba da Loja continua preta (bg-zinc-900) enquanto o resto e claro; verde de 'sucesso' difere entre Loja (green-500) e dashboard de seguranca (green-600).

**Benefícios.** Dark/light coerentes, marca ajustavel num lugar so, menos regressao de contraste.

**Referência.** Material Design 3 Color roles https://m3.material.io/styles/color/roles ; WCAG 2.2 SC 1.4.11 Non-text Contrast https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html

**Aceite.** Lint falha em cor crua nova; contagem de 2187 cai >70% nas pastas migradas; captura Storybook claro/escuro das telas Loja e Admin sem blocos fixos escuros.

---

## Bloco 6 — Hierarquia visual e contraste

### 92. Fazer bordas de campos e switch atingirem 3:1 (tokens --input e --border)

- **Impacto:** medio · **Esforço:** S · **Checagem:** checado
- **Onde:** `src/index.css:96` · contraste de componente (1.4.11)

**Como está hoje**

```
src/index.css:95-96 `--border: 225 20% 85%; --input: 225 20% 90%;` (claro) e 130-131 `--border: 228 22% 18%; --input: 228 22% 16%;` (escuro). Calculado: --input sobre --background = 1,21:1 (claro) e 1,26:1 (escuro); --border = 1,38:1 e 1,33:1. src/components/ui/input.tsx:11 `border border-input bg-background` e switch.tsx:12 `data-[state=unchecked]:bg-input` dependem desse token como unica pista visual do controle.
```

**Proposta.** Separar o token decorativo (--border, divisores, pode ficar suave) do token de controle (--input, precisa 3:1). Claro: `--input: 225 18% 48%` (4,66:1 sobre o fundo). Escuro: `--input: 228 22% 45%` (3,36:1). Manter --border atual para cards/divisores. Switch desligado precisa de borda 3:1 alem do fundo. Caso de borda: Select, Textarea, Checkbox (usa border-primary, ja ok) e DatePicker devem usar o mesmo token; revisar cores de placeholder (`placeholder:text-muted-foreground` ja da 6,3:1 no claro, mantido).

AJUSTE DA REVISAO: Aceito o diagnóstico; corrijo três coisas.

1) O `exemplo_pratico` está factualmente errado e precisa sair. **A tela de login não usa esse token.** `src/components/auth/AuthFormContent.tsx:213-218` usa `<input>` nativo com `className={`w-full pl-12 pr-4 py-3 rounded-xl bg-muted/50 border outline-none transition-all ...`}` e, na linha 218, `"border-border focus:border-primary ..."` — ou seja, `--border`, não `--input`; o campo de senha (`AuthFormContent.tsx:118`) é igual. `src/pages/Auth.tsx` não contém nenhum `<Input`. Mexer em `--input` não muda um pixel do login. Também não existe "Switch de notificações em Perfil": o único Switch em `src/components/profile/` é `MyDemographicValuesCard.tsx`. E em loja o `Input` aparece só em `src/components/shop/PurchaseHistory.tsx:5` (campo de busca), não no formulário de resgate. Exemplos reais e verificáveis: filtros/formulários de `src/components/admin/*` (ex. `UsersManager.tsx`, `PositionsManager.tsx`, `IpWhitelistManager.tsx`), `src/components/ui/select.tsx:20` e os 50 Switches de admin/gestor.

2) **O valor do tema escuro está baixo demais.** `228 22% 45%` dá 3,36:1 sobre `--background` e 3,13:1 sobre `--card`, mas só **3,00:1 sobre `--popover`** (`index.css:114` `228 28% 12%`) e **2,82:1 sobre `--muted`** (`index.css:124` `228 22% 14%`) — reprova dentro de dialog/popover e sobre blocos `bg-muted`, que é onde metade dos formulários de admin vive. Use `--input: 228 22% 48%`: 3,72 / 3,47 / 3,31 / 3,12 — passa nas quatro superfícies. O claro `225 18% 48%` está folgado (4,66 / 4,95 / 4,00 sobre background/card/muted); se a borda ficar visualmente pesada nos 99 consumidores, `225 18% 58%` ainda dá ~3,3:1 sobre `--card`.

3) **Corrija o `aceite` e tire o item do Switch.** O aceite ("contra `--background` e contra `--card`") é estreito e foi o que deixou passar o erro do escuro: o script tem de medir `--input` contra `--background`, `--card`, `--popover` **e** `--muted`, nos dois temas. E a exigência "Switch desligado precisa de borda 3:1 além do fundo" é desnecessária: com o token novo o trilho desligado fica 4,66:1 (claro) e 3,72:1 (escuro) sobre o fundo, e o Thumb (`switch.tsx:20` `bg-background`) ganha 4,66:1 / 3,72:1 contra o trilho (hoje 1,21 e 1,26 — o Thumb é que está invisível). Nada a fazer em `switch.tsx`; não toque no `border-2 border-transparent`.

Risco único a tratar no mesmo PR: `src/index.css:310-311` `.input-enhanced { @apply bg-input border border-border ... }` usa o token como **fundo de campo com texto dentro** — com `--input` em 48% claro, `--foreground` (`index.css:76`, `225 35% 10%`) sobre ele cai a 3,68:1 e reprova 1.4.3 (texto AA, 4,5:1). Na prática é CSS morto (grep de `input-enhanced` só acha a própria definição em `index.css:310` e `:317`, zero consumidores em `src/`): apague a regra ou troque para `bg-background`, não deixe a bomba armada.

Não quebra nada mais: `--border` fica intacto, então `src/index.css:145-147` `* { @apply border-border; }` mantém cards e divisores iguais; `--ring` (`index.css:97` e `:132`) não é tocado, logo os `focus-visible:ring-ring` continuam idênticos; é mudança só de custom property, sem efeito em rota, atalho (`useKeyboardShortcuts`) ou semântica/ARIA do Radix.

**Exemplo prático.**

Login/Auth e formulario de resgate: hoje o campo de e-mail e quase invisivel sobre o fundo; depois exibe contorno claro. Switch de notificacoes em Perfil deixa de parecer 'um traco no fundo'.
:root{ --input:225 18% 48%; } .dark{ --input:228 22% 45%; }

**Benefícios.** Usuario com baixa visao ou sob sol acha onde digitar; menos erro de preenchimento em login, resgate, ponto; conformidade AA.

**Referência.** WCAG 2.2 SC 1.4.11 Non-text Contrast: https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html

**Aceite.** Razao de --input contra --background e contra --card >=3:1 nos dois temas (script); Input e Switch desligado com contorno visivel em captura; divisores de card inalterados.

<details><summary>Checagem do estado atual</summary>

Conferi token por token. `src/index.css:95-96` → `--border: 225 20% 85%;` / `--input: 225 20% 90%;`; `src/index.css:130-131` → `--border: 228 22% 18%;` / `--input: 228 22% 16%;`. Nenhum outro override: grep de `--input` em `src/index.css` devolve só as linhas 96 e 131, e não há `prefers-contrast`. Os consumidores citados existem literalmente: `src/components/ui/input.tsx:11` `"flex h-10 w-full rounded-md border border-input bg-background px-3 py-2..."` e `src/components/ui/switch.tsx:12` `"...border-2 border-transparent transition-colors data-[state=checked]:bg-primary data-[state=unchecked]:bg-input..."`. Recalculei as razões WCAG (sRGB/relative luminance) e deram idênticas às da proposta: claro input/background 1,21:1 e border/background 1,38:1; escuro 1,26:1 e 1,33:1 — falha real de 1.4.11. Alcance: 99 arquivos importam `@/components/ui/input` e 50 importam `@/components/ui/switch`; o token também é a única pista de borda em `src/components/ui/textarea.tsx:11`, `select.tsx:20`, `toggle.tsx:13` (variante outline), `input-otp.tsx:35` e `src/components/mobile/MobileInput.tsx:37`. NÃO está resolvido em outro lugar: o único mecanismo que corrige isso é `src/styles/accessibility.css:22-25` `.high-contrast [class*="border"] { border-color: currentColor !important; }`, que é opt-in via `src/components/accessibility/AccessibilityProvider.tsx:100-101` (`if (settings.highContrast) root.classList.add("high-contrast")`), default `highContrast: false` em `AccessibilityProvider.tsx:25` — logo não cobre o usuário comum. Radix não resolve: `switch.tsx:2` usa `@radix-ui/react-switch`, que não aplica cor alguma. Checkbox de fato já está ok (`src/components/ui/checkbox.tsx:14` usa `border border-primary`), como a proposta diz.

</details>

### 93. Trocar microcopy tecnico em ingles/SNAKE_CASE por PT-BR claro nos cards de jogo

- **Impacto:** medio · **Esforço:** S · **Checagem:** checado
- **Onde:** `src/components/DailyQuests.tsx:101` · legibilidade e rotulos

**Como está hoje**

```
DailyQuests.tsx:101 `DAILY_OBJECTIVES_ACTIVE`, :106 `{hoursLeft}H_REMAINING`, :112 `Sync Status:`, :113 `COMPLETED`, :146 `NO_OBJECTIVES_IN_SECTOR`, :100 `Combat Quests`, :132 `Rewards Available`, :138 `PROCEED_TO_COORDINATES >>`. RewardCard.tsx:150 `Module_{categoryConfig.label}`, :181 `Out of Stock` / `Locked` / `Processing...` / `Acquire Module`. DepartmentMissions.tsx:189 `MISSION_CONTROL_V4`. Shop.tsx:136 `Filtragem_Ativa`. PageShell.tsx:~108 `Protocolo de Treinamento Elite` em text-[10px] em toda pagina com header. Mais 8 arquivos com padrao `[A-Z]{3,}_[A-Z]{3,}` (Runbook, LuckyWheelPage, AuditLogs, ScratchCardPage, DepartmentWarPage...). Produto e PT-BR para colaboradores.
```

**Proposta.** Centralizar textos em `src/lib/copy.ts` (ou i18n existente) e trocar: 'Missoes do dia', 'Faltam 5h', '2/4 concluidas', 'Nenhuma missao hoje', 'Resgatar'/'Sem estoque'/'Saldo insuficiente'/'Processando...'. Para botao desabilitado explicar o motivo em texto (ver proposta de estados desabilitados). Remover o chip decorativo do PageShell. Caso de borda: termos de marca (XP) ficam. Admin pode manter jargao so em runbooks/telas tecnicas.

AJUSTE DA REVISAO: Três correções técnicas:

1. **Corte o `src/lib/copy.ts`.** Não existe i18n no repo e não há reuso: são ~20 strings cada uma usada uma única vez. Criar camada de indirection para isso é churn contra a regra "diff mínimo, zero churn" do AGENTS.md e deixa o texto longe do JSX. Troque literal por literal nos 12 arquivos. Se um dia entrar i18n, a extração é mecânica.

2. **Não coloque o preço dentro do botão.** O `exemplo_pratico` (`Resgatar por 1.200 moedas`) duplica a linha de preço que já está logo acima, em `RewardCard.tsx:153-157` (`<span>Preço</span>` + `{reward.price_coins.toLocaleString()}` em `text-2xl`). Botão = `Resgatar`; o preço fica onde está.

3. **Estado desabilitado: cuidado com o `disabled`.** `RewardCard.tsx:171` tem `disabled={!canAfford || !inStock || isPurchasing}`; botão desabilitado não recebe foco e o leitor de tela não anuncia o motivo. Então: (a) `Out of Stock` → `Sem estoque` e `Processing...` → `Processando...` no próprio botão; (b) `Locked` → `Saldo insuficiente`, e nesse caso remova o badge duplicado de `:166` (`text-[8px]`, `absolute -top-8`, visualmente desgarrado do botão) em vez de ter os dois dizendo a mesma coisa; (c) `Module_{categoryConfig.label}` → só `{categoryConfig.label}`, tirando o prefixo.

4. **Aceite está impossível como escrito.** `grep -rlE "[A-Z]{3,}_[A-Z]{3,}" src/components src/pages` casa 188 arquivos, a maioria constante de código (`ENTITY_TYPE`, `RARITY_LABEL`, `SEV_STYLE`, `FOCUSABLE_SELECTOR` em `src/components/accessibility/FocusTrap.tsx:15`). Zerar isso quebraria código. Aceite correto: `grep -rnoE ">[^<>{]*[A-Z]{3,}_[A-Z]{3,}[^<>}]*<" src/components src/pages` = 0 (hoje 16 ocorrências em 10 arquivos) e `grep -rn "Acquire Module|Out of Stock|Locked|Processing\.\.\." src/components/shop/RewardCard.tsx` = 0. Tire Runbook/LuckyWheelPage/AuditLogs/ScratchCardPage/DepartmentWarPage do escopo: lá não há microcopy em inglês, e a exceção "Runbook admin" do aceite é desnecessária.

5. **Escopo real (12 arquivos, não 8+):** `DailyQuests.tsx` (linhas 100,101,106,112,113,133,136,146,230), `shop/RewardCard.tsx` (134,166,184), `DepartmentMissions.tsx` (189,245,255), `pages/Shop.tsx` (136), `navigation/PageShell.tsx` (122-126, remover chip), `WeeklyChallengeCard.tsx` (132,277,300,308), `SeasonalEventBanner.tsx` (108), `LiveLeaderboard.tsx` (171), `ui/weekly-goals-tracker.tsx` (109), `ui/power-ups.tsx` (119), `ui/micro-quest-card.tsx` (222), `ui/lucky-drop.tsx` (171), `ui/daily-login-bonus.tsx` (73).

Observação de produto que a proposta não levanta: o jargão militar/sci-fi ("Combat Quests", "Protocolo de Treinamento Elite", "SECTOR") parece decisão estética do tema, não acidente — vale confirmar com o dono antes de apagar a identidade visual junto com o inglês. Traduzir `Out of Stock`/`Locked`/`Acquire Module` no botão de resgate não precisa dessa confirmação; é inglês cru no fluxo que gera custo.

**Exemplo prático.**

Loja -> botao 'Acquire Module' vira 'Resgatar por 1.200 moedas'; card sem estoque mostra 'Sem estoque' em vez de 'Out of Stock'.
<Button>{isPurchasing ? 'Processando...' : `Resgatar por ${price}`}</Button>

**Benefícios.** Colaborador entende o que o botao faz sem decifrar jargao; reduz duvida no resgate (fluxo que gera custo para a empresa); consistencia com restante do produto em PT-BR.

**Referência.** NN/g Match between system and real world (heuristica 2): https://www.nngroup.com/articles/ten-usability-heuristics/ · Material Design 3 Writing: https://m3.material.io/foundations/content-design/style-guide/ux-writing

**Aceite.** grep `[A-Z]{3,}_[A-Z]{3,}` e `Acquire Module|Out of Stock|Locked` = 0 em src/components e src/pages (exceto Runbook admin); revisao de texto PT-BR.

<details><summary>Checagem do estado atual</summary>

As linhas citadas conferem literalmente no HEAD (b214547, não 6bde6fc). Lidas agora:

- `src/components/DailyQuests.tsx:100` `>Combat Quests</h3>`; `:101` `>DAILY_OBJECTIVES_ACTIVE</p>`; `:106` `{hoursLeft}H_REMAINING`; `:112` `Sync Status: {Math.round(...)}%`; `:113` `{completedCount}/{dailyMissions.length} COMPLETED`; `:133` `{claimableCount} Rewards Available`; `:136` `PROCEED_TO_COORDINATES {" >>"}`; `:146` `NO_OBJECTIVES_IN_SECTOR`. Há ainda `:230` `ACTIVE_OPS_STREAK: 7D` que a proposta não listou.
- `src/components/shop/RewardCard.tsx:134` `Module_{categoryConfig.label}` e `:184` `{!inStock ? "Out of Stock" : !canAfford ? "Locked" : isPurchasing ? "Processing..." : "Acquire Module"}`.
- `src/components/DepartmentMissions.tsx:189` `MISSION_CONTROL_V4` (caminho é `src/components/`, não `src/components/manager/`); mesmo arquivo `:245` `NO_ACTIVE_MISSIONS_DETECTED`, `:255` `SYSTEM_OPERATIONAL`.
- `src/pages/Shop.tsx:136` `Filtragem_Ativa`.
- `src/components/navigation/PageShell.tsx:122-126`: `<div className="hidden lg:flex ..."><Sparkles .../><span ...>Protocolo de Treinamento Elite</span></div>` — é `hidden lg:flex`, logo só aparece ≥1024px, não "em toda página" no mobile; 60 páginas usam PageShell.

Alcançabilidade confirmada: `src/components/dashboard/DashboardLeftColumn.tsx:4,65` renderiza `DailyQuestsLazy`; `src/pages/Shop.tsx:20,173` renderiza `<RewardCard ...>`.

O que NÃO confere: "mais 8 arquivos com padrão `[A-Z]{3,}_[A-Z]{3,}` (Runbook, LuckyWheelPage, AuditLogs, ScratchCardPage, DepartmentWarPage)". Nesses arquivos o padrão são constantes de código, não texto na tela: `src/pages/AuditLogs.tsx:15` `ENTITY_TYPE`, `src/pages/Runbook.tsx:14` `SEV_STYLE` / `:20` `PHASE_LABEL`, `src/pages/LuckyWheelPage.tsx:19` `RARITY_LABEL`, `src/pages/ScratchCardPage.tsx:16` `RARITY_LABEL`, `src/pages/DepartmentWarPage.tsx:42` `STATUS_LABEL`. Inventário real de texto visível: 16 ocorrências em 10 arquivos (`src/components/ui/weekly-goals-tracker.tsx:109` `MISSION_CYCLE_04`, `ui/power-ups.tsx:119` `SYS_READY_FOR_DEPLOYMENT`, `ui/micro-quest-card.tsx:222` `MISSION_ACCOMPLISHED`, `ui/lucky-drop.tsx:171` `DECRYPTING_CONTAINER...`, `ui/daily-login-bonus.tsx:73` `REWARDS_SEQUENCE_ALPHA`, `SeasonalEventBanner.tsx:108` `PROTOCOL_ACTIVE:`, `LiveLeaderboard.tsx:171` `ALPHA_SECTOR_01`, `WeeklyChallengeCard.tsx:132,277,300,308`, além de DailyQuests e DepartmentMissions). O grep cru do aceite dá 188 arquivos em src/components+src/pages — quase tudo constante de código.

(b) Não está resolvido em outro lugar: não há i18n (grep `i18next|react-intl|useTranslation` em src e package.json = 0 resultados) e `src/lib/` não tem copy.ts/locale/strings — só `src/lib/errorMessages.ts`, que mapeia erro de rede/auth para toast PT-BR (`:11-25`), não rótulo de UI. Parcialmente resolvido num ponto: `RewardCard.tsx:166` já mostra `Saldo Insuficiente` em PT-BR quando `!canAfford && inStock`, mas o botão ao lado diz `Locked` em inglês — a contradição é o bug real ali.

(c) Impacto inflado: sim, "alto" é demais. Rótulo em inglês de verdade existe em 1 arquivo e 1 linha (`RewardCard.tsx:184`) — é o botão de resgate, fluxo de dinheiro, isso pesa. O resto (16 strings) é cromo decorativo em `text-[9px]`/`text-[10px]`, `opacity-70`, `italic`, sem papel funcional. Ninguém trava o resgate por causa de `DAILY_OBJECTIVES_ACTIVE`.

(d) Não quebraria nada: nenhum teste, story ou spec do Playwright afirma essas strings (grep por `Acquire Module|Out of Stock|Combat Quests|Protocolo de Treinamento|Filtragem_Ativa` em arquivos test/spec/stories = 0). O chip do PageShell é `div` decorativa sem `role`, `aria-*` ou link — remover não afeta rota, landmark nem atalho. Nenhum primitivo Radix está envolvido: `src/components/ui/button.tsx` é `<button>` shadcn.

</details>

### 94. Corrigir primary (laranja) para passar 4,5:1 com texto branco e como texto sobre fundo claro

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/index.css:81` · contraste de token primario (tema claro)

**Como está hoje**

```
src/index.css:81-82 `--primary: 24 95% 46%; --primary-foreground: 0 0% 100%;`. Calculado: branco sobre primary = 3,52:1; hover `hover:bg-primary/90` (button.tsx:19) = 3,13:1; `text-primary` sobre --background = 3,31:1. button.tsx:10 usa `text-sm font-bold` (14px bold NAO e texto grande WCAG, que exige 18,66px bold). `text-primary` aparece 735 vezes em .tsx. Tambem --success 150 70% 32% (index.css:85) da 4,34:1 com branco (reprova por pouco) e Badge default/CTA do Sonner (sonner.tsx:17 `bg-primary text-primary-foreground`) herdam a falha.
```

**Proposta.** Escurecer o laranja do tema claro para L=38%: `--primary: 24 95% 38%` da 4,92:1 com branco e 4,63:1 sobre o fundo creme (calculado). Ajustar `--ring` junto (index.css:97, o anel de foco usa o mesmo laranja). `--success` para 150 70% 30% (4,84:1). Manter o laranja vivo atual apenas em decoracao via novo token `--primary-vivid` (gradientes, glow, icones grandes). Caso de borda: hover/90 deve virar `hover:brightness-95` ou subir para L=34 para nao cair abaixo de 4,5. Decisao de marca: avisar o dono que o laranja fica mais queimado no claro.

**Exemplo prático.**

Tela Loja (claro) -> botao 'Resgatar' hoje laranja claro com texto branco fino; depois: laranja queimado com texto legivel ao sol no celular.
:root{ --primary:24 95% 38%; --primary-vivid:24 95% 52%; --success:150 70% 30%; --ring:24 95% 38%; }
/* gradientes e glow usam hsl(var(--primary-vivid)) */

**Benefícios.** Colaborador no celular sob luz forte le o CTA principal; reduz risco de nao conformidade WCAG 2.2 AA em todo o produto com 1 mudanca de token (alcance: botoes, links, badges, toasts).

**Referência.** WCAG 2.2 SC 1.4.3 Contrast (Minimum): https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html

**Aceite.** Script de razao de contraste retorna >=4,5 para primary-foreground/primary, primary/background e success-foreground/success no tema claro; revisao visual de Button default, link, Badge, toast action.

### 95. Rotulos da barra inferior mobile: 10px com 5 itens, trocar por 12px e rotulo sempre visivel

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/components/mobile/MobileBottomNav.tsx:223` · navegacao primaria no celular

**Como está hoje**

```
src/components/mobile/MobileBottomNav.tsx:150 `"text-[10px] font-medium leading-tight"`, :223 `text-[10px] mt-0.5`, :274 `text-[10px] font-medium mt-1`; inativo usa `text-muted-foreground` (:218,224) e icone `item.color || "text-foreground"` (:146). Barra e a navegacao principal do colaborador no celular.
```

**Proposta.** Subir rotulos para 12px (`text-caption`), manter 4-5 itens com rotulo sempre visivel, `aria-current="page"` no ativo, e indicador de ativo que nao dependa so de cor (pilula atras do icone + peso 600). Largura: 5 itens em 360px = 72px cada, 12px cabe com 'Missoes'/'Ranking'; abreviar so se passar de 9 caracteres. Caso de borda: rotulo longo traduzido -> `truncate` + tooltip nao; renomear.

**Exemplo prático.**

Celular 360px -> barra inferior [Home, Missoes, Loja, Ranking, Perfil] com rotulos legiveis ao dedo; ativo = pilula primary + texto em peso 600.
<span className="text-xs font-medium"> ... aria-current={active?'page':undefined}

**Benefícios.** Orientacao mais rapida do colaborador no celular, principal perfil de uso; menos toque errado.

**Referência.** Material Design 3 Navigation bar: https://m3.material.io/components/navigation-bar/specs · Apple HIG Tab bars: https://developer.apple.com/design/human-interface-guidelines/tab-bars

**Aceite.** Rotulos >=12px em 3 pontos do arquivo; teste visual 360px sem truncar; `aria-current` presente.

### 96. Foco visivel que sobrevive a forced-colors e a cards com overflow-hidden

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/index.css:176` · foco visivel 2.4.11/2.4.13

**Como está hoje**

```
src/index.css:176-183 `:focus-visible { @apply outline-none; box-shadow: 0 0 0 2px hsl(var(--background)), 0 0 0 4px hsl(var(--ring)), ... }`; button.tsx:10 `focus-visible:outline-none focus-visible:ring-2` (tambem box-shadow). Busca `grep forced-colors|prefers-contrast` em src retorna so AccessibilityProvider.tsx:50 (prefers-contrast para flag, sem CSS). Em Windows High Contrast (forced-colors) box-shadow e removido: com `outline-none` o foco some. accessibility.css:132-134 `body:not(.keyboard-navigation) *:focus { outline: none; }`. Muitos cards usam overflow-hidden (ex.: DailyQuests.tsx:49,91 `overflow-hidden`; NotificationCenter.tsx:80) cortando o anel externo de 4px.
```

**Proposta.** Trocar `outline-none` por `outline: 2px solid transparent; outline-offset: 2px` (transparente e preservado em forced-colors) mantendo o box-shadow, e adicionar `@media (forced-colors: active){ :focus-visible{ outline:2px solid Highlight; } }`. Para containers com overflow-hidden, usar `outline-offset:-2px` (anel interno) em `[data-clip] :focus-visible`. Remover regra :132-134 que apaga foco de `:focus` por mouse (ja coberto por :focus-visible). Caso de borda: anel laranja sobre botao laranja (default) precisa do offset branco ja existente.

**Exemplo prático.**

Colaborador com tema de alto contraste do Windows navega a Loja por Tab -> hoje nao ve onde esta; depois ve contorno de sistema. Item da lista de notificacoes dentro de card com overflow-hidden mostra anel interno.
:focus-visible{ outline:2px solid transparent; outline-offset:2px; box-shadow:...} @media(forced-colors:active){:focus-visible{outline-color:Highlight}}

**Benefícios.** Navegacao por teclado/leitor funciona para quem depende de contraste forcado; conformidade 2.4.7/2.4.13; menos abandono de usuario com baixa visao.

**Referência.** WCAG 2.2 SC 2.4.13 Focus Appearance: https://www.w3.org/WAI/WCAG22/Understanding/focus-appearance.html · MDN forced-colors: https://developer.mozilla.org/docs/Web/CSS/@media/forced-colors

**Aceite.** Em Chromium com emulacao `forced-colors: active` (DevTools) o foco aparece em botao, input e item de lista; anel visivel dentro de DailyQuests e NotificationCenter.

### 97. Acoes rapidas: 1 primaria preenchida, rotulo coerente com destino e contraste dos chips

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/components/StatsGrid.tsx:402` · acao primaria unica

**Como está hoje**

```
src/components/StatsGrid.tsx:402-406 `{ icon: Clock, label: "Evento", ... onClick: goToTrails }` (rotulo 'Evento' leva a /trails; icone Clock). Tres chips identicos `bg-primary/10 ... text-primary`, `bg-secondary/10 text-secondary`, `bg-accent/10 text-accent` (:425-427): nenhuma e primaria e todas competem. Calculado: text-primary sobre primary/10 = 3,13:1 (claro). :412 `boxShadow: "0 10px 20px -5px rgba(var(--primary), 0.2)"` usa var HSL (`24 95% 46%`) dentro de rgba(): valor invalido, sombra nao e aplicada. Container :410 `flex gap-2` sem wrap (pai em Index.tsx tem flex-wrap).
```

**Proposta.** Definir a acao mais frequente do perfil como botao preenchido (Button default) e as demais como outline/ghost. Rotulos fieis ao destino: 'Trilhas' em vez de 'Evento' (ou criar rota de eventos). Corrigir sombra com `hsl(var(--primary) / 0.2)`. Ordem e conjunto por papel (colaborador: Missoes, Dar kudos, Loja; gestor: Nova quest, Equipe). Caso de borda: viewport 360px -> `flex-wrap` e acoes <=3, com area >=44px.

**Exemplo prático.**

Colaborador -> [Dar kudos] (laranja cheio) + 'Missoes' e 'Loja' em contorno. Gestor -> [Nova quest] primario.
<Button size="lg">Nova quest</Button><Button variant="outline">Trilhas</Button>

**Benefícios.** Uma acao dominante aumenta uso do fluxo principal; rotulo fiel evita sensacao de 'clique errado'; contraste corrigido.

**Referência.** Material Design 3 Buttons (emphasis): https://m3.material.io/components/buttons/overview · NN/g Visual hierarchy: https://www.nngroup.com/articles/visual-hierarchy-ux-definition/

**Aceite.** Botao 'Evento' renomeado ou rota correta; 1 chip preenchido; box-shadow valido (inspecionar); contraste >=4,5.

### 98. Mobile: titulo da pagina aparece 3 vezes (MobileHeader + 'Visualizando X' + h1 grande)

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/components/navigation/PageShell.tsx:85` · hierarquia de titulo no celular

**Como está hoje**

```
src/components/navigation/PageShell.tsx:~76 `{isMobile && !hideHeader && <MobileHeader title={title} />}`, :~85-88 `<span className="text-[10px] uppercase tracking-[0.2em] text-primary/80 font-black ...">Visualizando {title}</span>` e :~93 `<h1 className="text-3xl md:text-5xl font-black ... leading-none">{title}</h1>`. Em 360px o mesmo nome ocupa 3 linhas e o header sticky (`pt-8 pb-8`, `sticky top-0 z-20`) consome a dobra. `text-primary/80` sobre fundo: contraste abaixo de 3:1 em 10px.
```

**Proposta.** No mobile: remover 'Visualizando {title}' e esconder o h1 visual (manter `sr-only` ou usar o MobileHeader como h1). Subtitulo so se necessario, 14px, 1 linha. Header de pagina nao sticky no mobile (o MobileHeader ja e). Caso de borda: paginas com `hideHeader` (Index) permanecem. Titulo longo -> truncate com title.

**Exemplo prático.**

Celular -> Loja: barra superior 'Loja' (MobileHeader) e direto o conteudo; antes havia 'VISUALIZANDO LOJA' + 'Loja' gigante.
{isMobile ? <h1 className="sr-only">{title}</h1> : <h1 className="text-3xl ...">{title}</h1>}

**Benefícios.** Ganha ~120px de area util na tela mais usada (celular do colaborador); menos ruido; mantem h1 para leitor de tela.

**Referência.** Apple HIG Navigation bars: https://developer.apple.com/design/human-interface-guidelines/navigation-bars · Material Design 3 Top app bar: https://m3.material.io/components/top-app-bar/overview

**Aceite.** Em 360x640 o nome da pagina aparece 1 vez visivelmente; h1 presente no DOM; altura do bloco de titulo reduzida (medir com devtools).

### 99. Progress: repassar value ao Radix (aria-valuenow), trilho neutro e rotulo por uso

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/components/ui/progress.tsx:8` · barra de progresso (acessibilidade e hierarquia)

**Como está hoje**

```
src/components/ui/progress.tsx:8-13 `({ className, value, ...props }, ref) => (<ProgressPrimitive.Root ... className="... bg-secondary" {...props}>`: `value` e desestruturado e NAO e passado ao Root (so ao transform no Indicator :17), logo o Radix fica `indeterminate` sem `aria-valuenow`. Trilho `bg-secondary` e o AZUL de marca (index.css:83 `--secondary: 215 90% 42%`) com preenchimento laranja `bg-primary` (:15): o trilho e mais forte que o progresso. 98 usos de `<Progress`, 91 sem `aria-label`. DailyQuests.tsx:114-120 usa barra caseira `div` sem role.
```

**Proposta.** Passar `value={value}` ao Root; trilho `bg-muted` (nao azul), `h-2.5` e preenchimento `bg-primary`; exigir `aria-label` (tipo TS obrigatorio) e opcao `showValue` com texto '3 de 5 (60%)' em 12px ao lado da barra para nao depender so do comprimento. Substituir a barra caseira de DailyQuests e as de MiniQuests por <Progress>. Caso de borda: valor >100 ou null -> clamp 0-100; reduced-motion sem transicao.

**Exemplo prático.**

Trilha de aprendizado -> 'Modulo 3 de 5 (60%)' com barra cinza clara e preenchimento laranja; leitor de tela fala '60 por cento'.
<ProgressPrimitive.Root value={value} aria-label={label} className="h-2.5 bg-muted">

**Benefícios.** Leitor de tela anuncia progresso em trilhas e missoes; hierarquia correta (preenchimento domina); menos confusao visual.

**Referência.** WAI-ARIA APG Progressbar (meter): https://www.w3.org/WAI/ARIA/apg/patterns/meter/ · WCAG 2.2 SC 4.1.2 Name, Role, Value

**Aceite.** Teste de componente: Progress com value=60 expoe aria-valuenow=60; 0 usos sem rotulo nos 10 arquivos mais usados; barra de DailyQuests usa o componente.

### 100. Notificacoes: estado lido/nao lido sem depender de cor e acoes visiveis no toque

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/components/NotificationCenter.tsx:137` · estado nao lido e acoes ocultas por hover

**Como está hoje**

```
src/components/NotificationCenter.tsx:82 nao lida = `bg-primary/5 before:... before:bg-primary` (barra e ponto :117-119 `w-2 h-2 ... bg-primary`) so por cor/posicao, sem texto para leitor de tela; titulo lido `/60` (:113) e mensagem `/40` (:124). :137 `<div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">` com botoes 'Marcar como lida' (:147 aria-label) e 'Excluir notificacao' (:160): invisiveis em tela de toque (sem hover) e sem `group-focus-within` para teclado. Botoes `h-6 w-6` (24px) abaixo de 44px recomendados.
```

**Proposta.** Adicionar `<span className="sr-only">Nao lida</span>` e um marcador visual com texto/icone alem da barra; acoes sempre visiveis no mobile (`opacity-100 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100`) ou menu '...' com alvo de 44px; swipe opcional. Nao lida: titulo em `font-semibold`, lida: `font-normal` sem opacidade. Caso de borda: 'marcar todas como lidas' no cabecalho.

**Exemplo prático.**

Celular -> abre sino: cada item mostra 'Marcar como lida' em icone de 44px; leitor anuncia 'Nao lida: Voce ganhou 50 moedas'.
<li aria-label={`${read?'':'Nao lida: '}${title}`}> ... className="opacity-100 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100"

**Benefícios.** Colaborador no celular consegue limpar/gerir notificacoes (hoje so no desktop); acessivel a leitor de tela.

**Referência.** WCAG 2.2 SC 1.4.1, 2.5.8 Target Size (Minimum): https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html · Apple HIG Touch targets (44pt): https://developer.apple.com/design/human-interface-guidelines/accessibility

**Aceite.** Em emulacao de toque (sem hover) botoes aparecem; Tab revela botoes; leitor anuncia 'Nao lida'; alvos >=44px (ou 24px com espacamento conforme 2.5.8).

### 101. Token de texto para aviso/amarelo: parar de usar warning e amber/yellow-300..500 como cor de texto no tema claro

- **Impacto:** medio · **Esforço:** M · **Checagem:** não checada
- **Onde:** `src/index.css:87` · contraste de cor de status

**Como está hoje**

```
src/index.css:87 `--warning: 42 95% 48%` (claro). Calculado: sobre card branco 2,03:1, sobre fundo 1,91:1. MobileDrawer.tsx:232 `text-xl font-bold text-warning` (saldo de moedas, texto grande exige 3:1: reprova). ExecutiveMetricCard.tsx:81 `text-warning` 'Em progresso' em texto pequeno. 156 ocorrencias de `text-yellow-[345]00|text-amber-[34]00` (ex.: CompetencyRadar.tsx:51 `text-yellow-400` = 1,53:1; amber-500 = 2,15:1).
```

**Proposta.** Criar `--warning-text` (claro: `38 92% 34%` = 4,39:1 sobre branco; escuro: manter o amarelo atual que passa com folga) e utilitario `text-warning-strong`. Usar o amarelo vivo apenas como fundo (com --warning-foreground, que ja contrasta) ou icone grande. Substituir ocorrencias de texto amarelo/ambar por esse token. Caso de borda: icones decorativos grandes (3:1) podem manter o vivo.

**Exemplo prático.**

Menu mobile -> saldo de moedas '1.250' em amarelo claro sobre fundo claro some; depois texto ambar escuro legivel, icone de moeda continua dourado.
tailwind: colors.warning.strong = 'hsl(var(--warning-text))'; <p className="text-xl font-bold text-warning-strong">

**Benefícios.** Saldo e alertas de progresso legiveis no tema claro; reduz dependencia de cor vivel so no escuro.

**Referência.** WCAG 2.2 SC 1.4.3 e 1.4.11: https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html

**Aceite.** grep por `text-yellow-[345]00|text-amber-[34]00|text-warning\b` sem uso como texto no claro; razao >=4,5 do --warning-text; revisao visual de MobileDrawer e ExecutiveMetricCard no claro.

### 102. Criar StatusBadge unico (icone + rotulo + tokens) e substituir badges verde/vermelho/ambar soltos

- **Impacto:** medio · **Esforço:** M · **Checagem:** não checada
- **Onde:** `src/components/ui/badge.tsx:11` · cor como unico portador de significado

**Como está hoje**

```
src/components/ui/badge.tsx:11-14 so tem `default, secondary, destructive, outline` (sem success/warning/info). Resultado: 186 ocorrencias de `bg-green-500/|bg-red-500/|bg-yellow-500/` ad hoc. Ex.: AutoChallengesWidget.tsx:24-26 `easy: "bg-green-500/20 text-green-500 border-green-500/30"`, PermissionModuleAccordion.tsx:11-13 `create: ...text-green-500`, `delete: ...text-red-500`, CompetencyRadar.tsx:339 e 368 `text-green-400`/`text-red-400`. Calculado no claro: green-500 2,28:1, amber-500 2,15:1, red-500 3,76:1 sobre branco. Em PermissionModuleAccordion create/read/delete diferem so por cor.
```

**Proposta.** Adicionar variantes `success|warning|danger|info|neutral` ao Badge usando tokens com texto >=4,5:1 em ambos os temas e sempre um icone distinto (check, alerta, X, info) mais rotulo textual; `aria-label` quando so icone. Migrar os arquivos: AutoChallengesWidget, PermissionModuleAccordion, CompetencyRadar, ExecutiveMetricCard, DepartmentMissions, PDIAlertsPanel, PermissionsTable, RewardCard (estoque), Postmortems, Goals. Caso de borda: daltonismo vermelho/verde - icone e rotulo resolvem; manter ordem consistente (OK a esquerda).

**Exemplo prático.**

Admin -> Permissoes por modulo: 'create/read/update/delete' viram chips com icone (+, olho, lapis, lixeira) e texto, nao so cor.
<Badge variant="danger" icon={Trash2}>Excluir</Badge>
const variants={success:'bg-success/15 text-success-text border-success/40', danger:'bg-destructive/15 text-destructive-text ...'}

**Benefícios.** Gestor/admin le estados sem depender de cor (8% dos homens tem daltonismo); consistencia visual; menos classes duplicadas.

**Referência.** WCAG 2.2 SC 1.4.1 Use of Color: https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html · Material Design 3 badges: https://m3.material.io/components/badges

**Aceite.** Badge ganha 5 variantes; 10 arquivos listados sem `bg-(green|red|yellow)-500/` de status; teste de snapshot de cada variante em claro e escuro; razao >=4,5.

### 103. Proibir opacidade sobre text-muted-foreground em texto informativo (60%, 40%) e criar token --text-subtle seguro

- **Impacto:** medio · **Esforço:** M · **Checagem:** não checada
- **Onde:** `src/components/NotificationCenter.tsx:113` · contraste de texto secundario

**Como está hoje**

```
75 ocorrencias de `text-muted-foreground/NN` em .tsx. NotificationCenter.tsx:113 titulo de notificacao lida `text-muted-foreground/60` e :124 mensagem `text-muted-foreground/40`; TrailStatsCards.tsx:40 rotulo `text-[10px] ... text-muted-foreground/60`; ExecutiveMetricCard.tsx:83 `text-muted-foreground/60`; BIChartComponents.tsx:45 subtitulo `/70`. PageShell.tsx:~78 breadcrumbs `opacity-70` e subtitulo `opacity-90` (PageShell.tsx:~96). Calculado (claro): muted-foreground puro 6,33:1 no fundo; a 70% = 3,24:1; a 60% sobre card 2,72:1; a 50% = 2,24:1 (40% e menor).
```

**Proposta.** Regra: texto nunca recebe `/NN` nem `opacity-*` (opacidade so em icone decorativo/divisor). Para 'lido/menos importante', usar `text-muted-foreground` sem opacidade + peso menor, e marcar nao lida com fundo e barra (ja existe `before:bg-primary` em :82). Remover `opacity-70/90` de PageShell breadcrumbs e subtitulo. Adicionar regra ESLint/grep de CI (scripts/ci) que barre `text-muted-foreground/(\d+)` em elementos de texto. Caso de borda: icones vazios (Shield h-16 em RolePermissionsManager.tsx:512) podem manter /50.

**Exemplo prático.**

Sino de notificacoes -> notificacoes ja lidas hoje com mensagem a 40% (quase invisivel); depois mensagem legivel em cinza padrao e so o titulo sem negrito.
cn('text-xs', notification.read ? 'text-muted-foreground' : 'text-foreground font-semibold')

**Benefícios.** Historico de notificacoes e subtitulos de pagina legiveis para todos; menos 'onde esta o texto?' em celular.

**Referência.** WCAG 2.2 SC 1.4.3: https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html · NN/g, Low contrast text: https://www.nngroup.com/articles/low-contrast/

**Aceite.** grep `text-muted-foreground/[0-9]` em texto = 0 nos arquivos listados (NotificationCenter, TrailStatsCards, ExecutiveMetricCard, BIChartComponents, daily-login-bonus, weekly-goals-tracker, gamified-toast); PageShell sem opacity em texto; razao >=4,5.

### 104. Padrao unico de estado desabilitado (nao apenas opacity-50) com motivo acessivel

- **Impacto:** medio · **Esforço:** M · **Checagem:** não checada
- **Onde:** `src/components/ui/button.tsx:10` · hover/disabled

**Como está hoje**

```
button.tsx:10 `disabled:pointer-events-none disabled:opacity-50`; input.tsx:11 `disabled:cursor-not-allowed disabled:opacity-50`; switch.tsx:12, checkbox.tsx:14, tabs.tsx:30, toast.tsx:55 repetem `disabled:opacity-50`. Calculado: botao primary a 50% = branco sobre laranja lavado 1,94:1; `pointer-events-none` impede tooltip/hover que explicaria o motivo e impede ate clique informativo.
```

**Proposta.** Trocar `disabled:pointer-events-none` por tratamento visual proprio: fundo `bg-muted`, texto `text-muted-foreground` (6,3:1), sem opacidade; aceitar prop `disabledReason` que renderiza tooltip/`aria-describedby` e usa `aria-disabled` (continua focavel). Aplicar mesmo padrao em input/switch/checkbox/tabs. Caso de borda: botao `loading` (Loader2, ja existe) nao deve parecer desabilitado; usar spinner e `aria-busy`.

**Exemplo prático.**

Check-in fora do horario -> botao 'Registrar ponto' cinza com tooltip 'Disponivel a partir das 08:00'; leitor de tela anuncia o motivo.
<Button disabledReason="Disponivel a partir das 08:00">Registrar ponto</Button>

**Benefícios.** Usuario entende por que nao pode agir (ponto, resgate, envio de kudos); menos suporte; foco por teclado preservado.

**Referência.** Material Design 3 Buttons (disabled states): https://m3.material.io/components/buttons/guidelines · NN/g Disabled buttons: https://www.nngroup.com/articles/disabled-buttons/

**Aceite.** Button desabilitado com `disabledReason` mostra tooltip e e focavel por Tab; contraste do estado desabilitado documentado; storybook de Button com estado.

### 105. Modo alto contraste real por tokens (remover filter: contrast e border-color forcado)

- **Impacto:** medio · **Esforço:** M · **Checagem:** não checada
- **Onde:** `src/styles/accessibility.css:17` · alto contraste

**Como está hoje**

```
src/styles/accessibility.css:17-19 `.high-contrast body { filter: contrast(var(--contrast-multiplier)); }` (1,5), :22-24 `.high-contrast .border, .high-contrast [class*="border"] { border-color: currentColor !important; }`, :26-28 `.high-contrast .text-muted-foreground { color: hsl(var(--foreground)) !important; }`. `filter` em body cria bloco de contencao para elementos `position: fixed` (barra inferior, modais, sidebar fixa) e pode quebrar seu posicionamento e custar desempenho: NAO VERIFICADO em runtime. O seletor [class*=border] tinge TODO divisor/borda de preto/branco total. AccessibilityProvider.tsx:100-101 aplica a classe tambem via `prefers-contrast: more`.
```

**Proposta.** Substituir por conjunto de tokens: `:root.high-contrast{ --foreground:0 0% 0%; --background:0 0% 100%; --muted-foreground:0 0% 20%; --border:0 0% 35%; --input:0 0% 30%; --ring:220 100% 35%; --primary:24 100% 30%; } .dark.high-contrast{ ... }` (valores a calcular para >=7:1). Remover filter e !important. Aplicar tambem em `@media (prefers-contrast: more)`. Caso de borda: graficos recharts com cor fixa (#6366f1) precisam de padrao tracejado nesse modo (ver proposta de graficos).

**Exemplo prático.**

Perfil -> Acessibilidade -> 'Alto contraste' ligado: hoje o app inteiro fica saturado com `filter`; depois textos e bordas ficam fortes mantendo layout.
.high-contrast{ --muted-foreground:0 0% 20%; --border:0 0% 35%; }  /* sem filter */

**Benefícios.** Opcao existente passa a funcionar sem quebrar layout; atende usuarios com baixa visao e normas de acessibilidade corporativa.

**Referência.** WCAG 2.2 SC 1.4.6 Contrast (Enhanced): https://www.w3.org/WAI/WCAG22/Understanding/contrast-enhanced.html · MDN prefers-contrast: https://developer.mozilla.org/docs/Web/CSS/@media/prefers-contrast

**Aceite.** Com a classe ativa, barra inferior e dialogos mantem posicao (teste manual 360px); razao >=7:1 para texto principal e muted-foreground; sem `filter` em body.

### 106. Desktop denso: cabecalho de pagina sticky encolhe ao rolar e perde o chip decorativo

- **Impacto:** medio · **Esforço:** M · **Checagem:** não checada
- **Onde:** `src/components/navigation/PageShell.tsx:78` · densidade de informacao (admin/gestor)

**Como está hoje**

```
PageShell.tsx:~78 `<header className="px-6 md:px-12 pt-8 pb-8 border-b ... mb-8 sticky top-0 z-20 ... shadow-xl">`: breadcrumbs `mb-3`, icone p-3, h1 `md:text-5xl`, subtitulo `text-lg mt-3`, mais `hidden lg:flex` chip 'Protocolo de Treinamento Elite' `text-[10px]` (:~108) em toda pagina. Soma estimada >200px FIXOS no topo em todas as paginas com PageShell (87 paginas). Em tabelas de admin (AdminPanel, AuditLogs) o conteudo util cai muito em 1366x768. Estimativa por leitura do CSS, NAO medida no navegador.
```

**Proposta.** Header com 2 estados: expandido no topo e compacto (h-14: titulo 20px + acoes, sem subtitulo/breadcrumb) ao rolar >64px via IntersectionObserver; fixo so no estado compacto. Remover chip decorativo `Protocolo de Treinamento Elite`. Prop `density="compact"` para telas de admin com h1 text-2xl e `py-4`. Caso de borda: usar `prefers-reduced-motion` na transicao; anchors (#id) com `scroll-margin-top` igual a altura compacta.

**Exemplo prático.**

Admin abre 'Logs de auditoria' em 1366x768 -> header compacto de 56px mostra titulo + filtros; tabela ganha ~150px (3-4 linhas a mais).
<PageShell density="compact" title="Logs">  // sticky h-14 quando scrolled

**Benefícios.** Admin e gestor veem mais linhas por tela; menos rolagem; remove ruido decorativo repetido em 87 paginas.

**Referência.** Material Design 3 Top app bar (collapse on scroll): https://m3.material.io/components/top-app-bar/specs · NN/g Sticky headers: https://www.nngroup.com/articles/sticky-headers/

**Aceite.** Medir altura do header em 1366x768 antes/depois (>=100px a menos no estado compacto); chip removido; scroll-margin-top correto em links ancora.

### 107. Paleta de graficos unica, acessivel a daltonismo, com padrao alem de cor

- **Impacto:** medio · **Esforço:** M · **Checagem:** não checada
- **Onde:** `src/components/bi/BIChartComponents.tsx:90` · cor como unico portador (graficos)

**Como está hoje**

```
38 arquivos usam recharts. Cores hex fixas: EngagementReports.tsx:187-188 `stroke="#6366f1"` e `"#10b981"`, :200 `#8b5cf6` e `#06b6d4`, :235 `#10b981`/`#6366f1`; IncidentMetrics.tsx:220-221 `#f59e0b` (MTTA) vs `#10b981` (MTTR) so por cor (linha continua nas duas). BIChartComponents.tsx:90-99 `CHART_COLORS` mistura tokens (`hsl(var(--chart-2))`) com HSL fixo (`hsl(142, 76%, 36%)`, `hsl(48, 96%, 53%)`). BIDepartmentsTab.tsx:89 `fill="#8884d8"` (default do recharts). Calculado: #10b981 vs #6366f1 = 1,76:1 entre si; #10b981 e #f59e0b sao o par classico indistinguivel no daltonismo.
```

**Proposta.** Definir tokens `--chart-1..8` nos dois temas (luminancia espacada, par ambar/verde evitado, cada serie >=3:1 contra o fundo do card) e um hook `useChartColors()` consumido por todos os graficos; segunda serie com `strokeDasharray="6 4"` e marcador distinto; rotulo direto no fim da linha e tooltip com nome + valor; titulo e `aria-label` descrevendo a tendencia. Migrar EngagementReports, IncidentMetrics, BIDepartmentsTab, BIChartComponents e 6+ paginas com cor hardcoded. Caso de borda: 8+ series -> agrupar em 'Outros'.

**Exemplo prático.**

Admin -> Metricas de incidentes: MTTA (tracejada, losango) vs MTTR (continua, circulo) com rotulos diretos, legivel em escala de cinza.
<Line dataKey="mtta_min" stroke={c[1]} strokeDasharray="6 4" dot={{shape:'diamond'}} />

**Benefícios.** Gestores com daltonismo leem relatorios de engajamento; graficos mudam com o tema; consistencia visual dos 38 arquivos.

**Referência.** WCAG 2.2 SC 1.4.1: https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html · Material Design 3 Data visualization: https://m3.material.io/foundations/designing/color-contrast

**Aceite.** grep `stroke="#|fill="#` nos graficos listados = 0; simulacao de deuteranopia (DevTools Rendering) diferencia todas as series; tokens --chart-* com >=3:1.

### 108. Tema claro quebrado por cores fixas de tema escuro (text-white, zinc-*) em componentes de jogo

- **Impacto:** medio · **Esforço:** M · **Checagem:** não checada
- **Onde:** `src/components/DailyQuests.tsx:100` · contraste entre temas

**Como está hoje**

```
`text-white` em 53 arquivos de components/pages. DailyQuests.tsx:49 `bg-card/40` (branco translucido no claro) com :100 `text-white` no titulo e :181 `text-white`: branco sobre branco. RewardCard.tsx:154 `text-zinc-500`, :154 `bg-zinc-900/50`, :175-176 `bg-zinc-800 text-zinc-500`; PurchaseHistory.tsx:58 `text-zinc-500`; Shop.tsx:128 `data-[state=active]:bg-zinc-800 data-[state=active]:text-white`; 15 usos de `text-zinc-[56]00`. O tema padrao e escuro (useTheme.tsx:27), mas o usuario pode alternar para claro e a tela de Loja/Quests fica ilegivel. NAO verificado visualmente.
```

**Proposta.** Trocar cores fixas por tokens semanticos (`text-foreground`, `text-muted-foreground`, `bg-card`, `bg-muted`) nos 10 arquivos: DailyQuests, DepartmentMissions, RewardCard, PurchaseHistory, Shop, micro-quest-card, weekly-goals-tracker, daily-login-bonus, WeeklyChallengeCard, LeagueCard. Adicionar teste visual (Storybook + chromatic/screenshot) em claro e escuro. Caso de borda: sobre imagens/gradientes escuros fixos o branco e legitimo, usar `text-on-media` (token) com scrim.

**Exemplo prático.**

Perfil -> alterna para tema claro -> Quests: titulo 'Combat Quests' branco sobre cartao branco desaparece; depois texto escuro semantico.
<h3 className="text-xs font-semibold text-foreground">  // era text-white

**Benefícios.** Tema claro utilizavel (ex.: escritorio com muita luz); menos relatos de 'tela em branco'; coerencia com tokens.

**Referência.** WCAG 2.2 SC 1.4.3: https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html · Material Design 3 Color roles: https://m3.material.io/styles/color/roles

**Aceite.** Captura de DailyQuests, Shop e RewardCard no tema claro sem texto invisivel; grep `text-white|text-zinc-[56]00` nos 10 arquivos = 0 (exceto sobre midia com scrim).

### 109. Piso de tamanho de fonte de 12px e escala tipografica com tokens (fim de text-[8px]/[9px]/[10px])

- **Impacto:** medio · **Esforço:** L · **Checagem:** não checada
- **Onde:** `tailwind.config.ts:1` · tamanho minimo de fonte

**Como está hoje**

```
470 ocorrencias de `text-[Npx]` em .tsx; 81 de `text-[8px]|text-[9px]`. Top: pages/Postmortems.tsx (22), goals/GoalCard.tsx (19), WeeklyChallengeCard.tsx (14), DepartmentMissions.tsx (14), pages/Shop.tsx (13), DailyQuests.tsx (13), BehavioralBadgesWidget.tsx (13), pages/Goals.tsx (11), LeagueCard.tsx (11), pages/Leagues.tsx (10). Ex.: AnimatedLevelIndicator.tsx:263 `text-[8px]`, micro-quest-card.tsx:137-145 `text-[9px]` (duracao, +XP, moedas = a informacao de recompensa), DashboardHeader.tsx:107 `text-[9px] ... text-muted-foreground/70`. Acessibilidade ja escala fonte base (accessibility.css:28-34 `font-large`) mas px fixo ignora.
```

**Proposta.** Definir escala em tailwind (`text-caption: 0.75rem`, `text-label: 0.8125rem`, `text-body: 0.875rem/1rem`, `text-title`, `text-display`) em rem (respeita zoom e `font-large`). Migrar os 10 arquivos listados trocando px por tokens e subindo tudo <12px para caption. Regra de CI barrando `text-\[(\d|1[01])px\]`. Caso de borda: contadores em badges de 16px (ex.: bolinha de notificacao) podem usar 11px so se numero curto e com contraste 4,5:1.

**Exemplo prático.**

Tela de Quests -> '+120 XP' e duracao hoje com 9px; depois 12px ao lado de moeda, sem cortar o card (usar line-clamp/truncate em vez de reduzir fonte).
// tailwind: fontSize:{ caption:['0.75rem',{lineHeight:'1rem'}], label:['0.8125rem',{lineHeight:'1.125rem'}] }

**Benefícios.** Colaboradores 40+ e quem usa fonte grande leem recompensas e prazos; menos desistencia em tela mobile; permite o recurso 'fonte maior' funcionar de fato.

**Referência.** Apple HIG Typography (minimo 11pt): https://developer.apple.com/design/human-interface-guidelines/typography · Material Design 3 type scale: https://m3.material.io/styles/typography/type-scale-tokens · WCAG 2.2 SC 1.4.4

**Aceite.** grep `text-\[(8|9|10|11)px\]` = 0 nos 10 arquivos; check de CI ativo; com `font-larger` ativado nenhum texto fica menor que 14px efetivos.

### 110. Escala tipografica de produto: acabar com tudo-maiusculo/italico/black em corpo e descricao

- **Impacto:** medio · **Esforço:** L · **Checagem:** não checada
- **Onde:** `src/components/shop/RewardCard.tsx:157` · hierarquia titulo/subtitulo/corpo

**Como está hoje**

```
385 usos de `font-black`, 217 de `tracking-widest|tracking-[0.Nem]` em .tsx. RewardCard.tsx:157 descricao do produto `text-[11px] text-zinc-400 ... font-bold leading-tight line-clamp-3 px-2 uppercase tracking-tight` (3 linhas de caixa-alta 11px); :148 titulo `font-black italic uppercase tracking-tighter text-2xl`; DailyQuests.tsx:100 titulo `text-xs font-black uppercase tracking-widest`. Titulo e corpo disputam o mesmo peso: quase tudo e 'black' e caixa-alta, sem degrau entre nivel 1, 2 e corpo. h1 global em index.css:150-152 (`h1 text-3xl md:text-4xl font-bold`) ja define escala, mas PageShell.tsx:~83 sobrescreve com `text-3xl md:text-5xl font-black`.
```

**Proposta.** Definir 4 degraus: Titulo de pagina (h1), Titulo de secao (h2, 20-24px semibold), Titulo de card (h3, 16-18px semibold), Corpo (14-16px regular), Legenda (12px). Caixa-alta+tracking so para eyebrow curto (<=2 palavras) em 12px. Proibir `italic` e `font-black` em texto com mais de 3 palavras. Aplicar primeiro em RewardCard, DailyQuests, DepartmentMissions, WeeklyChallengeCard, GoalCard, Postmortems, Leagues, Shop. Caso de borda: nomes de produto longos -> `line-clamp-2` com title nativo.

**Exemplo prático.**

Loja -> card: eyebrow 'ELETRONICOS' (12px caixa-alta), nome 'Fone Bluetooth' 18px semibold em caixa normal, descricao 14px regular em 2 linhas, preco 24px bold. O olho acha nome e preco em 1 segundo.
<h3 className="text-lg font-semibold leading-snug">{reward.name}</h3>
<p className="text-sm text-muted-foreground line-clamp-2">{reward.description}</p>

**Benefícios.** Leitura rapida de catalogo e missoes; menos fadiga visual; mais conversao em resgate.

**Referência.** NN/g Visual hierarchy: https://www.nngroup.com/articles/visual-hierarchy-ux-definition/ · Material Design 3 type scale: https://m3.material.io/styles/typography/applying-type

**Aceite.** RewardCard e DailyQuests sem uppercase/italic/font-black em descricao; tokens h1/h2/h3/body documentados; revisao visual comparando antes/depois nas 8 telas.

---

## Bloco 7 — Feedback de ação, confirmação e reversão

### 111. Exigir confirmacao (ou undo) antes de revogar chave de API

- **Impacto:** medio · **Esforço:** S · **Checagem:** checado
- **Onde:** `src/pages/ApiKeysAdmin.tsx:220` · acao destrutiva sem confirmacao

**Como está hoje**

```
src/pages/ApiKeysAdmin.tsx:220 `onClick={() => deleteMutation.mutate(key.id)}` no botao com aria-label `Remover chave ${key.name}`, sem AlertDialog nem confirm. Remover a chave derruba na hora toda integracao que a usa e nao ha como recupera-la (o segredo so aparece na criacao).
```

**Proposta.** Abrir ConfirmDialog variant danger: 'Revogar a chave "<nome>"? Integracoes que a usam param de funcionar imediatamente. Nao da para recuperar.' Para chaves usadas nos ultimos 7 dias (se last_used_at existir), exigir digitar o nome da chave. Apos revogar, toast com o que mudou ('Chave "X" revogada. Gere uma nova em Criar chave se precisar') — sem undo, porque o segredo nao pode ser recriado.

AJUSTE DA REVISAO: Três erros técnicos na proposta, corrigidos:

1. O snippet não compila. `ConfirmDialogProps` (src/components/ConfirmDialog.tsx:16-27) exige `open`, `onOpenChange`, `title`, `description`, `onConfirm` — a proposta omite `onOpenChange`, que é obrigatório. Além disso `handleConfirm` (linhas 68-73) fecha o dialog quando `loading` é false no instante do clique, e `deleteMutation.isPending` ainda é false nesse instante: o dialog fecha sozinho de qualquer jeito, então `loading` ali é decorativo. Forma correta:
`<ConfirmDialog open={!!target} onOpenChange={(o) => !o && setTarget(null)} variant="danger" title={`Revogar a chave "${target?.name}"?`} description={...} confirmText="Revogar chave" loading={deleteMutation.isPending} onConfirm={() => { if (target) deleteMutation.mutate(target.id); setTarget(null); }} />`
com `const [target, setTarget] = useState<ExternalApiKeySummary | null>(null)` e o botão da linha 215 passando a `onClick={() => setTarget(key)}`.

2. Corte "exigir digitar o nome da chave". `ConfirmDialog` não tem campo de texto nenhum (só AlertDialogCancel/AlertDialogAction, linhas 88-99) e nenhum componente do repo faz confirmação por digitação — isso viraria componente novo e joga o esforço para M. Mantendo só o ConfirmDialog existente, o esforço é S de verdade.

3. O `exemplo_pratico` está errado: não existe botão "Copiar" na linha da tabela. O vizinho da lixeira é "Rotacionar" (src/pages/ApiKeysAdmin.tsx:204-214). O único "Copiar" está em `src/components/admin/IssuedCredentialDialog.tsx:71` (`aria-label={`Copiar ${field.label}`}`), que é outro dialog. E "há 2 horas" não sai de graça: `formatDate` (linha 32-35) só faz `toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })` — use a data absoluta no corpo do dialog em vez de inventar tempo relativo.

Acrescento, mesmo escopo e mesmo PR: o botão "Rotacionar" (src/pages/ApiKeysAdmin.tsx:210, `onClick={() => rotateMutation.mutate(key.id)}`) tem exatamente o mesmo defeito e também derruba a integração na hora (invalida o segredo em uso). Confirmar só o delete e deixar o rotate nu é inconsistente — vale um ConfirmDialog `variant="warning"` para ele, reaproveitando o mesmo estado.

O "sem undo" está tecnicamente certo e bem justificado. Só note que o caminho reversível já existe na mesma linha: o `Switch` (linhas 196-204, `aria-label={`Ativar chave ${key.name}`}` → `setApiKeyActive`) desativa sem apagar. O texto do dialog deveria apontar isso ("para suspender temporariamente, use o interruptor Ativa") — é o que de fato evita a perda.

**Exemplo prático.**

Admin em tela densa clica na lixeira ao lado de 'Copiar' (botoes adjacentes na linha 214-224). Hoje a chave some. Passa a ver o dialogo com nome e ultimo uso 'ha 2 horas'.

<ConfirmDialog open={!!target} variant="danger" title={`Revogar a chave "${target?.name}"?`} description="Integracoes que a usam param agora. Sem volta." confirmText="Revogar chave" loading={deleteMutation.isPending} onConfirm={() => deleteMutation.mutate(target!.id)} />

**Benefícios.** Evita queda de integracao em producao por clique errado ao lado do botao copiar; admin ganha rastreabilidade do que foi revogado.

**Referência.** WCAG 2.2 SC 3.3.4 Error Prevention (Legal, Financial, Data) https://www.w3.org/WAI/WCAG22/Understanding/error-prevention-legal-financial-data.html

**Aceite.** Clicar na lixeira nao chama deleteMutation; so o botao 'Revogar chave' do dialogo chama; teste de componente cobre cancelar e confirmar.

<details><summary>Checagem do estado atual</summary>

Confere literalmente. `src/pages/ApiKeysAdmin.tsx:215-223`: `<Button size="icon" variant="ghost" aria-label={`Remover chave ${key.name}`} disabled={deleteMutation.isPending} onClick={() => deleteMutation.mutate(key.id)}>` — a linha 220 é exatamente o `onClick={() => deleteMutation.mutate(key.id)}`. Os imports do arquivo (linhas 1-30) não trazem `AlertDialog` nem `ConfirmDialog`, e não há `window.confirm` no arquivo: o clique dispara a mutation direto.

Irreversibilidade confirmada no banco, não só na UI: `supabase/migrations/20260728210216_01d79f58-57ea-48d9-a859-ef3ddf891190.sql:128` `DELETE FROM public.external_api_keys WHERE external_api_keys.id = p_id;` (hard delete, sem soft-delete), chamado por `src/services/apiKeysService.ts:105-108` `supabase.rpc("delete_external_api_key", { p_id: id })`. E o segredo mesmo só existe uma vez: `src/pages/ApiKeysAdmin.tsx:121-122` "O segredo é exibido uma única vez, na criação ou na rotação."

(b) NÃO está resolvido em outro lugar para esta página — mas o componente pronto existe: `src/components/ConfirmDialog.tsx:50` `export function ConfirmDialog(...)`, com `variant: ConfirmVariant` (`"danger" | "warning" | "default"`, linha 14), `loading` (linha 26) e `useConfirm()` (linha 119). Já usado em 5 lugares (`src/components/admin/RolePermissionsManager.tsx`, `DepartmentsManager.tsx`, `departments/DepartmentDialogs.tsx`, `trails/TrailModuleEditor.tsx`, `src/pages/Duels.tsx`). Radix `AlertDialog` sozinho não confirma nada — só dá o shell acessível.

(c) Impacto INFLADO em dois pontos. (1) Superfície mínima: rota admin-only, `src/App.tsx:289` `<Route path="/admin/api-keys" element={<ProtectedRoute requiredRole="admin">...` — não há entrada no AppSidebar/MobileBottomNav; o único caminho é o card do `src/pages/AdminPanel.tsx:101`. (2) O benefício "admin ganha rastreabilidade" já existe: a própria RPC grava auditoria (migration linhas 130-132, `INSERT INTO public.audit_logs ... 'api_key_deleted' ... 'api_key_masked'`). O que resta de real é o clique acidental irreversível — grave, mas em tela de pouquíssimo tráfego → médio, não alto.

(d) Não quebra rota, atalho nem acessibilidade: nada em `src/hooks/useKeyboardShortcuts.ts` ou `useSwipeNavigation.ts` aponta para esta página, e `ConfirmDialog` já roda sobre `@/components/ui/alert-dialog` (role alertdialog, focus trap e Esc do Radix). Não há teste algum deste arquivo hoje (`find src -iname "*ApiKeys*"` só devolve `src/pages/ApiKeysAdmin.tsx` e `src/services/apiKeysService.ts`), então o critério de aceite exige criar o primeiro.

</details>

### 112. Resgate na loja: fechar o dialogo so quando o servidor confirmar, e travar fechamento durante o envio

- **Impacto:** medio · **Esforço:** S · **Checagem:** checado
- **Onde:** `src/pages/Shop.tsx:195` · double-submit / fechar durante acao em andamento

**Como está hoje**

```
src/pages/Shop.tsx:195 `<Dialog open={!!selectedReward} onOpenChange={() => { setSelectedReward(null); setFlashSalePrice(undefined); }}>` fecha incondicionalmente (ESC, clique fora, Abortar em :253) mesmo com `purchaseMutation.isPending`; o botao confirmar tem `disabled={purchaseMutation.isPending}` (:259) mas o Abortar nao. Fechar durante o envio nao cancela a request: o usuario acha que desistiu e o resgate se completa.
```

**Proposta.** Enquanto isPending: bloquear onOpenChange (ignorar ESC/overlay), desabilitar 'Abortar', manter o texto 'Processando...' e aria-busy. Ao falhar, manter o dialogo aberto com o erro inline e botao 'Tentar de novo' (hoje o toast some e o dialogo ja fechou? na falha onSuccess nao roda, entao permanece aberto; mas ESC o fecha). Borda: rede cai no meio — mostrar 'Nao sabemos se o resgate foi concluido. Confira em Meus resgates antes de tentar de novo' com link para PurchaseHistory.

AJUSTE DA REVISAO: Vale fazer, mas com o escopo cortado e dois erros técnicos corrigidos.

1) O que fica (S, só `src/pages/Shop.tsx`): `onOpenChange={(open) => { if (!open && purchaseMutation.isPending) return; if (!open) { setSelectedReward(null); setFlashSalePrice(undefined); } }}`; `disabled={purchaseMutation.isPending}` no "Abortar" (:253); `aria-busy={purchaseMutation.isPending}` no `DialogContent`. Não precisa de `onEscapeKeyDown`/`onPointerDownOutside`: os dois passam por `onOpenChange(false)`, que o guard já barra. Também não precisa tocar em `src/components/ui/dialog.tsx`.

2) Falta uma via de fechamento na proposta: o botão X de `src/components/ui/dialog.tsx:46` (`<DialogPrimitive.Close className="absolute right-4 top-4 ...">`). O guard em `onOpenChange` o neutraliza funcionalmente, mas ele continua com aparência de clicável — fica um X que não faz nada. Ou se passa `disabled` nele, ou se aceita o clique morto.

3) Risco real de regressão que a proposta não trata: `shopService.purchaseReward` não tem `AbortSignal` nem timeout (`grep "signal:" src/services/shopService.ts` → nada). Travar o fechamento enquanto `isPending` prende o modal **indefinidamente** se a request pendurar — exatamente o cenário 4G do exemplo. Sem escape hatch isso troca um problema por um beco sem saída de acessibilidade (modal sem saída por teclado). Mínimo: liberar o fechamento depois de ~15 s com o aviso "Não sabemos se o resgate foi concluído — confira o Arquivo de Aquisições antes de tentar de novo".

4) Erro técnico na proposta: não existe rota/link para `PurchaseHistory`. Ele é uma aba dentro da própria página (`Shop.tsx:187` `<TabsContent value="history"><PurchaseHistory /></TabsContent>`) sob `<Tabs defaultValue="shop">` **não controlado** (`Shop.tsx:124`, sem `value`/`onValueChange`). Para levar o usuário até lá é preciso elevar o estado da aba (`const [tab, setTab] = useState("shop")`) ou referir-se à aba por nome na cópia ("ARQUIVO DE AQUISIÇÕES"). O texto da aba é esse, não "Meus resgates".

5) Corte do escopo: erro inline + "Tentar de novo" dentro do diálogo é M, não S, e hoje já há `toast.error` em `useShop.ts:65` com o diálogo permanecendo aberto na falha. Deixe para outra etapa.

6) Não quebra atalho nem acessibilidade do Radix: o ESC global de `src/hooks/useKeyboardShortcuts.ts:90` só faz `setShowHelp(false); setGPressed(false)`, sem navegação; e `DialogContent` repassa `{...props}` (`dialog.tsx:42`), então o guard não mexe no focus trap nem no `aria-labelledby` do Radix.

7) Impacto: medio, não alto. O prejuízo que sobra é a falsa affordance de "cancelei" num gasto irreversível de moedas — não "resgate fantasma invisível" (há toast + celebração) nem resgate duplo (card já desabilitado em `RewardCard.tsx:172`).

**Exemplo prático.**

Colaborador no 4G toca CONFIRMAR AQUISICAO, a request demora 8 s, ele toca fora do modal achando que cancelou. Hoje o modal fecha, o resgate conclui e ele nao percebe. Passa a ver o modal travado em 'Processando...'.

<Dialog open={!!selectedReward} onOpenChange={(o) => { if (!o && !purchaseMutation.isPending) close(); }}>

**Benefícios.** Evita resgate 'fantasma' e segundo resgate por insistencia; reduz tickets de 'gastei moedas sem querer'.

**Referência.** web.dev, Forms best practices / disable on submit (https://web.dev/articles/payment-and-address-form-best-practices); NN/g, Response times (https://www.nngroup.com/articles/response-times-3-important-limits/)

**Aceite.** Com a mutation pendente, ESC/overlay/Abortar nao fecham o dialogo; teste vitest simula mutation pendente e verifica onOpenChange ignorado.

<details><summary>Checagem do estado atual</summary>

O trecho citado é literal. `src/pages/Shop.tsx:195`: `<Dialog open={!!selectedReward} onOpenChange={() => { setSelectedReward(null); setFlashSalePrice(undefined); }}>` — o handler ignora o booleano e fecha em qualquer tentativa (ESC, overlay, botão X). `src/pages/Shop.tsx:253-255`: `<Button variant="ghost" onClick={() => setSelectedReward(null)} ...>Abortar` — sem `disabled`. `src/pages/Shop.tsx:259/262`: `disabled={purchaseMutation.isPending}` e `{purchaseMutation.isPending ? "SINCRONIZANDO..." : "CONFIRMAR AQUISIÇÃO"}` (o texto é "SINCRONIZANDO...", não "Processando..." como a proposta escreve). Não está resolvido em outro lugar: `grep -rn "onEscapeKeyDown|onPointerDownOutside|onInteractOutside" src/` não retorna nada — nenhum diálogo do repo trava fechamento durante envio, e o Radix/shadcn não faz isso por padrão (`src/components/ui/dialog.tsx:30-52`, que só repassa `{...props}`). Dois fatos reduzem o impacto alegado: (1) o segundo resgate por insistência já está barrado — `src/components/shop/RewardCard.tsx:172` `disabled={!canAfford || !inStock || isPurchasing}` com `isPurchasing = purchasingRewardId === reward.id` (`:23`), alimentado por `setPurchasingRewardId(rewardId)` em `Shop.tsx:53`; (2) o resgate não fica silencioso — `src/hooks/useShop.ts:62` dá `toast.success("🎉 Recompensa resgatada com sucesso!")` e `Shop.tsx:56` dispara `triggerCelebration(rewardRarity)` mesmo com o modal fechado (o Shop não desmonta). O gasto em si é atômico no banco (`src/services/shopService.ts:151` RPC `spend_coins`), então não há débito duplo a partir de um único confirmar.

</details>

### 113. Aprovar, entregar e estornar resgate com resumo, motivo obrigatorio no estorno e confirmacao da 2a aprovacao

- **Impacto:** medio · **Esforço:** S · **Checagem:** checado
- **Onde:** `src/components/shop-admin/PurchaseGovernanceDialog.tsx:76` · acao irreversivel de gestor/admin

**Como está hoje**

```
src/components/shop-admin/PurchaseGovernanceDialog.tsx:76-81 `handleReview = (action) => review.mutate({ purchaseId, action, reason }, ...)` chamado direto pelos botoes (:200 'Aprovar'/'Confirmar 2ª aprovação', :208 deliver, :217 'Cancelar e estornar'). O motivo (Textarea :189) e opcional em todos; o estorno devolve moedas e nao pede confirmacao. Toast final: 'Resgate cancelado e moedas devolvidas' (usePurchaseGovernance.ts:55-60) sem nome nem valor.
```

**Proposta.** Antes de 'Cancelar e estornar' e 'Confirmar 2a aprovacao': ConfirmDialog com resumo 'Estornar 450 moedas para Maria Silva por "Caneca"? O resgate sera cancelado.' e campo de motivo obrigatorio (min 10 caracteres) so no cancelamento/rejeicao. Toast final com nome, valor e status ('450 moedas devolvidas a Maria Silva'). Borda: se outro aprovador ja agiu (status mudou), mostrar 'Este resgate ja foi aprovado por Joao' e recarregar, em vez de erro cru.

AJUSTE DA REVISAO: Escopo é S e não M, porque o ConfirmDialog já existe (src/components/ConfirmDialog.tsx:50, variant "danger" + prop `loading`): o PR é 1 componente + 1 hook, sem dependência nova e sem migration. Correções técnicas na proposta:

1. Confirmar nas ações terminais, não na 2ª aprovação. "Cancelar e estornar" (:218) e "Marcar como entregue" (:209) são irreversíveis — depois delas o RPC rejeita qualquer ação ('Pedido já finalizado (%)') e não existe 'reopen' aceito. Já "Aprovar"/"Confirmar 2ª aprovação" leva pending→approved e ainda pode ser cancelado (`disabled={busy || isTerminal}` em :217), logo confirmar ali é só fricção: tirar da proposta e incluir o deliver, que ela esqueceu.

2. Renderizar o ConfirmDialog como irmão do `<Dialog>` (envolver o return em fragmento), seguindo TrailModuleEditor.tsx:365 — não dentro do `<DialogContent ref={ref} className="max-w-2xl max-h-[90vh] overflow-y-auto">` (:91). Passar `loading={review.isPending}` e `variant="danger"` no cancel.

3. Motivo obrigatório é só UX, não controle: `review_purchase(p_purchase_id, p_action, p_reason text DEFAULT NULL)` não valida nada. Se o dono quiser garantia, é migration (DDL em produção = PR aberta + dono). No front, além do `return setReasonError(...)` do exemplo, marcar o Textarea (:189) com label visível "Motivo (obrigatório para cancelar)", `aria-invalid`, `aria-describedby` e a mensagem com `role="alert"` — hoje não há label nenhum, só placeholder, e cor sozinha não comunica (WCAG 3.3.1/3.3.3; o 3.3.4 da referência também se aplica).

4. Toast com nome e valor: a mensagem vive no hook (usePurchaseGovernance.ts:54-67), que só recebe `{ purchaseId, action, reason }`. Passar `coins` e `userName` nas variables do mutate e usá-los em :61-66. Não colocar o toast no `onSuccess` do `review.mutate` do componente (:85): ele soma ao do hook e sairiam dois toasts.

5. Borda "já foi aprovado por João": cortar. O erro já chega legível em PT-BR via hook:68; o nome do aprovador não existe na resposta do RPC e exigiria migration. Substituir por `queryClient.invalidateQueries({ queryKey: shopKeys.all })` no `onError` do hook — isso recarrega a lista e os botões voltam ao estado certo (o `purchase` do dialog é derivado da lista em PurchasesManager.tsx:51-53), que é o que o "recarregar" da proposta pedia.

6. Remover do "beneficios" a frase "colaborador entende por que foi cancelado": com este PR o motivo só aparece na trilha do admin (:261-263) e em `shop_purchases.notes`. Para chegar ao colaborador é preciso ou renderizar `notes` em src/components/shop/PurchaseHistory.tsx, ou incluir `p_reason` na notificação do RPC (migration). Vira outro item.

Aceite ajustado: cancel e deliver passam por ConfirmDialog com nome + valor no texto; cancel sem motivo (<10 caracteres) bloqueado com erro acessível; toast final cita nome e valor; teste de componente cobrindo "cancel sem motivo não chama o mutate".

**Exemplo prático.**

Gestor desktop abre o resgate de R$ alto, clica 'Cancelar e estornar' com a caixa de motivo vazia: hoje estorna na hora. Passa a ser barrado em 'Informe o motivo para o colaborador'.

if (action === 'cancel' && reason.trim().length < 10) return setReasonError('Informe o motivo (min. 10 caracteres)');

**Benefícios.** Trilha de auditoria util, menos estorno por engano, colaborador entende por que foi cancelado.

**Referência.** NN/g, Confirmation dialogs (https://www.nngroup.com/articles/confirmation-dialog/); WCAG 2.2 SC 3.3.4

**Aceite.** Estorno sem motivo e bloqueado; confirmacao exibe nome e valor; toast final contem os dois; teste de componente.

<details><summary>Checagem do estado atual</summary>

A substância do estado atual confere, com desvio de linhas. Lido agora em src/components/shop-admin/PurchaseGovernanceDialog.tsx: `const handleReview = (action: "approve" | "deliver" | "cancel") => { review.mutate({ purchaseId: purchase.id, action, reason }, { onSuccess: () => setReason("") }); };` está em :82-87 (não :76-81; a linha 76 está em branco). Textarea opcional em :189-195 (`placeholder="Justificativa (fica registrada na trilha auditável)"`, maxLength 500, sem label nem obrigatoriedade) — essa citação da proposta está certa. Botões chamam handleReview direto, sem confirmação: approve em :200 (`onClick={() => handleReview("approve")}`, rótulo :203 `{awaitingSecond ? "Confirmar 2ª aprovação" : "Aprovar"}`), deliver em :209, cancel em :218 (`<XCircle ... /> Cancelar e estornar` :220-221). Toast final: src/hooks/usePurchaseGovernance.ts:64 `cancelled: "Resgate cancelado e moedas devolvidas",` (linha 64, não 55-60) — sem nome e sem valor. O estorno realmente é irreversível e sem volta pela UI: supabase/migrations/20260727183427_72f9c05a-39cb-439b-9460-a965561e3d62.sql, `review_purchase` tem `IF v_purchase.status IN ('delivered','cancelled') THEN RAISE EXCEPTION 'Pedido já finalizado (%)'` e `p_action NOT IN ('approve','reject','deliver','cancel')` — a ação 'reopen' existe no tipo (purchaseGovernanceService.ts:12) mas o RPC a rejeita. (b) Parcialmente resolvido em dois pontos: o componente de confirmação já existe pronto — src/components/ConfirmDialog.tsx:50 `export function ConfirmDialog({...variant = "default", ...loading = false})` com `danger` (:30-35) e hook `useConfirm` (:121) — então não é para criar nada novo; e a borda "status mudou" já é tratada no banco com mensagem legível em PT-BR ('Pedido já finalizado (delivered)', 'Somente pedidos pendentes podem ser aprovados', 'Pedido de risco elevado exige um segundo aprovador distinto'), exibida por usePurchaseGovernance.ts:68 `onError: (error: Error) => toast.error(error.message || ...)` — não é "erro cru". Motivo obrigatório não está resolvido em lugar nenhum: o único precedente do repo é src/components/admin/PasswordResetApprovalPanel.tsx:328 `Observações (opcional)`, e o próprio RPC aceita `p_reason text DEFAULT NULL` sem validar. (c) Impacto inflado: a rota é só admin (src/App.tsx:305 `<Route path="/loja/admin" element={<ProtectedRoute requiredRole="admin">`), e o cancelamento devolve moedas (`UPDATE public.profiles SET coins = coins + v_purchase.total_coins`) e estoque, então o colaborador pode resgatar de novo — prejuízo é retrabalho e notificação indevida, não perda de saldo. (d) Não quebra Radix nem rota: existe precedente do padrão correto em src/components/trails/TrailModuleEditor.tsx:365, onde `<ConfirmDialog` é renderizado como IRMÃO dos `<Dialog>` (que fecham em :305 e :355), não dentro do DialogContent. E o benefício "colaborador entende por que foi cancelado" NÃO sai deste PR: a notificação do RPC tem texto fixo ('Seu resgate foi cancelado e as moedas foram devolvidas.', sem p_reason) e src/components/shop/PurchaseHistory.tsx só mostra o badge (`cancelled: { label: "CANCELADO" ...}` :18), nunca `notes`.

</details>

### 114. Confirmar 'Limpar todas' as notificacoes com contagem e undo

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/components/NotificationCenter.tsx:193` · acao em massa irreversivel

**Como está hoje**

```
src/components/NotificationCenter.tsx:193-195 `const handleClearAll = useCallback(() => { clearAll.mutate(); }, [clearAll]);` ligado ao botao em :317, e :186 `deleteNotification.mutate(id)` para item individual; nenhum dialogo nem toast de resultado.
```

**Proposta.** Para 'Limpar todas': dialogo curto 'Apagar 23 notificacoes? Elas nao voltam.' (se a contagem for pequena, <=5, usar undo em vez de dialogo). Item individual: remocao otimista + toast 'Notificacao removida — Desfazer' (5 s). Se a exclusao for hard-delete no servidor, adiar a chamada ao banco ate o toast expirar (padrao 'delayed commit') para o undo ser real. Estado vazio pos-limpeza: 'Nada por aqui. Voce esta em dia.'

**Exemplo prático.**

Colaborador no celular, com o dedo no sino, toca em 'Limpar' sem querer e perde o aviso de resgate aprovado. Passa a ver 'Apagar 23 notificacoes?' ou um toast Desfazer.

const timer = setTimeout(() => clearAll.mutate(), 5000);
showUndoToast({ message: `${n} notificacoes removidas`, onUndo: () => { clearTimeout(timer); restoreLocal(); } });

**Benefícios.** Colaborador nao perde avisos importantes (aprovacao de resgate, kudos); reduz medo de tocar no sino.

**Referência.** Material Design 3 Snackbar (https://m3.material.io/components/snackbar/guidelines); NN/g, Undo as alternative to confirmation (https://www.nngroup.com/articles/user-control-and-freedom/)

**Aceite.** Limpar todas pede confirmacao ou oferece Desfazer; apos Desfazer a lista volta identica; teste de hook cobre o commit adiado.

### 115. Sucesso de resgate que diz o que mudou e qual o proximo passo

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/hooks/useShop.ts:62` · feedback de sucesso

**Como está hoje**

```
src/hooks/useShop.ts:62 `toast.success("🎉 Recompensa resgatada com sucesso!")` e Shop.tsx:56 apenas fecha o modal e dispara celebracao (`onSuccess: () => { setSelectedReward(null); ... triggerCelebration(rewardRarity); }`). Nao diz o item, o saldo novo, nem se precisa aprovacao/entrega (existe governanca com dupla aprovacao: usePurchaseGovernance.ts:55 'awaiting_second_approval').
```

**Proposta.** Toast (ou card pos-resgate) com: 'Resgate de "<item>" registrado. Saldo: 1.240 moedas. Status: aguardando aprovacao.' e acao 'Ver meus resgates' (navigate para historico em /shop?tab=history ou PurchaseHistory). Se a recompensa exige aprovacao do gestor, dizer isso; se entrega presencial, dizer onde/quando quando o campo existir. Duracao 8 s para ter tempo de ler/tocar. Remover o emoji do texto de sistema.

**Exemplo prático.**

Colaborador no celular resgata uma Caneca: hoje ve confete e 'Recompensa resgatada com sucesso!'. Passa a ver 'Caneca resgatada. Saldo 1.240. Aguardando aprovacao do gestor.  [Ver meus resgates]'.

toast.success(`${reward.name} resgatado`, { description: `Saldo: ${newBalance.toLocaleString('pt-BR')} moedas. ${statusMsg}`, action: { label: 'Ver meus resgates', onClick: () => navigate('/shop?tab=history') }, duration: 8000 });

**Benefícios.** Menos duvida 'funcionou?', menos tickets ao RH; liga a acao ao proximo passo.

**Referência.** Material Design 3, Snackbar with action (https://m3.material.io/components/snackbar/guidelines); NN/g, Visibility of system status (https://www.nngroup.com/articles/visibility-system-status/)

**Aceite.** Toast contem nome do item, saldo novo e botao que leva ao historico; teste mocka a mutation e verifica a descricao.

### 116. Fortalecer UndoToast: tempo suficiente, acessibilidade e aplicar nos itens reversiveis

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/components/UndoToast.tsx:18` · desfazer em toast

**Como está hoje**

```
src/components/UndoToast.tsx:8-45 `duration = 5000`, `undone` local, sucesso generico `toast.success("Ação desfeita!")` e erro `toast.error("Erro ao desfazer ação")`; helpers undoToasts.deleted/cancelled/archived/moved (:60-87) existem mas so Duels.tsx os usa (grep). Itens arquivaveis como QuestsList.tsx:52-53 `handleArchive` e `handleActivate` mudam status sem aviso nem desfazer.
```

**Proposta.** Subir para 8 s (WCAG 2.2.1 Timing Adjustable: acao que desaparece rapido e excludente para leitor de tela/motor); pausar contagem ao hover/foco (sonner ja pausa no hover; garantir foco por teclado); texto de sucesso do undo com o nome do item; erro com acao 'Tentar de novo'. Adotar nos pontos reversiveis: arquivar/ativar quest (QuestsList.tsx:52-53), remover participante de equipe (CampaignTeamsPanel.tsx:362), apagar comentario (ActivityComments.tsx:46-50), remover opcao de quiz.

**Exemplo prático.**

Gestor arquiva a quest 'Semana do Cliente': ve 'Quest arquivada [Desfazer]' por 8 s; clicando, volta a lista com a quest e toast 'Quest restaurada'.

undoToasts.archived(q.title, () => updateStatusMutation.mutateAsync({ questId: q.id, status: 'active' }));

**Benefícios.** Troca confirmacao por reversao em acoes de baixo risco: menos atrito, menos modais.

**Referência.** WCAG 2.2 SC 2.2.1 Timing Adjustable (https://www.w3.org/WAI/WCAG22/Understanding/timing-adjustable.html); Material Design 3 Snackbar

**Aceite.** duration 8000; arquivar/ativar quest usa undoToasts; teste verifica que onUndo roda uma vez e o toast de sucesso traz o nome.

### 117. Toast de check-in/check-out com horario registrado e proximo passo

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/pages/Attendance.tsx:89` · feedback de sucesso

**Como está hoje**

```
src/pages/Attendance.tsx (hook, linhas 75-115): sucesso `toast.success(`✅ Check-in pontual! +${result.xpEarned} XP${comboText}`)`, atraso `toast.warning(`⏰ Check-in atrasado (${result.lateMinutes} min). Streak reiniciado.`)`, erro `toast.error('Erro ao registrar check-in')` e `'Erro ao registrar check-out'` (:90, :114) sem dizer o motivo nem o que fazer; check-out `toast.success('Check-out registrado com sucesso!')` sem horas trabalhadas. Os botoes (:94-95) ficam desabilitados apos o registro sem explicar por que.
```

**Proposta.** Mensagens: 'Check-in registrado as 08:02. Voce soma +25 XP. Streak: 6 dias.' e 'Check-out as 17:31 — 9h29 hoje.'; erro: 'Nao registramos seu ponto (sem conexao). Tente de novo — nada foi gravado.' com botao 'Tentar de novo' e, se ja existir registro, 'Voce ja fez check-in hoje as 08:02' (idempotencia visivel). Texto de apoio abaixo do botao desabilitado: 'Check-in feito as 08:02'. Tratar o atraso sem tom punitivo e com o que fazer ('Justifique em ...' se existir fluxo).

**Exemplo prático.**

Colaborador no celular toca Check-in com sinal fraco: hoje 'Erro ao registrar check-in'. Passa a ver 'Sem conexao — seu check-in NAO foi registrado. [Tentar de novo]'.

toast.success(`Check-in as ${format(now,'HH:mm')}`, { description: `+${xp} XP · streak ${streak} dias` });

**Benefícios.** Ponto e dado sensivel: confianca de que foi gravado; menos ligacoes ao RH por duvida.

**Referência.** NN/g, Visibility of system status (https://www.nngroup.com/articles/visibility-system-status/); WCAG 2.2 SC 3.3.1

**Aceite.** Toast mostra horario real do servidor; erro de rede diz explicitamente que nada foi gravado e oferece retry; botao desabilitado exibe o horario ja registrado.

### 118. Kudos: previa de destinatario e consequencia antes de enviar, e XP real no sucesso

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/components/PeerRecognition.tsx:88` · envio irreversivel social

**Como está hoje**

```
src/components/PeerRecognition.tsx:88 `<Button onClick={handleSubmit} disabled={!selectedUser || !message.trim()} className="w-full">Enviar</Button>` envia direto, publico (`is_public: true`, :57); sem previa de para quem vai, sem 'sera visivel no feed'. Sem estado de envio no botao (so disabled por campos). Sucesso em useKudos.ts:108-111 `description: `Seu colega receberá ${result.comboResult?.finalXp || 25} XP${comboText}`` usa fallback fixo 25 e nao nomeia o colega. Tambem nao ha 'desfazer' (existe useDeleteKudos em useKudos.ts:122).
```

**Proposta.** Botao 'Enviar kudos para Ana (visivel no feed)' com rotulo dinamico e estado 'Enviando...' + disabled durante isPending (evita duplo envio). Sucesso: 'Kudos enviado para Ana. Ela ganha 25 XP.' (usar valor real, sem fallback inventado) + toast com Desfazer por 8 s chamando useDeleteKudos enquanto nao tiver sido lido. Borda: usuario sem selecionar badge — mantem opcional, mas destacar. Limite diario: mostrar 'Voce ja enviou 5 hoje' antes do envio.

**Exemplo prático.**

Colaborador escolhe 'Ana Costa' (lista de 5 itens, :80-85) e escreve; o botao diz 'Enviar kudos para Ana Costa'. Apos enviar, toast 'Kudos enviado para Ana — Desfazer'.

<Button disabled={!canSend || giveKudos.isPending}>{giveKudos.isPending ? 'Enviando...' : `Enviar kudos para ${selectedName}`}</Button>

**Benefícios.** Evita kudos para pessoa errada (lista de 5 nomes parecidos), double-submit e mensagem imprecisa de XP.

**Referência.** NN/g, Match between system and real world; Material Design 3 Buttons (label with action and object); WCAG 2.2 SC 3.3.2 Labels or Instructions

**Aceite.** Botao desabilita e muda texto durante envio; toast cita nome e XP vindo da API; Desfazer chama useDeleteKudos; teste de duplo clique dispara uma mutation.

### 119. Aprovar acoes de alto impacto de mercado de predicao com confirmacao (travar e publicar, nao so anular)

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/components/prediction/PredictionAdminRow.tsx:47` · confirmacao assimetrica

**Como está hoje**

```
src/components/prediction/PredictionAdminRow.tsx:47 `if (action === "void" && !window.confirm(describeAction("void", view))) return;` — so 'void' confirma; 'publish' e 'lock' (src/lib/predictionAdmin.ts menciona create/lock_prediction_market) rodam direto em :48-50. Travar mercado impede novas apostas e publicar abre apostas com moedas de colaboradores; sucesso generico `toast.success("Ação aplicada e registrada na trilha auditável.")` (:56) e erro `"Erro inesperado ao executar a ação."` (:58).
```

**Proposta.** ConfirmDialog (nao nativo) para as 3 acoes com texto especifico de describeAction + consequencias: 'Travar "Copa 2026"? Ninguem mais podera apostar. 37 apostas, 12.400 moedas no pool.' Toast de sucesso nomeia a acao e o mercado ('Mercado travado'). Erro: mapear causa ('Ja foi travado por Joao') e oferecer 'Atualizar'. Anular continua exigindo motivo.

**Exemplo prático.**

Admin em tela densa clica 'Travar' na linha errada entre varios mercados: hoje tranca na hora. Passa a ver o dialogo com nome, apostas e pool.

confirm({ title: `Travar "${market.title}"?`, description: `${market.bet_count} apostas · ${market.total_pool} moedas no pool. Sem novas apostas.` })

**Benefícios.** Evita travar/publicar mercado errado em tela com muitas linhas; log de auditoria mais claro.

**Referência.** NN/g, Confirmation dialogs; Material Design 3 Dialogs

**Aceite.** publish/lock/void abrem ConfirmDialog com nome do mercado e numeros; toast cita a acao; teste cobre cancelar sem chamar a mutation.

### 120. Padronizar delete direto de linha com 'confirmar ou desfazer' em 9 gerenciadores admin

- **Impacto:** medio · **Esforço:** M · **Checagem:** checado
- **Onde:** `src/components/admin/PositionsManager.tsx:235` · exclusao sem rede de seguranca

**Como está hoje**

```
Excluem no primeiro clique, sem dialogo nem undo: PositionsManager.tsx:235 `onClick={() => deletePosition.mutate(position.id)}` e :379 (deleteTemplate); DevelopmentPlanManager.tsx:146 `onClick={() => deletePlan.mutate(plan.id)}`; ENPSDashboard.tsx:188 `onDelete={() => deleteSurvey.mutate(survey.id)}`; GoalsManager.tsx:146-148 `const handleDelete = (id: string) => { deleteMutation.mutate(id); }`; RateLimitRulesPanel.tsx:257; BossWinRateGoalsCard.tsx:230 e :262; Postmortems.tsx:825; ClimateSurveyAdmin.tsx:237. Ja existe o padrao correto em IpWhitelistManager.tsx:258-275 (AlertDialog) e RewardsManager.tsx:61-63 (deleteConfirm).
```

**Proposta.** Regra unica: item com filhos ou dado de terceiros (cargo com usuarios, pesquisa com respostas, plano PDI) = ConfirmDialog com nome + contagem do que sera perdido; item simples/rascunho (meta, template, regra) = exclusao otimista com toast 'X removido — Desfazer' (soft-delete ou reinsercao do snapshot). Criar helper useDeleteWithUndo(mutation, restoreFn) para nao repetir 9 vezes. Borda: se a exclusao falhar no servidor, restaurar a linha e mostrar erro acionavel.

AJUSTE DA REVISAO: Quatro correções técnicas:

1. NÃO criar `useDeleteWithUndo`. Já existem `useConfirm`/`ConfirmDialog` (`src/components/ConfirmDialog.tsx:50,121`) e `showUndoToast`/`undoToasts.deleted` (`src/components/UndoToast.tsx:24,56`). O trabalho é só fiação + copy por entidade. Corrigir também o `estado_atual`: a referência "RewardsManager.tsx:61-63" está em `src/components/shop-admin/RewardsManager.tsx:60-63` (não em `admin/`) e `RateLimitRulesPanel.tsx:257` está em `src/components/security/`, não em `admin/`.

2. DERRUBAR a perna do "undo por reinserção do snapshot": é tecnicamente impossível aqui. Cargo apaga filhos por `ON DELETE CASCADE` em 3 tabelas e reinserir a linha pai não traz os filhos de volta; template apagado já zerou `task_scores.task_template_id` via `ON DELETE SET NULL` e a reinserção gera id novo, perdendo o vínculo histórico. Template não é "item simples/rascunho". Undo só é honesto onde houver soft-delete — e `src/services/positionsService.ts:161-164` é `.delete()` puro. Então: ConfirmDialog (variante `danger`) em TODOS os sites de delete de linha; undo apenas em ações já reversíveis por update de status, como o padrão de `src/pages/Duels.tsx:43` faz.

3. REMOVER `BossWinRateGoalsCard.tsx:230` e `:262` do escopo (falso positivo: "Restaurar padrão" já é a própria desfazer) e ACRESCENTAR os três sites piores que a proposta não listou: `src/components/rbac/UserRolesTab.tsx:66` — clicar num `<Badge className="cursor-pointer">` dispara `removeMutation.mutate({ userId, role })`, inclusive o papel `admin`, num elemento que nem é botão (sem role/tabIndex, inalcançável por teclado); `src/pages/ApiKeysAdmin.tsx:220` — revogação de chave, irreversível por natureza; `src/components/admin/pdi/PlanDetailView.tsx:207` — lixeira com `opacity-0 group-hover:opacity-100`, invisível para teclado e touch. Escopo real medido: 9 sites, mas não os 9 da proposta.

4. No `DevelopmentPlanManager.tsx:146`, hastear o estado do diálogo fora do `<DropdownMenu>` ou usar `onSelect={(e) => e.preventDefault()}`, senão o menu Radix desmonta e o AlertDialog não aparece. E corrigir `ConfirmDialog.tsx:70-75`: `handleConfirm` chama `onConfirm()` e fecha quando `!loading`, então com mutation assíncrona o diálogo fecha antes do resultado e o estado "Aguarde..." (`:102`) nunca aparece — quem chamar precisa passar `loading={mutation.isPending}`, ou o botão continua clicável/confirmável duas vezes.

O `aceite` também precisa mudar: "nenhum deleteX.mutate acoplado a onClick nos 9 arquivos" não serve, porque em `ENPSDashboard.tsx:188` e `ClimateSurveyAdmin.tsx:237` a mutation é passada como prop (`onDelete`/`onRemove`) para um filho — o botão real está em `src/components/climate/ClimateSurveyQuestions.tsx:124` (`onClick={() => onRemove(question.id)}`). O aceite deve ser por caminho de UI ("todo botão destrutivo de linha abre confirmação"), não por grep de `onClick`.

**Exemplo prático.**

Admin em PositionsManager clica na lixeira de 'Analista Jr' que tem 14 usuarios: ve 'Excluir o cargo "Analista Jr"? 14 colaboradores ficam sem cargo.' Ja em Metas, apaga o template 'Meta Q4' e ve toast com Desfazer.

function useDeleteWithUndo<T>(del, restore, label) { return (item: T) => del(item).then(() => showUndoToast({ message: `${label(item)} removido`, onUndo: () => restore(item) })); }

**Benefícios.** Elimina perda silenciosa de dado em telas densas onde botoes ficam coladinhos; menos retrabalho do admin.

**Referência.** NN/g, Preventing user errors (https://www.nngroup.com/articles/slips/); Apple HIG, Managing destructive actions / Alerts (https://developer.apple.com/design/human-interface-guidelines/alerts)

**Aceite.** Nenhum deleteX.mutate acoplado direto a onClick nos 9 arquivos; teste confirma dialogo para item com filhos e undo para item simples.

<details><summary>Checagem do estado atual</summary>

O núcleo confere: 7 dos 9 sites citados existem literalmente hoje. `src/components/admin/PositionsManager.tsx:235` → `<Button variant="ghost" size="icon" onClick={() => deletePosition.mutate(position.id)}>` e `:379` → `onClick={() => deleteTemplate.mutate(template.id)}`, ambos `size="icon"` colados ao botão de editar no mesmo `flex items-center gap-2` (linhas 228-237) — risco de clique errado é real. Também confirmados: `src/components/admin/DevelopmentPlanManager.tsx:146` (`DropdownMenuItem ... onClick={() => deletePlan.mutate(plan.id)}`), `src/components/admin/ENPSDashboard.tsx:188` (`onDelete={() => deleteSurvey.mutate(survey.id)}`), `src/components/admin/GoalsManager.tsx:146-147` (`const handleDelete = (id: string) => { deleteMutation.mutate(id);`), `src/pages/Postmortems.tsx:825` (`onClick={() => remove.mutate(it.id)}`), `src/pages/ClimateSurveyAdmin.tsx:237` (`removeQuestion.mutate({ questionId, surveyId: selected.id })`).

GRAVIDADE REAL É MAIOR DO QUE A PROPOSTA DIZ, e ela erra a causa: `supabase/migrations/20251223002456_a5001762-a7bf-4e65-a1be-b366060925b7.sql:20` e `:41` e `supabase/migrations/20251225225354_ec3c2c74-d17b-41fd-a580-34d15f079b99.sql:125` têm `position_id UUID NOT NULL REFERENCES public.positions(id) ON DELETE CASCADE` — o clique na lixeira do cargo apaga em cascata `position_task_templates`, `user_positions` e `position_competencies`. `src/services/positionsService.ts:161-164` é `.delete()` puro (hard delete), sem soft-delete. E `...002456.sql:53` é `task_template_id UUID REFERENCES public.position_task_templates(id) ON DELETE SET NULL`: apagar um template zera a referência no histórico de `task_scores`.

(b) NÃO está resolvido, mas as peças JÁ EXISTEM e a proposta ignora isso: `src/components/UndoToast.tsx:24` já exporta `showUndoToast({ message, undoLabel = "Desfazer", duration, onUndo })` — exatamente a assinatura que o `exemplo_pratico` "inventa" — e `:56` já tem `undoToasts.deleted(itemName, onUndo)`. `src/components/ConfirmDialog.tsx:50` já tem `ConfirmDialog` (AlertDialog do Radix, com `AlertDialogCancel`/`AlertDialogAction`, variante `danger`, prop `loading`) e `:121` já tem o hook `useConfirm` que devolve `{ confirm, ConfirmDialog }` com Promise<boolean>. Em uso em `src/pages/Duels.tsx:8-9,43,49` e `src/components/trails/TrailModuleEditor.tsx:24`. Logo `useDeleteWithUndo` é redundante.

(c) Impacto inflado como "alto": são telas só de admin (`AdminPanel`, `ApiKeysAdmin`, `Postmortems`), pouquíssimos operadores — porém cada incidente é irreversível por cascata. "medio".

(d) Dois riscos de quebra que a proposta não vê: (1) `DevelopmentPlanManager.tsx:142-147` o delete está dentro de `<DropdownMenu>` → `<DropdownMenuContent>` → `<DropdownMenuItem>`; abrir AlertDialog de dentro de um item de menu Radix desmonta o menu e mata o diálogo/focus trap — precisa de `onSelect={(e) => e.preventDefault()}` ou estado do diálogo hasteado fora do menu. (2) `src/components/boss/BossWinRateGoalsCard.tsx:230` e `:262` são FALSO POSITIVO: `removeGoal.mutate(row.departmentId)` roda dentro do `onValueChange` de um `<Select>` Radix quando `value === "inherit"`, e a linha 262 é o botão rotulado "Restaurar padrão" com ícone `RotateCcw` — ou seja, remove um override de meta para voltar à meta global, já reversível pelo próprio Select; confirmar isso é regressão de UX e colide com o foco do Select. Nenhum atalho de teclado é afetado: `src/hooks/useKeyboardShortcuts.ts:28-50` só liga letras de navegação, `?` e `Escape` — não há bind de Delete.

</details>

### 121. Aviso ao sair de formulario preenchido: navegacao interna e fechar dialogo, nao so recarregar aba

- **Impacto:** medio · **Esforço:** M · **Checagem:** checado
- **Onde:** `src/hooks/useUnsavedChanges.ts:1` · saida sem salvar

**Como está hoje**

```
src/hooks/useUnsavedChanges.ts:1-39 usa apenas `useBeforeUnload` e `window.addEventListener("beforeunload")` (so cobre fechar/recarregar aba) e o hook so e usado em src/pages/Mentoria.tsx:796 (`useUnsavedChanges(hasUnsavedChanges)`). Nao ha useBlocker (grep 0) e App.tsx:2/319 usa `BrowserRouter`, que nao suporta useBlocker. Dos 72 componentes/paginas com <Dialog>, apenas PushNotificationToggle, WagerQuestionAdminPage, LuckyWheelAdmin, WagerMonthlyExposureCard referenciam isDirty. Ex.: LeaguesManager.tsx:100 `<Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>` fecha ao clicar fora e perde tudo; o hook tem ainda registro duplicado do mesmo listener.
```

**Proposta.** (1) Remover o listener duplicado (useBeforeUnload ja basta). (2) Criar `useDirtyDialog(isDirty)` que intercepta onOpenChange(false): se dirty, abre ConfirmDialog 'Descartar alteracoes? O que voce digitou sera perdido.' com 'Continuar editando' (padrao) e 'Descartar'. (3) Para paginas longas (Mentoria, WagerQuestionAdminPage, QuizAdmin), migrar para createBrowserRouter/RouterProvider so se o dono aprovar (arquitetura) ou usar um interceptador de clique em links; sem isso, nao prometer bloqueio de nav interna. Aplicar primeiro em dialogos de criacao longa: Announcement, Leagues, Survey, Quest, Recompensa.

AJUSTE DA REVISAO: Impacto rebaixado de alto para médio: atinge só dialogos de admin/gestor com texto longo (AnnouncementPublisher, SurveyCreator); a maioria dos 81 arquivos com `<Dialog` é confirmação/visualização curta, onde o aviso vira atrito. Correções técnicas obrigatórias na proposta: (1) `exemplo_pratico` está errado para este repo — `form.formState.isDirty` não existe porque `grep -rl "useForm(" src/` = 0 (react-hook-form está em `package.json:96` mas não é usado); o dirty tem de ser derivado de `useState` comparado ao estado inicial, como já é feito em `src/pages/Mentoria.tsx:790-795`, ou reusando `useFormDirtyState` (`src/hooks/useUnsavedChanges.ts:45`, hoje sem nenhum consumidor fora de `src/test/useUnsavedChanges.test.tsx:83`). (2) Não criar UI nova: `src/components/ConfirmDialog.tsx:49` já expõe `{open,onOpenChange,title,description,confirmText,cancelText,variant,onConfirm}` — use `variant="warning"`, 'Continuar editando' em `cancelText`. (3) O guard tem de ter saída programática: `AnnouncementPublisher.tsx:69-71` fecha via `{ onSuccess: closeDialog }`; se `closeDialog` passar pelo guard, salvar com sucesso passa a pedir 'Descartar?'. Exponha `closeNow()` (ou zere o dirty antes) e troque só o `onOpenChange`. (4) O ConfirmDialog (AlertDialog, `@radix-ui/react-alert-dialog ^1.2.1`) deve ser irmão do `<Dialog>` (`@radix-ui/react-dialog ^1.3.1`), fora do `DialogContent`, com o Dialog externo permanecendo aberto — senão o focus trap/`pointer-events` do overlay externo engole o confirm. Interceptar `onOpenChange` não quebra acessibilidade do Radix (ESC e aria seguem), não toca rota nem atalho (`useKeyboardShortcuts`/`useSwipeNavigation` não leem estado de dialogo). (5) Item (1) da proposta (remover o listener nativo) mantém `src/test/useUnsavedChanges.test.tsx:39-57` verde em teoria, porque o próprio callback chama `e.preventDefault()` em `useUnsavedChanges.ts:19` — NÃO VERIFICADO na prática (não rodei a suíte, proibido nesta tarefa); rode `bun run test src/test/useUnsavedChanges.test.tsx` junto do fix. (6) Reduza o escopo de aceite a 2 dialogos reais com texto longo (AnnouncementPublisher, SurveyCreator) em vez de 5; 'Quest' e 'Recompensa' não existem com esse nome em `src/components/admin`. Mantenha a migração para `createBrowserRouter` fora deste PR (é mudança de arquitetura em `src/App.tsx:319`, que envolve providers + AnimatedRoutes) e não prometa bloqueio de navegação interna.

**Exemplo prático.**

Admin escreve 3 paragrafos em 'Novo anuncio', clica sem querer no fundo escuro: hoje tudo some. Passa a ver 'Descartar o anuncio? O texto sera perdido.'

const guard = useDirtyDialog(form.formState.isDirty, setOpen);
<Dialog open={open} onOpenChange={guard.onOpenChange}>{...}</Dialog>{guard.confirmDialog}

**Benefícios.** Evita perda de texto longo (admin/gestor); reduz retrabalho; acessivel para quem usa ESC.

**Referência.** NN/g, Preventing user errors / unsaved changes (https://www.nngroup.com/articles/slips/); WCAG 2.2 SC 3.3.4; React Router useBlocker (https://reactrouter.com/en/main/hooks/use-blocker)

**Aceite.** Fechar dialogo sujo pede confirmacao em 5 dialogos de criacao; teste vitest digita, tenta fechar e ve o ConfirmDialog; listener duplicado removido.

<details><summary>Checagem do estado atual</summary>

Checado linha a linha, confere no essencial. (1) Registro duplicado real: `src/hooks/useUnsavedChanges.ts:15` `useBeforeUnload(useCallback((e: BeforeUnloadEvent) => {...}))` e `:29-39` `useEffect(... window.addEventListener("beforeunload", handler) ...)` — mesmo evento, duas vezes; ambos só cobrem fechar/recarregar aba. (2) Consumidor único confirmado: `src/pages/Mentoria.tsx:796` `useUnsavedChanges(hasUnsavedChanges);` (flag derivada em :790-795 de title/description/icon/xpReward/coinReward). (3) `useBlocker` = 0 ocorrências em `src/`; `src/App.tsx:2` `import { BrowserRouter, Routes, Route, useLocation, useNavigate, Navigate } from "react-router-dom";` e `src/App.tsx:319` `<BrowserRouter` — com `react-router-dom": "^7.18.6"` (`package.json:98`) `useBlocker` exige data router, então a ressalva da proposta está certa. (4) `isDirty` só aparece em `src/components/PushNotificationToggle.tsx:35`, `src/components/wager/WagerMonthlyExposureCard.tsx:23,82,124-131`, `src/pages/WagerQuestionAdminPage.tsx:493`, `src/pages/LuckyWheelAdmin.tsx:95` — e em todos é só para habilitar botão Salvar, nenhum guarda fechamento. (5) `src/components/admin/LeaguesManager.tsx:100` `<Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>` literal, com `formData` em `:45`. (6) Perda de dado é real no caso do exemplo: `src/components/admin/AnnouncementPublisher.tsx:125-129` `onOpenChange={... if (!open) closeDialog(); ...}` e `:52-56` `const closeDialog = () => { setIsDialogOpen(false); setEditingId(null); setFormData(emptyForm); };` — clique fora/ESC/X zera o texto. NÃO está resolvido em outro lugar: grep por `onInteractOutside|onEscapeKeyDown|confirmClose|descartar altera|discard changes` em `src/` = 0 hits; `src/components/ui/dialog.tsx:30-50` é o shadcn padrão, sem travas. Imprecisões menores: são 81 arquivos com `<Dialog` (não 72, `grep -rl "<Dialog" src/`), e `Quest`/`Recompensa` não existem como dialogo de criação em `src/components/admin` (há `AnnouncementPublisher.tsx` e `SurveyCreator.tsx`).

</details>

### 122. Trocar window.confirm por ConfirmDialog nomeado em 11 pontos de exclusao/reversao

- **Impacto:** medio · **Esforço:** M · **Checagem:** não checada
- **Onde:** `src/components/manager/QuestsList.tsx:54` · confirmacao destrutiva nativa

**Como está hoje**

```
Ha ConfirmDialog (AlertDialog) pronto em src/components/ConfirmDialog.tsx, mas 11 pontos ainda usam confirm nativo: AnnouncementPublisher.tsx:88 `window.confirm(`Excluir o anúncio "${announcement.title}"?...`)`; LeaguesManager.tsx:78 `window.confirm("Tem certeza que deseja excluir esta liga?")`; QuestsList.tsx:54 `if (confirm("Tem certeza?"))`; SurveyCreator.tsx:118; FeedbackCycleManager.tsx:81; TwoFactorSetup.tsx:67; EditWebhookDialog.tsx:107; CampaignImportHistory.tsx:56; CampaignTeamsPanel.tsx:206 e :327; IncidentMetrics.tsx:451; PredictionAdminRow.tsx:47. Confirm nativo nao segue o design system, nao e estilizavel, em PWA/iOS standalone aparece com o dominio e e bloqueado por alguns navegadores in-app.
```

**Proposta.** Migrar os 11 pontos para o hook useConfirm/ConfirmDialog existente (variant danger), com titulo no formato 'Excluir <nome>?', descricao de 1 linha com a consequencia ('As respostas coletadas tambem serao removidas.') e botao de confirmacao com o verbo ('Excluir quest'), nao 'Confirmar'. Foco inicial no botao Cancelar (ja e o padrao do Radix AlertDialog). Caso de borda: QuestsList e LeaguesManager hoje dizem 'Tem certeza?' sem nome; o item precisa ter nome truncado a 60 caracteres. Manter o loading do ConfirmDialog ligado ao isPending da mutation para impedir duplo clique.

**Exemplo prático.**

Gestor no desktop clica na lixeira de uma Quest em /manager: hoje ve o popup cinza do navegador 'Tem certeza?'. Passa a ver 'Excluir a quest "Semana do Cliente"? Participantes perdem o progresso, sem volta.' com botoes Cancelar / Excluir quest.

const { confirm, dialog } = useConfirm({ variant: 'danger' });
const handleDelete = async (q: Quest) => {
  if (await confirm({ title: `Excluir a quest "${q.title}"?`, description: 'Participantes perdem o progresso. Sem volta.', confirmText: 'Excluir quest' })) deleteMutation.mutate(q.id);
};

**Benefícios.** Menos exclusao por engano (gestor/admin); aparencia consistente com o resto do app; funciona em PWA instalado; texto com nome reduz erro de item trocado.

**Referência.** NN/g, Confirmation Dialogs Can Prevent User Errors (https://www.nngroup.com/articles/confirmation-dialog/); Material Design 3 Dialogs (https://m3.material.io/components/dialogs/guidelines)

**Aceite.** grep -rn 'window.confirm\|[^.a-zA-Z]confirm(' src --include=*.tsx retorna 0 fora de testes; cada dialogo mostra o nome do item e a consequencia; teste vitest abre o dialogo e confirma que a mutation so dispara apos clicar no botao de confirmacao.

### 123. Erro de formulario inline com foco e retentativa, em vez de toast efemero

- **Impacto:** medio · **Esforço:** M · **Checagem:** não checada
- **Onde:** `src/hooks/useKudos.ts:113` · erro acionavel em formularios

**Como está hoje**

```
Auth.tsx:156-157 e 174: erros de login/cadastro vao para toast.error (alguns campos tem setErrors em :38/:133 so para validacao local); AuctionAdminForm.tsx:95 e OrganizationSettings.tsx:97 so toast; useKudos.ts:113-119 `onError: () => toast({ title: "Erro ao enviar reconhecimento", description: "Tente novamente mais tarde." })` sem dizer o que fazer e sem botao de tentar de novo; o texto digitado em PeerRecognition.tsx so e limpo no onSuccess (:58-63, correto), mas nada indica ao usuario que ele foi preservado.
```

**Proposta.** Para falha de envio: toast.error persistente (duration Infinity ate dispensar) com acao 'Tentar de novo' que reexecuta a mutation com os mesmos dados, e texto 'Seu texto foi mantido.' Para erros de campo (email invalido, nome repetido): mensagem inline abaixo do campo com aria-describedby e foco no primeiro campo invalido; toast apenas como resumo. Toasts de erro nao devem sumir em 4 s.

**Exemplo prático.**

Colaborador no metro envia um kudos longo e a conexao cai: hoje 'Tente novamente mais tarde' some sozinho. Passa a ver 'Nao enviamos seu reconhecimento. Seu texto foi mantido. [Tentar de novo]'.

toast.error('Nao enviamos seu reconhecimento', { description: 'Seu texto foi mantido.', duration: Infinity, action: { label: 'Tentar de novo', onClick: () => mutate(vars) } });

**Benefícios.** Evita reescrever texto, recupera o envio com 1 toque, menos abandono no mobile.

**Referência.** WCAG 2.2 SC 3.3.1 Error Identification e 4.1.3 Status Messages (https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html); Material Design 3 Text fields error state

**Aceite.** Falha simulada mostra toast com 'Tentar de novo' que reenvia sem redigitar; campo invalido recebe foco e aria-invalid.

### 124. Duelo: um unico caminho de seguranca (confirmar OU desfazer) e undo que respeita o estado atual

- **Impacto:** medio · **Esforço:** M · **Checagem:** não checada
- **Onde:** `src/pages/Duels.tsx:43` · confirmacao + undo redundantes

**Como está hoje**

```
src/pages/Duels.tsx:27 abre confirmDialog para recusar/cancelar e, no sucesso (:43 e :49), mostra tambem `showUndoToast(...)` cujo onUndo faz `supabase.from("direct_duels").update({ status: "pending" }).eq("id", duelIdToRestore)` direto no componente: duas camadas de protecao e o undo nao confere se o adversario ja agiu nem se moedas foram devolvidas/reservadas (grep: UndoToast so e usado em Duels.tsx).
```

**Proposta.** Manter so o undo (acao reversivel) e remover o dialogo para 'recusar'; manter confirmacao apenas se houver aposta de moedas ('Cancelar devolve 50 moedas a voce e ao adversario'). Mover a restauracao para um service/RPC `restore_duel` que valida status atual (so restaura se ainda 'declined/cancelled' e dentro de 10 s) e reaplica a reserva de moedas; se falhar, mensagem 'O duelo mudou e nao pode ser restaurado'. UndoToast: mostrar o nome no toast de sucesso do undo ('Duelo com Ana restaurado'), nao so 'Ação desfeita!'.

**Exemplo prático.**

Colaborador recusa duelo de Ana: toque unico -> toast 'Duelo com Ana recusado [Desfazer]' (5 s). Se Ana ja cancelou, Desfazer mostra 'O duelo mudou e nao pode ser restaurado'.

await supabase.rpc('restore_duel', { p_duel_id: id }); // valida status e reserva moedas no servidor

**Benefícios.** Menos cliques no fluxo comum, desfazer seguro, sem estado inconsistente de moedas.

**Referência.** NN/g, User control and freedom (https://www.nngroup.com/articles/user-control-and-freedom/); Material Design 3 Snackbar

**Aceite.** Recusar sem aposta nao abre dialogo; Desfazer apos o adversario agir mostra a mensagem de conflito; teste do service cobre os dois casos.

### 125. Unificar os dois sistemas de toast (sonner e use-toast) com regras de duracao e leitor de tela

- **Impacto:** medio · **Esforço:** M · **Checagem:** não checada
- **Onde:** `src/components/Providers.tsx:51` · feedback consistente

**Como está hoje**

```
src/components/Providers.tsx:51-52 monta `<Toaster />` (Radix) e `<Sonner />` ao mesmo tempo; 149 arquivos importam sonner e 19 importam @/hooks/use-toast (grep), por exemplo useKudos.ts:96 usa useToast, e Attendance.tsx:4 usa sonner. Visual, posicao e duracao diferem (toast.tsx:26 toast Radix com p-6 pr-8 e sonner com classes proprias em ui/sonner.tsx:15-19). Dois toasts podem empilhar na mesma acao.
```

**Proposta.** Escolher sonner como unico (maioria) e migrar os 19 arquivos de use-toast; criar wrapper `notify.success/error/undo` em src/lib/notify.ts com regras: sucesso 4 s, erro persistente com acao, info 6 s, undo 8 s, `id` para dedupe (ex.: 'offline-toast' ja e usado em OfflineIndicator.tsx:25). Posicao: baixo-centro no mobile acima do MobileBottomNav, topo-direita no desktop. Garantir `aria-live` (sonner ja usa region) e que erros usem role alert. Remover <Toaster /> Radix e ui/toast.tsx depois da migracao.

**Exemplo prático.**

Hoje, kudos mostra toast Radix e, logo apos, o check-in mostra sonner, em cantos diferentes. Depois: tudo aparece no mesmo lugar, sem cobrir a bottom nav.

export const notify = { success: (m, o) => toast.success(m, { duration: 4000, ...o }), error: (m, o) => toast.error(m, { duration: Infinity, ...o }), undo: showUndoToast };

**Benefícios.** Feedback previsivel, menos codigo, menos bundle (remove Radix toast), regra unica de duracao.

**Referência.** WCAG 2.2 SC 4.1.3 Status Messages; Material Design 3 Snackbar placement (https://m3.material.io/components/snackbar/guidelines)

**Aceite.** grep 'use-toast' retorna 0 em src fora de testes; so um provider no Providers.tsx; teste de dois eventos seguidos mostra um unico container.

### 126. Aviso de offline e fila: dizer o que foi e o que nao foi salvo

- **Impacto:** medio · **Esforço:** M · **Checagem:** não checada
- **Onde:** `src/components/OfflineIndicator.tsx:23` · idempotencia e rede

**Como está hoje**

```
src/components/OfflineIndicator.tsx:23-28 `toast.warning("Você está offline. Alguns recursos podem estar limitados.", { id: "offline-toast" ...})` e `toast.success("Conexão restaurada!")`. Texto generico: nao diz que mutations (resgate, kudos, check-in) falham agora nem se algo ficou na fila. grep por onlineManager/networkMode em src retornou 0, ou seja, as mutations nao tem tratamento offline explicito; erro vira 'Failed to fetch' cru.
```

**Proposta.** Enquanto offline: toast persistente 'Sem conexao. Resgates, kudos e check-in nao serao enviados ate a rede voltar.' e desabilitar botoes de acao critica com tooltip/legenda 'Sem conexao' (evita falha com mensagem crua). Ao voltar: 'Conexao restaurada. Nada ficou pendente' ou, se houver fila (ex.: kudos draft), 'Enviar 1 pendente agora?'. Usar useOnlineStatus para o disabled. Nao enfileirar acoes com moedas (risco de duplo gasto).

**Exemplo prático.**

Colaborador no elevador abre a loja e toca CONFIRMAR: hoje 'Failed to fetch'. Passa a ver o botao desabilitado com 'Sem conexao — tente quando a rede voltar'.

const online = useOnlineStatus();
<Button disabled={!online || isPending}>{!online ? 'Sem conexao' : 'Resgatar'}</Button>

**Benefícios.** Mobile e PWA: elimina falhas ambiguas e a duvida 'foi ou nao?' em acoes com moedas.

**Referência.** web.dev, Offline UX design guidelines (https://web.dev/articles/offline-ux); Material Design 3 Snackbar

**Aceite.** Offline desabilita resgate/lance/check-in com legenda; reconectar mostra confirmacao; teste simula navigator.onLine=false.

---

## Bloco 8 — Acessibilidade e inclusão na navegação

### 127. Fazer os Skip Links realmente pularem para o conteudo, a navegacao e a busca

- **Impacto:** medio · **Esforço:** S · **Checagem:** checado
- **Onde:** `src/components/accessibility/SkipLinks.tsx:16` · skip link

**Como está hoje**

```
src/components/accessibility/SkipLinks.tsx:16-18 define os alvos "#main-content", "#main-nav", "#search-input"; o onClick (linhas 42-47) faz `document.querySelector(link.target)` e `(target as HTMLElement).focus?.()`. Montado em src/App.tsx:327 `<SkipLinks />`. Busca por id: "main-content" so existe em src/pages/Index.tsx:167 (`<div id="main-content" ... aria-label=...>` sem tabIndex, logo focus() nao faz nada); PageShell.tsx:134 tem `<main className="focus:outline-none" tabIndex={-1}>` SEM id, entao nas ~60 paginas com PageShell o link 1 nao encontra alvo; `id="search-input"` nao existe em nenhum .tsx (grep vazio); `id="main-nav"` so existe no AppSidebar.tsx:141 (desktop), no mobile o alvo some.
```

**Proposta.** 1) Dar `id="main-content"` + `tabIndex={-1}` ao unico <main> (PageShell e Index) e garantir que o skip link foque nele. 2) Dar `id="search-input"` ao botao/campo de busca do DashboardHeader (e ao trigger do MobileDrawer) ou remover o link se nao houver busca na tela. 3) No mobile, trocar o alvo "#main-nav" por "#mobile-nav" (o <nav> do MobileBottomNav) e esconder links cujo alvo nao existe no DOM (filtrar com querySelector antes de renderizar). Caso de borda: pagina publica (/auth, /verificar) so deve mostrar o link de conteudo. Teste: Tab na primeira vez em /loja deve mostrar 'Ir para conteudo principal' e Enter leva o foco ao <main>.

AJUSTE DA REVISAO: Diagnóstico aprovado; o impacto está inflado e o snippet de código proposto está errado.

1) Impacto: "alto" não se sustenta. O exemplo_pratico ("passa por ~40 itens da sidebar a cada página" em /loja) é falso: AppSidebar só é renderizada em src/pages/Index.tsx e src/pages/PersonalStats.tsx; em /loja (PageShell) não há sidebar para atravessar — o header da PageShell tem poucos controles (DesktopBackButton + breadcrumbs). O ganho real de Tabs concentra-se em / (dashboard, sidebar + DashboardHeader) e no mobile (bottom nav). Continua sendo falha objetiva de WCAG 2.4.1 nível A com 3 links mortos, então vale corrigir — impacto medio.

2) Erro técnico no snippet: `const visible = links.filter(l => document.querySelector(l.target))` calculado no render NÃO funciona. SkipLinks é `memo` (SkipLinks.tsx:24) e está montado em src/App.tsx:327 ACIMA de `<AnimatedRoutes />` (App.tsx:334) e dentro de `<Suspense>`: no primeiro render o DOM da rota ainda não existe, o filtro retorna lista vazia e, sem state nem `useLocation`, não reexecuta a cada navegação — resultado: zero skip links na tela. Correção: ou (a) não filtrar no render e só decidir no clique/focus (`onFocus` do primeiro link ou no `onClick`, com fallback silencioso se o alvo não existir), ou (b) calcular em `useState` + `useEffect` dependente de `useLocation().pathname`, com um pequeno atraso compatível com o `setTimeout` de 100ms de PageTransition.tsx:92. O mais simples e sem risco é (a): manter os 3 links renderizados, mas no clique usar `const t = document.querySelector<HTMLElement>(link.target); if (!t) return;` e trocar o alvo da busca/nav para IDs que passem a existir.

3) Efeito colateral não previsto, precisa ir na PR: ao dar `id="main-content"` ao `<main>` da PageShell.tsx:134, o efeito hoje morto de src/components/PageTransition.tsx:93-96 passa a rodar em TODAS as rotas (App.tsx:223+ embrulha cada rota em PageTransition, e PageShell:148 embrulha de novo), movendo o foco para o `<main>` 100ms depois de cada troca de rota. É comportamento aceitável em SPA (anuncia a nova página), mas é mudança de comportamento em ~60 páginas e precisa ser declarada e verificada; `focus:outline-none` no `<main>` deixa esse foco invisível, então use `focus-visible:outline-none` ou deixe o outline do `.focus-visible-enabled` (accessibility.css:41-44) aparecer. Não há conflito com Radix (os links são âncoras fora de portal e o efeito só dispara em mudança de pathname) nem com autoFocus de página (o único autoFocus relevante, src/pages/Profile.tsx:176, é condicional a `editingName`, não ao mount).

4) Ajuste no escopo do item 2 da proposta: não existe campo de busca persistente em nenhuma tela — GlobalSearch (DashboardHeader.tsx:200) é dialog e só na Index. Em vez de inventar `id="search-input"` em 60 páginas, remova o link "Ir para busca" do default e mantenha-o apenas onde há busca (ex.: passando `links` custom na Index, apontando para o trigger do GlobalSearch). Mesma lógica para "Ir para navegação": dê `id="mobile-nav"` ao `<nav>` de MobileBottomNav.tsx:166 e mantenha `#main-nav` (AppSidebar.tsx:141), escolhendo o alvo por `useIsMobile()` em vez de renderizar um link morto.

5) Aceite proposto é bom, mas o teste vitest "percorre links e assert querySelector != null" só passa se o teste montar a rota real (App + PageShell); num render isolado de SkipLinks ele sempre falha. Teste o handler: montar PageShell com um `<main id="main-content" tabIndex={-1}>`, clicar no link e checar `document.activeElement`.

**Exemplo prático.**

Colaboradora com teclado abre /loja, aperta Tab: hoje aparece o link 'Ir para conteudo principal', Enter nao move nada e ela passa por ~40 itens da sidebar a cada pagina. Depois: Enter move o foco direto para o <main> da Loja.

// SkipLinks.tsx
const visible = links.filter(l => document.querySelector(l.target));
onClick={(e) => { e.preventDefault(); const t = document.querySelector<HTMLElement>(link.target); if (!t) return; if (!t.hasAttribute('tabindex')) t.setAttribute('tabindex','-1'); t.focus(); t.scrollIntoView({block:'start'}); }}
// PageShell.tsx:134
<main id="main-content" tabIndex={-1} className="focus:outline-none">

**Benefícios.** Usuario de teclado e leitor de tela economiza dezenas de Tab por pagina (WCAG 2.4.1, nivel A, hoje reprovado em pratica). Reduz risco de reclamacao de acessibilidade no RH/juridico; nenhum custo de produto.

**Referência.** WCAG 2.2 criterio 2.4.1 Bypass Blocks (nivel A): https://www.w3.org/WAI/WCAG22/Understanding/bypass-blocks.html ; web.dev Skip links: https://web.dev/learn/accessibility/more-html#skip-links

**Aceite.** Em /loja, /goals e / (desktop e mobile): Tab -> Enter no 1o link coloca document.activeElement no <main id=main-content>; nenhum skip link aponta para id inexistente (teste vitest que percorre links e assert querySelector != null).

<details><summary>Checagem do estado atual</summary>

Todas as afirmações centrais da proposta conferem com o HEAD, e o quadro real é até pior do que ela descreve.
(1) Alvos: src/components/accessibility/SkipLinks.tsx:16-18 — `{ id: "skip-main", ... target: "#main-content" }`, `"#main-nav"`, `"#search-input"`; o handler está em 42-49 (a proposta diz 42-47): `const target = document.querySelector(link.target); if (target) { target.scrollIntoView({ behavior: "smooth" }); (target as HTMLElement).focus?.(); }`.
(2) Montagem: src/App.tsx:327 `<SkipLinks />`, acima de `<AnimatedRoutes />` (App.tsx:333-334).
(3) `#main-content`: grep em src/ retorna só src/pages/Index.tsx:167 `<div id="main-content" className={...} aria-label="Dashboard principal">` — sem tabIndex, logo `focus()` não move foco — e stories. src/components/navigation/PageShell.tsx:134 `<main className="focus:outline-none" tabIndex={-1}>` SEM id; 60 arquivos em src/pages importam PageShell (ex.: src/pages/Shop.tsx:17,62), então em /loja o link 1 não acha alvo. Confirmado.
(4) `#search-input`: não existe em nenhum .tsx (só a string em SkipLinks.tsx:18 e story). A busca real é src/components/GlobalSearch.tsx:155 `<CommandInput placeholder="Buscar trilhas, quests, usuários..." ...>` dentro de dialog, renderizada só por src/components/dashboard/DashboardHeader.tsx:200, que só aparece na Index (Index.tsx:168). Em /loja não há busca nenhuma na tela.
(5) `#main-nav`: só src/components/AppSidebar.tsx:141 `id="main-nav"`, e AppSidebar é importado APENAS em src/pages/Index.tsx e src/pages/PersonalStats.tsx — ou seja, o alvo falta nas ~60 páginas PageShell também no desktop, não só no mobile (a proposta subestima). O `<nav>` do MobileBottomNav (src/components/mobile/MobileBottomNav.tsx:166) não tem id algum (grep de `id=` no arquivo: nada), e ele é global via src/App.tsx:189-207 `MobileGlobalComponents`.
(6) Não está resolvido em outro lugar: src/components/PageTransition.tsx:93-96 já tem `const mainContent = document.getElementById("main-content"); if (mainContent) { mainContent.focus({ preventScroll: true }); }` em efeito por `location.pathname` — mas esse código está MORTO hoje (em PageShell não existe o id; na Index o div não tem tabIndex). src/styles/accessibility.css:55 `.skip-links a:focus` só cuida do visual (clip/height), não do alvo. Nada no Radix/shadcn resolve skip link.

</details>

### 128. Formularios de login/cadastro: label associada ao input, autocomplete e aria-invalid

- **Impacto:** medio · **Esforço:** S · **Checagem:** checado
- **Onde:** `src/components/auth/AuthFormContent.tsx:110` · formulario de entrada

**Como está hoje**

```
src/components/auth/AuthFormContent.tsx:110 `<label className="text-sm font-medium text-muted-foreground mb-2 block">Senha</label>` seguido do <input> (linhas 113-117) sem id, sem autoComplete e sem aria-describedby; o campo generico em :206 repete o padrao (`<label ...>{label}</label>` + `<input type={type} ... placeholder=...>` sem htmlFor/id). So ha `role="alert"` nas mensagens de erro (:133 e :221) mas sem ligar ao input (sem aria-invalid / aria-describedby). TwoFactorVerify.tsx:61-66 usa <InputOTP maxLength={6}> sem aria-label (apenas CardDescription acima).
```

**Proposta.** Usar useId() em cada campo: `<label htmlFor={id}>`, `<input id={id} name autoComplete=...>` com autoComplete='email'/'username' no email, 'current-password' no login e 'new-password' no cadastro; quando houver erro: aria-invalid=true e aria-describedby=`${id}-err` apontando para o <p role=alert id=`${id}-err`>. Botao mostrar senha: aria-pressed alem do aria-label (:128). OTP: aria-label='Codigo de 6 digitos' e autoComplete='one-time-code' inputMode='numeric'. Borda: nao usar placeholder como unica pista (placeholders '••••••••' hoje sao o nome acessivel de fallback). Mover foco para o 1o campo invalido no submit com erro.

AJUSTE DA REVISAO: Impacto rebaixado de alto para medio: é falha real de WCAG 3.3.2 (A) e 1.3.5 (AA) na porta de entrada, mas os campos NÃO são anônimos — o `placeholder` ("seu@email.com", "••••••••") serve de nome acessível de fallback, e `type="email"`/`type="password"` já acionam a heurística da maioria dos gerenciadores de senha. O ganho é confiabilidade (nome correto anunciado, autofill determinístico, erro ligado ao campo), não desbloqueio de login. O benefício "menos suporte 'não consigo entrar'" é especulação sem dado — não use como justificativa.

Correções técnicas na proposta:
1) Remova o item do OTP `autoComplete='one-time-code'` + `inputMode='numeric'`: já é default da lib `input-otp` (`node_modules/input-otp/dist/index.js`, `autoComplete:i.autoComplete||"one-time-code"` e `inputMode:x="numeric"`). Sobra apenas `aria-label="Código de 6 dígitos"` no `<InputOTP>` em `TwoFactorVerify.tsx:60`.
2) Troque o aceite: axe não reprova placeholder (regra `label` do axe-core aceita placeholder como nome), e `tests/e2e/smoke.spec.ts:101` aceita placeholder explicitamente — o gate está verde hoje e continuaria verde sem o fix. Aceite correto: teste vitest + @testing-library com `getByLabelText(/senha/i)` e `getByLabelText(/email/i)` em `AuthFormContent`, mais assert de `autocomplete` e de `aria-invalid`/`aria-describedby` no estado de erro. Se quiser gate de verdade, endureça `smoke.spec.ts:101` para exigir `el.labels?.length || aria-label` (sem placeholder) — aí o teste vira regressão real.
3) Não use `useId()` à mão quando o repo já tem a fiação pronta: `src/components/ui/form.tsx:49-51,64,81,92-94,121` (shadcn `FormField`/`FormLabel`/`FormControl`/`FormMessage`) já gera `htmlFor`/`id`/`aria-describedby`/`aria-invalid`/`role="alert"`, e é o padrão usado em `ForgotPassword.tsx:131-145` e `ResetPassword.tsx:285,321`. Porém `Auth.tsx` valida com Zod em estado manual (`Auth.tsx:117-134`, `errors`), não com react-hook-form — migrar para `Form` seria reescrita, contra diff mínimo. Então: mantenha `useId()` em `AuthFormContent.tsx` (3 campos + `InputField` ganhando props `autoComplete`/`error`/`name`), e não toque em `form.tsx`.
4) Tire `aria-pressed` do botão olho (:124-131): o `aria-label` já é dinâmico ("Ocultar senha"/"Mostrar senha"); somar `aria-pressed` faz o leitor anunciar estado duas vezes, de forma contraditória. Escolha um — o dinâmico atual já está correto.
5) "Mover foco para o 1º campo inválido no submit" é válido (`Auth.tsx:137-139` faz `if (!validateForm()) return;` sem foco nem toast), mas é item separado: exige ref/foco no pai, não cabe no "S" dos atributos. Se entrar, declare como esforço próprio.
6) Mantenha os placeholders. Removê-los sem antes ter label associado derruba o único nome acessível e piora o estado intermediário; depois do `htmlFor` eles ficam como dica secundária, o que é aceitável.
7) Bug extra no mesmo arquivo, mesmo escopo, aproveite: `Auth.tsx:130` grava `newErrors.displayName`, mas `AuthFormContent.tsx:88-97` renderiza o campo "Nome de exibição" sem `error={errors.displayName}` — o erro de nome no cadastro nunca aparece na tela. Uma linha, e é o único defeito funcional (não só de a11y) encontrado aqui.

**Exemplo prático.**

Tela /auth: leitor de tela anuncia hoje 'caixa de edicao, seu@email.com' (so o placeholder); depois 'Email, caixa de edicao, obrigatorio'. Gerenciador de senhas preenche com 1 toque porque reconhece current-password. Em erro de senha: 'Senha, invalido, A senha precisa ...'.

const id=useId();
<label htmlFor={id}>Senha</label>
<input id={id} autoComplete="current-password" aria-invalid={!!errors.password} aria-describedby={errors.password?`${id}-err`:undefined} />
{errors.password && <p id={`${id}-err`} role="alert">{errors.password}</p>}

**Benefícios.** Login e a porta de entrada de todos os perfis; hoje leitor de tela e autofill de senha degradam. Menos suporte 'nao consigo entrar' e menos abandono na primeira sessao (colaborador mobile com gerenciador de senhas).

**Referência.** WCAG 2.2 3.3.2 Labels or Instructions e 1.3.5 Identify Input Purpose: https://www.w3.org/WAI/WCAG22/Understanding/identify-input-purpose.html ; NN/g Placeholders in Form Fields Are Harmful: https://www.nngroup.com/articles/form-design-placeholders/

**Aceite.** axe/Testing Library: getByLabelText('Senha') e getByLabelText('Email') funcionam em Auth; inputs tem autocomplete correto; erro de validacao seta aria-invalid e aria-describedby valido.

<details><summary>Checagem do estado atual</summary>

Conferido linha a linha no HEAD (commit b214547, não 6bde6fc):

1) `src/components/auth/AuthFormContent.tsx:110` — `<label className="text-sm font-medium text-muted-foreground mb-2 block">Senha</label>` é irmão do input, sem `htmlFor`. O `<input>` em :113-117 tem só `type`, `value`, `onChange`, `placeholder="••••••••"`, `className` — sem `id`, `name`, `autoComplete`, `aria-invalid`, `aria-describedby`. Confirmado.
2) Campo genérico `InputField` em :206 `<label ...>{label}</label>` + :209-219 `<input type={type} value placeholder className>` — mesmo padrão, sem `htmlFor`/`id`/`autoComplete`. É o que renderiza Email (:99-107) e Nome de exibição (:88-97). Confirmado.
3) Mensagens de erro em :133 e :221 têm `role="alert"` sem `id` e sem ligação ao input. Confirmado.
4) Caminho até produção existe: `src/pages/Auth.tsx:18` importa e :277 renderiza `<AuthFormContent .../>`; é a tela `/auth` que o gate de CI visita (`tests/e2e/smoke.spec.ts:95-103`).
5) Nenhum `aria-invalid` em todo `src/components/auth/` nem em `src/pages/Auth.tsx` (grep vazio). Nenhum `autoComplete` em `src/pages/Auth.tsx` nem em `AuthFormContent.tsx` (grep só acha `ForgotPassword.tsx:138`, `ResetPassword.tsx:285,321`, `PasskeyLogin.tsx:70`).
6) `TwoFactorVerify.tsx:60-65` — `<InputOTP maxLength={6} value={code} onChange={handleCodeComplete} disabled={isLoading}>`, sem `aria-label`; o único texto é `CardDescription` em :53-55. Confirmado quanto ao aria-label.

Duas sub-afirmações da proposta estão ERRADAS:
- OTP já resolvido pela lib: `node_modules/input-otp/dist/index.js` traz `autoComplete:i.autoComplete||"one-time-code"` e `inputMode:x="numeric"` como default do `OTPInput`, e `src/components/ui/input-otp.tsx:7-15` repassa props sem sobrescrever. Logo `autoComplete='one-time-code'` + `inputMode='numeric'` no OTP são no-op.
- O aceite por axe não pega isso: `placeholder` conta como nome acessível para a regra `label` do axe-core, e o próprio gate do repo aceita placeholder (`tests/e2e/smoke.spec.ts:101`: `!!(el.labels?.length || el.getAttribute('aria-label') || el.placeholder)`) — hoje passa verde. O aceite válido é Testing Library (`getByLabelText`), não axe.

Não quebra nada: `tests/auth-flow.spec.ts:21,24` seleciona por `input[type="email"]` / `input[type="password"]`, indiferente a id/label; `tests/e2e/smoke.spec.ts:101` continua passando com label real. Nenhum atalho/rota envolvido (`AuthFormContent` não registra rota nem handler de teclado). Radix não entra no caminho hoje (os inputs são `<input>` cru; `src/components/ui/label.tsx` usa `@radix-ui/react-label`, mas não é importado aqui).

</details>

### 129. Transformar o sheet 'Mais' do bottom nav em dialogo acessivel (Esc, foco, botao Fechar)

- **Impacto:** medio · **Esforço:** S · **Checagem:** checado
- **Onde:** `src/components/mobile/MobileBottomNav.tsx:73` · foco preso e retorno de foco

**Como está hoje**

```
src/components/mobile/MobileBottomNav.tsx:73-100: o menu e `<motion.div ... className="fixed bottom-0 ... touch-none" drag="y">` sem role="dialog", sem aria-modal, sem aria-label, sem handler de Escape, sem mover foco ao abrir e sem restaurar ao fechar; so fecha por clique no fundo (:80-81 `onClick={() => setShowMore(false)}` num div) ou arrastando (:93-97). Nao ha botao Fechar. Enquanto aberto, o <nav> principal recebe so `pointer-events-none translate-y-full` (:170), continua focavel por Tab. Botao 'Mais opcoes' (:243-244) tem aria-expanded mas sem aria-controls/aria-haspopup. O componente FocusTrap (accessibility/FocusTrap.tsx:27) nao e usado em lugar nenhum (grep `<FocusTrap` vazio).
```

**Proposta.** Reaproveitar o Drawer (vaul) que o projeto ja tem em src/components/ui/drawer.tsx e que o MobileDrawer usa (MobileDrawer.tsx:52), que ja entrega role=dialog, trap de foco, Esc, retorno de foco ao gatilho e arrastar-para-fechar; adicionar DrawerTitle 'Menu rapido' (sr-only se preciso) e um botao Fechar visivel (alternativa ao arrasto, WCAG 2.5.7). Marcar o <nav> com inert/aria-hidden enquanto aberto. Itens do grid viram <Link>. Borda: fechar ao navegar (ja existe efeito em :46-48), nao perder o gesto de arrastar no touch, e devolver foco ao botao 'Mais opcoes'.

AJUSTE DA REVISAO: 1) Beneficio esta errado: "Loja" NAO esta no sheet — moreNavItems (MobileBottomNav.tsx:22-31) tem /quiz, /estatisticas, /feed, /profile, /conquistas, /announcements, /admin, /surveys, sem /loja. E nao e o unico caminho no celular: /quiz, /estatisticas, /conquistas, /announcements, /admin, /surveys e tambem /loja estao em src/components/MobileDrawer.tsx:65-95, aberto pelo botao `aria-label="Abrir menu"` de src/components/MobileHeader.tsx:58-62, renderizado por src/components/navigation/PageShell.tsx:85 em 60 paginas — e esse drawer JA e acessivel (vaul -> @radix-ui/react-dialog). /profile ainda sai de MobileHeader.tsx:82-84. Exclusivo do sheet so /feed (grep `"/feed"`: MobileBottomNav.tsx:25, GlobalBreadcrumbs.tsx:72, useKeyboardShortcuts.ts:34). Reescreva o beneficio como: unico acesso mobile ao Feed Social + remocao de armadilha de foco num overlay global.
2) "Remove ~90 linhas" infla: so o bloco overlay+drag (:76-104, ~29 linhas) sai; grid, animacoes e isActive permanecem. Por isso esforco S, nao M.
3) Nao faca "inert/aria-hidden no <nav>": vaul 1.1.2 depende de @radix-ui/react-dialog ^1.1.1 (node_modules/vaul/package.json) e o Radix ja aplica aria-hidden/pointer-events no conteudo externo. Mantenha `showMore && "pointer-events-none translate-y-full"` (:170) apenas pelo efeito visual de descer a barra.
4) DrawerTitle sem sr-only: ja existe o h3 visivel "Menu rapido" (:108) + subtitulo (:109) — troque o h3 por DrawerTitle e o p por DrawerDescription; nao duplique texto escondido.
5) Nao troque o item por `<Link>` puro: perde `haptic.buttonPress()` (:51 em handleNavClick). Use `<DrawerClose asChild><Link to={...} onClick={() => haptic.buttonPress()}>`.
6) Remova a alca propria (:102-104): src/components/ui/drawer.tsx:39 ja renderiza `<div className="mx-auto mt-4 h-2 w-[100px] rounded-full bg-muted" />` dentro do DrawerContent — senao ficam duas.
7) WCAG 2.5.7 nao esta violado hoje (clicar no fundo, :81, ja e alternativa de ponteiro unico ao arraste). O botao Fechar e melhoria de descoberta, nao conformidade — nao use 2.5.7 como justificativa.
8) Sem risco de rota ou atalho: todas as 8 rotas existem (src/App.tsx:231 /profile, :241 /feed, :268 /quiz) e o Escape de useKeyboardShortcuts.ts:90 nao conflita com o Esc do Radix. Nao ha teste atual de MobileBottomNav, entao o teste de role=dialog e adicao limpa.

**Exemplo prático.**

Colaboradora com TalkBack no celular toca 'Mais opcoes': hoje o foco continua na barra escondida e ela precisa tocar no fundo escuro (que o leitor nem anuncia) para sair; depois o TalkBack le 'Menu rapido, dialogo', o gesto Voltar/Esc fecha e o foco volta ao botao.

<Drawer open={showMore} onOpenChange={setShowMore}>
 <DrawerContent><DrawerHeader><DrawerTitle>Menu rapido</DrawerTitle></DrawerHeader>
  <div className="grid grid-cols-4 gap-2.5">{moreNavItems.map(i=> <DrawerClose asChild key={i.path}><Link to={i.path} aria-current={isActive(i.path)?'page':undefined}>...</Link></DrawerClose>)}</div>
 </DrawerContent></Drawer>

**Benefícios.** Esse e o unico caminho para Loja/Quiz/Feed/Perfil no celular (a barra tem 4 destinos); usuario de leitor de tela, switch control ou teclado externo hoje nao consegue sair do menu de forma previsivel. Remove codigo de gesto proprio (~90 linhas).

**Referência.** WAI-ARIA APG Modal Dialog: https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/ ; WCAG 2.2 2.5.7 Dragging Movements: https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html ; Material Design 3 Bottom sheets accessibility: https://m3.material.io/components/bottom-sheets/accessibility

**Aceite.** No mobile: abrir 'Mais' coloca foco dentro do sheet; Tab nao escapa; Esc/botao Fechar fecham e devolvem foco ao botao; o <nav> da barra fica inert enquanto aberto; teste Testing Library cobrindo role=dialog.

<details><summary>Checagem do estado atual</summary>

Confere. src/components/mobile/MobileBottomNav.tsx:83-100 e o sheet e um `<motion.div ... drag="y" ... className="fixed bottom-0 left-0 right-0 z-50 bg-card rounded-t-[28px] shadow-2xl touch-none">` sem role/aria-modal/aria-labelledby, sem Escape e sem foco; fundo e um div com `onClick={() => setShowMore(false)}` (:81); arraste fecha em :93-97; nao ha botao Fechar; o `<nav>` so recebe `showMore && "pointer-events-none translate-y-full"` (:170), seguindo tabulavel; botao em :243-244 tem `aria-label="Mais opcoes"` + `aria-expanded={showMore}` sem aria-controls/aria-haspopup; FocusTrap existe em src/components/accessibility/FocusTrap.tsx:27, e exportado em src/components/accessibility/index.ts:3 e nao e consumido em nenhum lugar. Escape global nao cobre: src/hooks/useKeyboardShortcuts.ts:90 so faz `setShowHelp(false); setGPressed(false)`. Unica imprecisao: ja existe titulo visivel `<h3 ...>Menu rapido</h3>` em :108, logo nao precisa de sr-only. O componente e alcancavel: src/App.tsx:201 (`{!hideBottomNav && <MobileBottomNav />}` dentro de MobileGlobalComponents, so com isMobile), src/components/mobile/MobilePageLayout.tsx:198 e src/pages/Index.tsx:217.

</details>

### 130. Unificar o atalho Ctrl/Cmd+K: hoje dois dialogos abrem juntos na Home

- **Impacto:** medio · **Esforço:** S · **Checagem:** checado
- **Onde:** `src/components/GlobalSearch.tsx:58` · navegacao por teclado (busca)

**Como está hoje**

```
Dois listeners para o mesmo atalho: src/components/GlobalSearch.tsx:58 `if (e.key === "k" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); setOpen((o) => !o); }` e src/components/CommandPalette.tsx:69-73 (identico, `setOpen((open) => !open)`). CommandPalette e global (App.tsx:~329, `<CommandPalette />`); GlobalSearch esta montado em DashboardHeader.tsx:200 (Home) e MobileDrawer.tsx:239, entao em / ambos escutam. Alem disso o trigger e `<div onClick={() => setOpen(true)}>{trigger}</div>` (GlobalSearch.tsx:137), nao focavel, e o botao padrao e `hidden sm:flex` (:143) sem alternativa por teclado fora do Ctrl+K. Resultados de busca levam a rotas inexistentes: GlobalSearch.tsx:80 e :123-124 usam "/shop" e "/achievements", mas as rotas reais sao "/loja" e "/conquistas" (App.tsx:~243 e ~242) - cai em NotFound.
```

**Proposta.** Manter um unico dono do atalho (CommandPalette, que ja e global) e transformar GlobalSearch no mesmo dialog ou removar seu listener de teclado; abrir um so componente com abas 'Ir para / Buscar'. Trigger: trocar o <div onClick> por <button>/asChild para que o gatilho passado receba foco e Enter. Corrigir rotas (/loja, /conquistas) lendo a lista de uma unica constante de rotas (src/lib/routes) compartilhada com a sidebar e o breadcrumb. Borda: Ctrl+K dentro de input de texto/editor ainda deve abrir (tem preventDefault), 'f' (:60) nao pode disparar quando o foco esta em input do dialog.

AJUSTE DA REVISAO: A proposta está certa no diagnóstico central, mas erra em 3 pontos e perde o achado mais grave.

1) ERRADO — "sem alternativa por teclado fora do Ctrl+K". src/components/dashboard/DashboardHeader.tsx:199 renderiza `<CommandTrigger variant="compact" />` ao lado do GlobalSearch, e é um `<motion.button>` real com `aria-label="Abrir paleta de comandos"` (src/components/ui/command-trigger.tsx:40-52). No mobile, MobileDrawer.tsx:240-247 passa um `<motion.button>` como `trigger`, focável, cujo Enter borbulha para o `onClick` do div. O `<div onClick>` de :137 é feio, mas não deixa ninguém sem teclado — esse argumento sai do impacto.

2) JÁ RESOLVIDO — a borda do "f". GlobalSearch.tsx:60 já guarda `document.activeElement?.tagName !== "INPUT"`, e o `CommandInput` do cmdk é um `<input>`. Nada a fazer.

3) ACHADO QUE FALTA, maior que o Ctrl+K físico: o atalho é disparado por *clique*. src/components/ui/command-trigger.tsx:29-36 faz `document.dispatchEvent(new KeyboardEvent("keydown", {key:"k", metaKey:isMac, ctrlKey:!isMac, bubbles:true}))` — mesma coisa em :182-188 no `FloatingCommandHint`, que é global (src/App.tsx:330). Ou seja: clicar no botão de busca do header da Home, ou na dica flutuante, abre os DOIS diálogos sem ninguém tocar o teclado. Isso reforça que o dono do atalho deve ser o CommandPalette e que o listener a remover é o do GlobalSearch (:57-65) — se fosse o inverso, os eventos sintéticos continuariam atingindo os dois.

4) CORTAR da proposta: criar `src/lib/routes` compartilhado com sidebar e breadcrumb. Esse arquivo não existe (`ls src/lib` sem nada de rotas) e cruzar sidebar+breadcrumb+89 rotas é churn fora da causa raiz. O fix mínimo é: remover o bloco do listener em GlobalSearch.tsx:57-65 (mantendo o reset de estado dos outros useEffect), trocar 4 strings — `"/shop"`→`"/loja"` e `"/achievements"`→`"/conquistas"` em :80, :123 e :124 — e, no header da Home, deixar um só ponto de entrada (CommandTrigger ou GlobalSearch, não os dois em :199-200). Sem abas "Ir para / Buscar", sem prop `defaultTab`.

5) LIMPEZA que a proposta deveria incluir, porque o fix a torna óbvia: CommandPalette.tsx:139 e :140 fazem `document.querySelector('[data-search-trigger]')?.click()` e `[data-notifications-trigger]`, e esses atributos não existem em nenhum lugar do src (grep só acha as duas próprias linhas) — as ações "Buscar..." e "Notificações" da paleta não fazem nada hoje.

6) ESCOPO/IMPACTO menor que "alto". DashboardHeader só é usado em src/pages/Index.tsx:169, isto é, rota `/`. E o GlobalSearch do drawer vive dentro de `<DrawerContent>` (MobileDrawer.tsx:111-112), que o vaul desmonta quando fechado — o listener duplicado só existe com o drawer aberto. Então, de 89 rotas, a colisão ocorre em `/` no desktop e no drawer aberto (PageShell.tsx:85 monta o MobileHeader no mobile). O 404 de `/shop` e `/conquistas` também só é alcançável desses dois lugares. Impacto = médio (bug funcional real de 404 na Home + foco duplicado numa rota), não alto.

7) ACEITE: "Esc devolve foco ao gatilho" já é comportamento nativo do Radix Dialog, não precisa de código. Mantenha o resto do aceite (1 `[role=dialog]` em `/`, teste cruzando os destinos com as rotas de App.tsx) e acrescente: clicar no CommandTrigger do header e no FloatingCommandHint também abre exatamente 1 diálogo.

8) NÃO QUEBRA: remover o listener do GlobalSearch não afeta rota, Radix nem `src/hooks/useKeyboardShortcuts.ts` (não registra Ctrl+K). O `Escape` com filtros ativos (GlobalSearch.tsx:61, com `stopPropagation`) continua válido dentro do componente que sobrar.

**Exemplo prático.**

Gestor desktop em / aperta Ctrl+K: hoje abrem a paleta global e a busca de trilhas sobrepostas, foco brigando entre dois <input>, Esc fecha so um. Depois abre uma unica caixa; ao escolher 'Loja de Recompensas' vai para /loja em vez da tela 404.

// remover de GlobalSearch.tsx:58
// CommandPalette recebe prop `defaultTab` e GlobalSearch vira apenas <CommandTrigger onClick={openPalette}/>

**Benefícios.** Elimina caos de foco para usuarios de teclado, que sao os mais produtivos do admin; corrige 2 links quebrados de busca (colaborador clica 'Loja' e ve 404).

**Referência.** WAI-ARIA APG Combobox/Dialog (foco unico): https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/ ; WCAG 2.2 2.4.3 Focus Order: https://www.w3.org/WAI/WCAG22/Understanding/focus-order.html

**Aceite.** Em /, Ctrl+K abre exatamente 1 [role=dialog]; Esc fecha e devolve foco ao gatilho; nenhum caminho de GlobalSearch/CommandPalette aponta para rota ausente em App.tsx (teste que cruza as rotas).

<details><summary>Checagem do estado atual</summary>

Núcleo da proposta confere no HEAD atual (b214547, não 6bde6fc): dois listeners do mesmo atalho, ambos lidos agora. src/components/GlobalSearch.tsx:58 `if (e.key === "k" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); setOpen((o) => !o); }` e src/components/CommandPalette.tsx:69 `if (e.key === "k" && (e.metaKey || e.ctrlKey)) {` + `setOpen((open) => !open);`. Grep em todo src confirma que são os dois únicos listeners de Ctrl/Cmd+K. CommandPalette é global (src/App.tsx:329 `<CommandPalette />`, fora de `<AnimatedRoutes />`); GlobalSearch está em src/components/dashboard/DashboardHeader.tsx:200 `<GlobalSearch />` e src/components/MobileDrawer.tsx:239. Ambos usam o mesmo `CommandDialog` = Radix `Dialog`+`DialogContent` (src/components/ui/command.tsx:28-29), logo dois modais com dois focus traps abrem juntos. Rotas quebradas confirmadas: GlobalSearch.tsx:80 `shop: "/shop", achievements: "/achievements"` e :123-124 `route: "/shop"` / `route: "/achievements"`; em src/App.tsx só existem `path="/conquistas"` (:242) e `path="/loja"` (:244), sem redirect, e há catch-all `path="*" element={<NotFound />}` (:311). CommandPalette já navega certo (`handleNavigate("/loja")` :137, `handleNavigate("/conquistas")` :103). Trigger não focável confere: GlobalSearch.tsx:137 `<div onClick={() => setOpen(true)}>{trigger}</div>`; botão padrão `hidden sm:flex` em :143.

</details>

### 131. Tour de onboarding: nao sequestrar Enter/setas, dar role=dialog e devolver o foco

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/components/onboarding/TourSpotlight.tsx:132` · foco e teclado em overlay

**Como está hoje**

```
src/components/onboarding/TourSpotlight.tsx:132-153: listener global `document.addEventListener("keydown", ...)` que em `Enter`/`ArrowRight` chama nextStep() (:142-144) e em `Escape` skipTour() (:138), SEM checar e.target - Enter num botao/link/input fora do card avanca o tour e pressiona o botao ao mesmo tempo. O card (:228 `<motion.div className="fixed z-[9999] w-80 ...">`) nao tem role="dialog"/aria-labelledby (titulo e um <h3> em :239), o foco nao e movido para ele nem restaurado, e o botao fechar (:244-251, `<Button variant="ghost" size="icon" ...><X/></Button>`) nao tem aria-label. O overlay de destaque e `pointer-events-none` (:165).
```

**Proposta.** Dar role="dialog" aria-labelledby=<id do h3> aria-describedby=<id do conteudo> ao card, mover o foco ao botao 'Proximo' ao abrir cada passo e restaurar ao elemento anterior ao encerrar. So tratar Enter/Setas quando document.activeElement esta dentro do card; Escape continua global. Botao fechar com aria-label='Pular tour'. Anunciar 'Passo 2 de 5' via aria-live ja que o span :241 troca de texto. Borda: se o alvo destacado sai da tela (scroll), nao roubar foco do usuario; respeitar prefers-reduced-motion no spring (:230).

**Exemplo prático.**

Colaborador novo, 1o login: o tour abre; ele tabula ate um link 'Loja' no dashboard e aperta Enter - hoje navega E avanca o tour (ou so avanca e engole o Enter). Depois: Enter ativa o link; o tour so avanca com o botao 'Proximo' ou seta dentro do card.

const card = useRef<HTMLDivElement>(null);
if ((e.key==='Enter') && !card.current?.contains(document.activeElement)) return;

**Benefícios.** Primeira impressao do produto para quem navega por teclado/leitor de tela; evita a sensacao de 'o app pulou sozinho'. Mantem o onboarding (alavanca de ativacao) utilizavel por todos.

**Referência.** WAI-ARIA APG Dialog (Non-modal): https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/ ; WCAG 2.2 2.1.1 Keyboard e 2.4.3 Focus Order: https://www.w3.org/WAI/WCAG22/Understanding/keyboard.html

**Aceite.** Com o tour ativo, Enter em um link fora do card nao avanca o passo; leitor de tela anuncia 'dialogo, <titulo>'; ao terminar o foco volta ao elemento que o abriu (teste vitest com userEvent).

### 132. Respeitar movimento reduzido tambem nas animacoes do framer-motion (243 arquivos)

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/components/Providers.tsx:48` · reduced motion

**Como está hoje**

```
`reduce-motion` e `prefers-reduced-motion` so zeram animacao/transition CSS (src/styles/accessibility.css:4-11 e src/index.css:1112-1119). Nada configura o framer-motion: grep `MotionConfig` em src = 0 resultados enquanto 243 arquivos importam framer-motion; o unico uso de useReducedMotion e o PageTransition morto (components/PageTransition.tsx:5,74). O PageTransition ativo (navigation/PageTransition.tsx:21-26) anima `y: 10`, `filter: blur(4px)` e exit em TODA troca de rota, e MobileBottomNav usa spring/rotate/layoutId (MobileBottomNav.tsx:119-143, 188-196). Alem disso `html { scroll-behavior: smooth }` (index.css:149-151) nao e anulado pela media query do SO (so pela classe .reduce-motion).
```

**Proposta.** Envolver a app em `<MotionConfig reducedMotion="user">` (e `reducedMotion="always"` quando settings.reducedMotion do AccessibilityProvider for true) dentro de Providers, abaixo do AccessibilityProvider (Providers.tsx:43). No PageTransition ativo, quando reduzido usar so fade 0.1s sem y/blur. Adicionar `@media (prefers-reduced-motion: reduce){ html{scroll-behavior:auto} }` e trocar `window.scrollTo({behavior:'smooth'})` do ScrollToTopFAB por 'auto' quando reduzido. Borda: indicadores de progresso/carregamento devem continuar (nao zerar spinner, apenas trocar por estatico).

**Exemplo prático.**

Colaborador com vestibulopatia liga 'Reduzir movimento' no iPhone: hoje cada clique no bottom nav faz a pagina deslizar e desfocar; depois a troca e instantanea.

// Providers.tsx
const { settings } = useAccessibility();
<MotionConfig reducedMotion={settings.reducedMotion ? 'always' : 'user'}>{children}</MotionConfig>

**Benefícios.** Evita enjoo/desconforto em quem tem sensibilidade a movimento; respeita preferencia do SO em ~100% das telas com 1 mudanca central. Tambem melhora desempenho em aparelhos fracos.

**Referência.** WCAG 2.2 2.3.3 Animation from Interactions: https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html ; web.dev prefers-reduced-motion: https://web.dev/articles/prefers-reduced-motion ; Motion docs Accessibility: https://motion.dev/docs/react-accessibility

**Aceite.** Com prefers-reduced-motion: reduce emulado, navegar entre rotas nao aplica transform/blur (inspecao do style do wrapper) e scroll-behavior computado e auto; grep MotionConfig >=1.

### 133. Sidebar: grupos como disclosure (aria-expanded), tooltip em foco e landmarks sem duplicidade

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/components/sidebar/SidebarNavGroup.tsx:99` · leitor de tela e teclado na sidebar desktop

**Como está hoje**

```
SidebarNavGroup.tsx:99-118: o cabecalho do grupo e `<motion.button onClick={handleToggle}>` sem aria-expanded nem aria-controls (o estado so e visual, chevron rotaciona em :113). No modo recolhido o rotulo aparece so por `group-hover/sidebar-item:opacity-100` (:85) - nao ha `group-focus-within`/`focus-visible` (grep de 'focus' no arquivo = 0), entao usuario de teclado ve apenas icones (o leitor le o aria-label, mas o vidente por teclado nao). AppSidebar.tsx:139-148 aninha `<motion.aside id="main-nav" role="navigation" aria-label="Menu lateral principal">` e dentro `<nav aria-label="Navegacao principal">` (:156-159): dois landmarks de navegacao encadeados e o role sobrescreve 'complementary' do aside. `onToggle` e recebido e nunca usado (AppSidebar.tsx:131,136); o gatilho de recolher e o botao do DashboardHeader.tsx:88-90/160-162 rotulado 'Abrir menu'/'Abrir menu de navegacao' (Index.tsx:89-99 faz toggle no desktop), sem aria-expanded e com rotulos diferentes entre si.
```

**Proposta.** Cabecalho do grupo: aria-expanded={effectiveOpen} aria-controls={`grp-${slug}`} e o conteudo com id; nota: effectiveOpen forca aberto quando ha item ativo (:40), entao o botao nao consegue fechar - desabilitar com aria-disabled ou refletir com aria-expanded=true. Tooltip do modo recolhido: adicionar `group-focus-within/sidebar-item:opacity-100 group-focus-within/sidebar-item:visible` e role="tooltip"/aria-describedby (ou usar o Tooltip Radix ja existente). AppSidebar: trocar `<aside role="navigation">` por `<aside aria-label="Menu lateral">` contendo o unico <nav>. Botao de menu do header: aria-label unico 'Recolher/Expandir menu lateral' + aria-expanded no desktop e 'Abrir menu' so no mobile; usar o onToggle ou removê-lo.

**Exemplo prático.**

Admin em tela densa com sidebar recolhida navega por Tab: hoje ve so icones sem saber qual e qual; depois cada icone focado mostra o rotulo ('Check-ins 1:1'). Leitor de tela anuncia 'Competicao, botao, expandido'.

<button aria-expanded={isOpen} aria-controls={id} onClick={handleToggle}>...</button>
<div id={id} hidden={!isOpen}>...</div>

**Benefícios.** Usuarios de teclado/leitor entendem o estado da navegacao (40+ destinos agrupados) e deixam de ouvir 'navegacao' duas vezes; o admin em tela densa navega sem mouse.

**Referência.** WAI-ARIA APG Disclosure Navigation Menu: https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/examples/disclosure-navigation/ ; WCAG 2.2 1.4.13 Content on Hover or Focus: https://www.w3.org/WAI/WCAG22/Understanding/content-on-hover-or-focus.html

**Aceite.** Cabecalhos de grupo expõem aria-expanded correto; com foco em um icone da sidebar recolhida o tooltip fica visivel; axe nao reporta 'landmark-no-duplicate-*' nem nav aninhado; botao de menu tem nome unico e aria-expanded no desktop.

### 134. Um unico <main> por pagina (hoje ha main aninhado e a Home nem tem main)

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/components/navigation/PageShell.tsx:134` · landmarks e estrutura

**Como está hoje**

```
src/components/navigation/PageShell.tsx:134 renderiza `<main className="focus:outline-none" tabIndex={-1}>{children}</main>`, mas 12 paginas que usam <PageShell> tambem abrem seu proprio <main> dentro: AdminPanel.tsx:130, Announcements.tsx:17, Attendance.tsx:69, Checkins.tsx:75, ClimateSurveyAdmin.tsx:81, ClimateSurveys.tsx:133, Duels.tsx:89, EngagementReports.tsx:160, Feedback.tsx:94, ManagerDashboard.tsx:177 (+ PersonalStats.tsx:105 e Surveys.tsx:16) -> <main> dentro de <main>, landmark duplicado. A Home (Index.tsx:167) usa `<div id="main-content" aria-label="Dashboard principal">` sem role=main (e sem PageShell), e NotFound.tsx:15 e paginas publicas nao tem main. Tambem o tabIndex=-1 do <main> do PageShell nunca recebe foco programatico (nenhum codigo foca) e `ui/sidebar.tsx:274` define outro <main> (SidebarInset).
```

**Proposta.** Regra: so PageShell (e Index, NotFound, Auth) possui <main>. Nas 12 paginas listadas trocar o <main> interno por <div> (ou <section>). Index.tsx:167: `<main id="main-content" tabIndex={-1}>`. Adicionar um teste (vitest + jsdom) que renderiza as rotas principais e afirma `container.querySelectorAll('main').length === 1`, ou regra eslint `react/forbid-elements` para <main> fora de PageShell. Borda: paginas que usam MobilePageLayout (ContinuousEngagement, SocialFeed, Attendance) - verificar que o wrapper mobile nao adiciona outro main.

**Exemplo prático.**

Leitora de tela em /ponto (Attendance) ouve 'regiao principal' duas vezes e a navegacao por landmarks (tecla D / rotor) lista 2 'main'; depois lista 1 e o salto vai direto ao conteudo.

// Attendance.tsx:69
<div className="container mx-auto px-4 py-6 space-y-6 max-w-7xl pb-24">

**Benefícios.** Navegacao por landmarks previsivel em 12 telas de gestor/colaborador; base necessaria para o skip link e o foco pos-rota funcionarem (propostas 1 e 2).

**Referência.** WCAG 2.2 1.3.1 Info and Relationships / tecnica ARIA11: https://www.w3.org/WAI/WCAG22/Techniques/aria/ARIA11 ; web.dev Landmarks: https://web.dev/learn/accessibility/structure#landmarks

**Aceite.** Teste/axe nas 14 rotas: exatamente 1 elemento main por pagina (regra axe landmark-no-duplicate-main e landmark-one-main verdes).

### 135. Titulo da aba (document.title) automatico a partir do `title` do PageShell

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/components/navigation/PageShell.tsx:50` · titulo da pagina

**Como está hoje**

```
PageShell recebe `title` (PageShell.tsx:50) e o usa so no <h1> (:111) e no MobileHeader (:85); nao define document.title. SEOHead.tsx:64 faz `document.title = fullTitle` mas so 44 paginas usam <SEOHead> (grep) e 7+ definem document.title na mao (CampaignHistory.tsx:56, SalesCampaigns.tsx:31, ApiKeysAdmin.tsx:43, WebhooksAdmin.tsx:68 ...). Resultado: 33 paginas sem nenhum dos dois (grep `SEOHead\|document.title` ausente), p.ex. ActionPlans, AuditLogs, Checkins, ClimateDiagnostics, ContinuousEngagement, EngagementReports, Pdi, QuestBuilder, TrailDetail, ShopAdmin. ThemeInjector.tsx:32 ainda sobrescreve com `document.title = org.name` quando o tema carrega, podendo vencer titulos de pagina.
```

**Proposta.** Em PageShell: `useEffect(() => { document.title = `${title} | Task Gifts`; }, [title])` (ou renderizar <SEOHead title={title}/>), e remover os document.title manuais redundantes depois. Para rotas sem PageShell (Auth, CertificateVerify, NotFound, ForgotPassword, ResetPassword, Runbook...) adicionar <SEOHead>. ThemeInjector deve compor `${page} | ${org.name}` em vez de sobrescrever. Borda: TrailDetail precisa do nome da trilha apos carregar (usar titulo dinamico e fallback 'Trilha').

**Exemplo prático.**

Gestor com 6 abas abertas (Relatorios, Check-ins, Auditoria...): hoje todas mostram 'Promo Brindes'/'Task Gifts'; depois 'Check-ins | Task Gifts', 'Relatorios | Task Gifts'. No historico do navegador e no leitor de tela (que le o titulo ao trocar de aba) aparece o nome certo.

// PageShell.tsx
useEffect(()=>{ document.title = `${title} | Task Gifts`; },[title]);

**Benefícios.** Orientacao em multiplas abas, historico e favoritos legiveis; leitor de tela le o titulo ao carregar; base para o anuncio de rota. Baixo risco, 1 arquivo central cobre ~60 paginas.

**Referência.** WCAG 2.2 2.4.2 Page Titled (nivel A): https://www.w3.org/WAI/WCAG22/Understanding/page-titled.html ; NN/g Page titles/Headings: https://www.nngroup.com/articles/page-titles/

**Aceite.** Para cada rota registrada em App.tsx, document.title difere do titulo padrao e contem o titulo da pagina (teste e2e/vitest iterando rotas autenticadas); ThemeInjector nao sobrescreve titulo de pagina.

### 136. Estados de rede e carregamento como regioes vivas (offline, sincronizando, carregando rota)

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/components/OfflineIndicator.tsx:59` · leitor de tela e status

**Como está hoje**

```
src/components/OfflineIndicator.tsx:59-64 e src/components/mobile/NetworkStatusBar.tsx:~31-45 renderizam `<motion.div className="fixed ... z-[100]">` com texto 'Modo Offline' / 'Carregando...' sem role="status"/"alert" nem aria-live (grep de role/aria nesses arquivos so acha o botao 'Fechar' em :103/:64). TopLoadingBar.tsx:50-59 e uma barra `h-0.5` sem role="progressbar" ou aria-busy; KeyboardShortcutsHelp.tsx:19-27 (indicador 'Pressione uma tecla para navegar...') tambem sem aria-live. O app e PWA (offline e esperado).
```

**Proposta.** Banner offline: role="status" (ou "alert" so na perda de conexao), aria-live polite, e o botao 'Fechar' com nome 'Dispensar aviso de offline'. NetworkStatusBar: role="status" aria-live="polite". Anunciar tambem a volta ('Conexao restabelecida') por 2-3s. Uma unica fonte (existe OfflineIndicator e NetworkStatusBar duplicando mensagem). TopLoadingBar: aria-hidden (decorativo) e delegar ao RouteAnnouncer. Indicador G: role=status. Borda: nao anunciar em cada troca de rota (a barra roda a cada pathname, TopLoadingBar.tsx:14-48).

**Exemplo prático.**

Colaborador cego em campo perde o 4G e tenta resgatar um premio: hoje nada informa o modo offline e a acao falha sem explicacao; depois ouve 'Voce esta offline. Dados em cache disponiveis' e, ao voltar, 'Conexao restabelecida'.

<motion.div role="status" aria-live="polite" ...>Modo Offline - Dados em cache disponiveis</motion.div>

**Benefícios.** Evita falhas silenciosas em resgate/ponto/check-in quando a rede cai (dado perdido percebido como bug); atende WCAG 4.1.3 sem custo visual.

**Referência.** WCAG 2.2 4.1.3 Status Messages: https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html ; web.dev Offline UX: https://web.dev/articles/offline-ux

**Aceite.** Com devtools offline, um node role=status contem 'offline' (getByRole('status') em teste); ao reconectar o texto de volta e anunciado; axe sem violacoes nesses componentes.

### 137. Corrigir o Progress: valor nao chega ao role=progressbar (79 telas usam)

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/components/ui/progress.tsx:9` · leitor de tela em indicadores

**Como está hoje**

```
src/components/ui/progress.tsx:9-19: `({ className, value, ...props }, ref) => <ProgressPrimitive.Root ref={ref} className=... {...props}>` - `value` e extraido do props e usado so no transform do Indicator (:17); NAO e repassado ao Root, entao o Radix renderiza role="progressbar" sem aria-valuenow (barra indeterminada para o leitor). 79 arquivos importam ui/progress (grep). Barras artesanais tambem sem semantica, p.ex. a de XP no MobileDrawer.tsx:165-172 (`<div className="h-3 rounded-full bg-muted"><motion.div className="h-full xp-bar" .../>`) sem role/aria.
```

**Proposta.** Passar `value={value}` ao Root (Radix converte em aria-valuenow/max) e exigir nome: prop `aria-label` ou `aria-labelledby` (aviso em dev se faltar). Para XP/missao/trilha acrescentar texto de apoio: aria-valuetext='320 de 500 XP, 64%'. Converter a barra do MobileDrawer para <Progress> com aria-valuetext. Nao usar so cor para estado (concluido). Borda: value undefined = indeterminado (spinner) - nao usar 0.

**Exemplo prático.**

Em Trilhas, o colaborador de leitor de tela ouve 'barra de progresso' sem numero; depois 'Progresso da trilha Vendas, 64 por cento'.

<ProgressPrimitive.Root value={value} aria-valuetext={valueText} ...>

**Benefícios.** Corrige um bug de componente base com 1 linha e melhora todas as 79 telas (XP, missoes, trilhas, metas); informa progresso a quem nao ve a barra.

**Referência.** WAI-ARIA APG Meter/Progressbar role: https://www.w3.org/TR/wai-aria-1.2/#progressbar ; WCAG 2.2 1.3.1 Info and Relationships: https://www.w3.org/WAI/WCAG22/Understanding/info-and-relationships.html

**Aceite.** Teste: render(<Progress value={40} aria-label='XP'/>) -> getByRole('progressbar') tem aria-valuenow='40'; axe sem 'aria-progressbar-name'.

### 138. Swipe de voltar: ignorar dialogs/campos/rolagem horizontal, tratar touchcancel e permitir desligar

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/hooks/useSwipeNavigation.ts:20` · swipe como alternativa ao Voltar

**Como está hoje**

```
src/hooks/useSwipeNavigation.ts funciona em teoria (ativado em App.tsx:212 `useSwipeNavigation()` para toda a app): touchstart na borda `touch.clientX < edgeSize` (:20, edgeSize=30), touchend com `deltaX > threshold && deltaY < threshold` (:33) -> haptic + goBack() (:34-35). Falhas: (1) nao verifica se ha dialog/sheet/Drawer aberto nem se o toque comecou em elemento com rolagem horizontal ou input (carrosseis, tabelas de ranking) - o gesto fecha a pagina por baixo; (2) nao ouve touchcancel (touchStart.current fica velho, :38 so zera no touchend); (3) disputa com o gesto nativo de voltar do iOS/Android (borda esquerda, 30px); (4) sem preferencia para desligar nem anuncio; (5) `useEffect` deps `[navigate, threshold, edgeSize]` (:48) nao incluem goBack/haptic. O botao Voltar existe como alternativa (MobileBackButton via MobileHeader.tsx:53-54; DesktopBackButton), entao o gesto e atalho, nao unica via.
```

**Proposta.** No touchstart: ignorar se `document.querySelector('[role=dialog],[data-vaul-drawer]')`, se e.target.closest('input,textarea,[data-no-swipe],[role=slider]') ou se algum ancestral tem overflow-x scrollavel; adicionar touchcancel; so disparar com deltaX > 2*deltaY e velocidade minima; setting 'Gestos de voltar' no painel de acessibilidade (para quem usa switch/tremor) e desligar por padrao quando `window.matchMedia('(display-mode: browser)')` em iOS Safari (ja tem gesto nativo). Anunciar via RouteAnnouncer (proposta 2), nao via toast. Borda: nao disparar em /auth e na raiz (ja cai no fallback '/', haptic sem efeito).

**Exemplo prático.**

Colaboradora abre o sheet 'Mais' e desliza para fechar a partir da borda esquerda: hoje o gesto tambem dispara goBack() e volta da pagina; depois so o sheet reage.

if (document.querySelector('[role=dialog]')) return;
if ((e.target as Element).closest('[data-no-swipe],input,textarea')) return;
window.addEventListener('touchcancel', () => (touchStart.current = null));

**Benefícios.** Evita navegacao acidental e perda de contexto (ex.: formulario/resgate aberto em dialog); mantem o ganho do gesto sem quebrar usuarios de gestos do SO ou com tremor.

**Referência.** WCAG 2.2 2.5.1 Pointer Gestures e 2.5.2 Pointer Cancellation: https://www.w3.org/WAI/WCAG22/Understanding/pointer-gestures.html ; Apple HIG Gestures: https://developer.apple.com/design/human-interface-guidelines/gestures

**Aceite.** Teste vitest com eventos touch simulados: com [role=dialog] no DOM o swipe nao chama goBack; touchcancel zera o estado; com a preferencia 'gestos' desligada nada acontece.

### 139. Atalhos de tecla unica G+letra: modificadores, desligar/remapear e janela maior (WCAG 2.1.4)

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/hooks/useKeyboardShortcuts.ts:97` · navegacao so por teclado

**Como está hoje**

```
src/hooks/useKeyboardShortcuts.ts:97 `if (key === "g" && !gPressed)` ativa o modo sem checar ctrl/meta/alt (Ctrl+G = 'buscar proximo' do navegador dispara o modo); o guard de digitacao (:71-78) cobre INPUT/TEXTAREA/contentEditable mas nao SELECT nem role=textbox/combobox (editores ricos, CommandInput); o modo expira em 1,5s (:104-106) - curto para usuario com limitacao motora; toast de 1,5s por navegacao (:117, `duration: 1500`). `?` (:83) tambem e tecla unica. Existe `isEnabled`/`setIsEnabled` (:23,137) mas nenhum consumidor (grep `setIsEnabled` fora do hook = vazio), logo nao ha como desativar. O indicador do modo G (KeyboardShortcutsHelp.tsx:19-27) nao e live region.
```

**Proposta.** 1) Ignorar eventos com ctrlKey/metaKey/altKey. 2) Ampliar o guard para SELECT, [role=textbox|combobox|searchbox], [contenteditable], e quando existe [role=dialog] aberto. 3) Expor 'Atalhos de teclado: ligados/desligados' no painel de acessibilidade (usa setIsEnabled e persiste) - WCAG 2.1.4 exige desligar ou remapear. 4) Janela 1,5s -> 4s e indicador com role=status. 5) Trocar toast de 1,5s por anuncio no RouteAnnouncer. Borda: usuarios de ditado por voz disparam letras soltas: o toggle e essencial.

**Exemplo prático.**

Admin usando Dragon (ditado) diz 'gerar relatorio' e o app navega para Home/Feed/Quiz ao acaso; depois, com 'Atalhos' desligados no painel de acessibilidade, nada dispara. Ctrl+G no Chrome deixa de ativar o modo G.

if (event.ctrlKey||event.metaKey||event.altKey) return;
if (target.closest('select,[role=textbox],[role=combobox],[contenteditable=true],[role=dialog]')) return;

**Benefícios.** Evita navegacao involuntaria (perda de contexto/dado digitado) para quem usa voz, leitor de tela em modo de foco ou teclados adaptados, mantendo o ganho de produtividade para power users.

**Referência.** WCAG 2.2 2.1.4 Character Key Shortcuts (nivel A): https://www.w3.org/WAI/WCAG22/Understanding/character-key-shortcuts.html ; web.dev Keyboard shortcuts accessibility: https://web.dev/articles/keyboard-access

**Aceite.** Com atalhos desligados nada navega; Ctrl+G nao seta gPressed (teste do hook com renderHook + fireEvent); campos select/combobox nao disparam.

### 140. Botoes so de icone: nome em PT-BR, area >= 24px e consistencia nos fechar de dialog/sheet/drawer

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/components/ui/dialog.tsx:45` · alvo de toque e nome acessivel

**Como está hoje**

```
O fechar compartilhado do Dialog e Sheet usa texto em ingles e alvo de 16px: ui/dialog.tsx:45-48 `<DialogPrimitive.Close className="absolute right-4 top-4 rounded-sm ..."><X className="h-4 w-4" /><span className="sr-only">Close</span>` e ui/sheet.tsx:60-63 igual. O reforco de 44px so vale em `@media (pointer: coarse)` (styles/accessibility.css:88-100); com mouse/trackpad o alvo mede ~16x16px (< 24x24, WCAG 2.5.8). Outros sem nome: MobileDrawer.tsx:126-133 (`<DrawerClose asChild><motion.button ...><X className="w-5 h-5" /></motion.button>`, sem aria-label), TourSpotlight.tsx:244-251 (Button size=icon so com <X/>), GlobalSearch.tsx:156-162 (botao 'Filtros' com texto `hidden sm:inline` e sem aria-label/aria-expanded no mobile). Button base ja tem min-h 44px (ui/button.tsx:29-35), o problema e o uso de primitivos crus.
```

**Proposta.** Dialog/Sheet: `<span className="sr-only">Fechar</span>` (ou prop closeLabel) e envolver em area `p-2 -m-2` (min 24px, ideal 32px) mantendo o visual. Padronizar um <IconButton aria-label> obrigatorio (TypeScript exige label) e migrar os 4 casos acima + qualquer motion.button/button com so <svg>. Regra eslint (jsx-a11y/control-has-associated-label) para pegar novos. Borda: DialogClose dentro de modais escuros (Shop) precisa manter contraste do X (opacity-70 baixa o contraste do icone, :45).

**Exemplo prático.**

Leitor de tela anuncia 'Close, botao' em ingles num app PT-BR (resgate, filtros); no desktop o X tem 16px e e dificil de acertar com tremor. Depois: 'Fechar, botao' e alvo de 32px.

<DialogPrimitive.Close className="absolute right-2 top-2 p-2 rounded-sm ..."><X className="h-4 w-4" aria-hidden/><span className="sr-only">Fechar</span></DialogPrimitive.Close>

**Benefícios.** Conserta de uma vez todos os dialogs/sheets (dezenas de telas, incluindo o resgate da Loja); melhora acerto de clique para admin em tela densa e idioma coerente para leitor de tela.

**Referência.** WCAG 2.2 2.5.8 Target Size (Minimum): https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html ; WCAG 4.1.2 Name, Role, Value; Material Design 3 Touch targets: https://m3.material.io/foundations/designing/structure

**Aceite.** getByRole('button',{name:'Fechar'}) funciona em qualquer Dialog; area computada do botao >= 24x24 em pointer:fine; lint jsx-a11y verde nos 4 arquivos citados.

### 141. Cabecalhos sticky empilhados cobrem o foco e consomem a tela em zoom 200%

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/components/navigation/PageShell.tsx:88` · zoom 200% e foco nao obscurecido

**Como está hoje**

```
No mobile ha dois cabecalhos sticky no topo: MobileHeader.tsx:45-46 `sticky top-0 z-40` (h-14) e o <header> do PageShell.tsx:88-91 `sticky top-0 z-20 ... pt-8 pb-8` com h1 `text-3xl md:text-5xl` (:111) e breadcrumb/rotulo - ocupam ~230px de altura permanente; no zoom 200% / 360px de largura isso e a maior parte do viewport. Nao ha `scroll-padding-top`/`scroll-mt` em nenhum CSS/TSX (grep = vazio), portanto Tab/ancoras focam elementos que ficam escondidos atras do cabecalho (WCAG 2.4.11). MobileHidingHeader existe (mobile/MobileHidingHeader.tsx:17,37,60) mas o PageShell nao o usa. Index.tsx:167 e containeres `overflow-auto` proprios rolam por dentro, tambem sem scroll-padding.
```

**Proposta.** 1) `html { scroll-padding-top: var(--header-h, 4rem) }` e `scroll-margin-top` nos alvos focaveis. 2) No mobile, o header do PageShell nao deve ser sticky (so o MobileHeader) - ou usar MobileHidingHeader; no desktop reduzir `pt-8 pb-8` para `py-4` quando sticky e esconder o rotulo 'Protocolo de Treinamento Elite' (:122-127, decorativo, hidden lg:flex). 3) Em `@media (max-height: 500px), (min-resolution...)` desligar sticky. 4) Testar em 320x256 CSS px (equivalente a 400%). Borda: o container rolavel da Home precisa do mesmo scroll-padding.

**Exemplo prático.**

Gestor com zoom 200% no notebook em /manager: tabulando pelos filtros, o campo focado desaparece atras do cabecalho sticky; depois o navegador rola e deixa o campo visivel abaixo de uma barra de 64px.

/* index.css */
html{scroll-padding-top:5rem}
/* PageShell */
<header className={cn('lg:sticky lg:top-0 z-20 py-4 lg:py-6 ...')}>

**Benefícios.** Torna usavel o zoom/baixa visao nas telas de gestao com formularios longos; mais area util no celular (cada pagina ganha ~150px) sem mudar o design em telas grandes.

**Referência.** WCAG 2.2 2.4.11 Focus Not Obscured (Minimum): https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html ; WCAG 1.4.10 Reflow: https://www.w3.org/WAI/WCAG22/Understanding/reflow.html

**Aceite.** Em 320px CSS (zoom 400% simulado) a altura somada dos headers sticky e <= 25% do viewport; Tab ate o ultimo campo de /manager nunca deixa o elemento focado sob o header (teste playwright com boundingBox).

### 142. Dialogo de confirmacao de resgate: contraste, tamanho e linguagem clara

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/pages/Shop.tsx:206` · fluxo critico (loja) e contraste

**Como está hoje**

```
src/pages/Shop.tsx:195-196: `<DialogContent className="... bg-[#0d0e14] ...">` fixo em escuro (ignora tema claro/alto contraste). :206 `DialogDescription className="text-[10px] font-bold uppercase tracking-widest text-zinc-500"` com texto 'Autorizacao necessaria para transferencia de ativos digitais'; zinc-500 (#71717a) sobre #0d0e14 da ~4,0:1 (calculado por mim; abaixo de 4,5:1) e a 10px. Botao Abortar :253 tambem `text-[10px] ... text-zinc-500`; confirmacao :259-261 `text-[10px] tracking-[0.3em]` 'CONFIRMAR AQUISICAO' / 'SINCRONIZANDO...'. Jargao ('ativos digitais', 'Abortar', 'Sincronizando') para uma troca de moedas por brinde. Dialog fecha por Esc mesmo com `purchaseMutation.isPending` (:195 onOpenChange limpa selectedReward sem checar).
```

**Proposta.** Usar tokens do tema (`bg-background text-foreground text-muted-foreground`) e texto >= 12px/rem com contraste >= 4,5:1 (validar por script com a paleta); trocar copy: titulo 'Confirmar resgate', descricao 'Voce vai usar 450 moedas para resgatar <premio>. Saldo apos o resgate: 120 moedas.', botoes 'Cancelar' e 'Confirmar resgate'; estado de carregamento 'Resgatando...' com aria-busy e botao disabled; bloquear fechamento (onOpenChange) enquanto isPending e devolver foco ao card que abriu. Borda: saldo insuficiente deve virar mensagem inline associada ao botao (aria-describedby) em vez de botao morto.

**Exemplo prático.**

Colaborador com baixa visao em /loja abre o resgate de um premio: hoje le com dificuldade a descricao cinza 10px sobre quase preto e nao entende 'transferencia de ativos digitais'; depois ve texto claro 14px 'Voce vai gastar 450 moedas' e botoes 'Cancelar / Confirmar resgate'.

<DialogDescription className="text-sm text-muted-foreground">Voce vai usar {price} moedas. Saldo depois: {balance-price}.</DialogDescription>

**Benefícios.** Fluxo que gasta moeda (maior risco de arrependimento e chamado de suporte) fica legivel e claro; menos resgates por engano; conformidade de contraste no fluxo central da plataforma.

**Referência.** WCAG 2.2 1.4.3 Contrast (Minimum): https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html ; NN/g Confirmation dialogs: https://www.nngroup.com/articles/confirmation-dialog/ ; WCAG 3.3.4 Error Prevention

**Aceite.** Contraste calculado >= 4,5:1 em todos os textos do dialogo (script de verificacao); sem text-[10px] em Shop.tsx; Esc nao fecha durante isPending; copy revisada aprovada pelo dono.

### 143. Anunciar a nova pagina e mover o foco para o h1 a cada troca de rota

- **Impacto:** medio · **Esforço:** M · **Checagem:** checado
- **Onde:** `src/App.tsx:221` · leitor de tela na troca de rota

**Como está hoje**

```
O gerenciador de foco existe mas esta morto: src/components/PageTransition.tsx:94 `document.getElementById("main-content")... .focus(...)` tem ZERO importadores (grep por `components/PageTransition` so acha o proprio arquivo). O App usa outro: src/App.tsx:4 `import { PageTransition } from "@/components/navigation/PageTransition"`, que so anima (navigation/PageTransition.tsx:17-33, initial/animate/exit com blur, sem foco nem anuncio). PageShell.tsx:66-69 so faz `window.scrollTo(0, 0)` com comentario 'Focus management'. `announceToScreenReader` (AccessibilityProvider.tsx:138-151) nao tem nenhum chamador fora do proprio arquivo (grep). Nenhum `aria-live` de rota global.
```

**Proposta.** Criar <RouteAnnouncer/> montado uma vez dentro do BrowserRouter: um unico <div role="status" aria-live="polite" aria-atomic class="sr-only"> persistente (nao criar/remover node a cada anuncio como faz announceToScreenReader, que muitos leitores ignoram por o node nascer ja com texto) que, em useEffect([pathname]) apos ~150ms, escreve 'Pagina: <h1 ou document.title>'. Em paralelo mover o foco para o primeiro <h1> (tabIndex=-1, preventScroll) so em navegacao por push/pop (nao no primeiro load, nao quando o foco ja esta dentro de um dialog). Respeitar o AnimatePresence mode=wait (App.tsx:221): disparar apos o novo h1 montar, nao no pathname antigo. Caso de borda: rotas com :id (/trails/:id) onde o titulo carrega async - anunciar o fallback 'Carregando' e depois reanunciar quando o h1 mudar (MutationObserver no h1 ou dependencia do titulo).

AJUSTE DA REVISAO: A ideia é válida (WCAG 4.1.3 + 2.4.3 realmente não atendidos), mas o código proposto está errado em 3 pontos. Corrija assim:

1. NÃO use `setTimeout(150)` nem `document.querySelector('h1')`. Dispare o anúncio de dentro do conteúdo novo, que é o único momento em que ele existe: adicione o efeito em `src/components/navigation/PageShell.tsx` (que já recebe `title` como prop, linha 48-50, e já tem `<h1>` na linha 111), não em `src/App.tsx:221`. O `<RouteAnnouncer/>` global fica só como o nó persistente `<div role="status" aria-live="polite" aria-atomic class="sr-only">` + um contexto/store simples (`setRouteTitle`) que o PageShell alimenta no mount. Isso resolve de graça o `mode="wait"`, o h1 da sidebar e o `document.title` velho — zero timer, zero querySelector.

2. Para o foco, não crie `tabindex` via `setAttribute` num nó do React: `PageShell.tsx:134` já tem `<main className="focus:outline-none" tabIndex={-1}>`. Use um ref nesse `<main>` e foque ele (`focus({preventScroll:true})`), não o h1. Mantém o landmark, mantém a próxima Tab no primeiro controle do conteúdo e não mexe no DOM fora do React. Pule o foco no primeiro mount (ref de "já navegou") e quando `document.activeElement` ainda estiver dentro de um `[role="dialog"]` montado.

3. As 27 páginas fora do PageShell precisam de fonte de título. Mínimo viável: anunciar via `SEOHead` (`src/components/SEOHead.tsx:64`, já em 44 páginas) e deixar as 4 sem nada (Auth, ForgotPassword, ResetPassword, NotFound) com `aria-live` vazio em vez de anunciar o título da rota anterior — anúncio errado é pior que silêncio.

4. Dois achados adjacentes mais baratos que esta proposta, no mesmo tema: (a) o skip link "Ir para conteúdo principal" (`src/components/accessibility/SkipLinks.tsx:16`, alvo `#main-content`) está quebrado em 86 das 87 páginas, porque o único `id="main-content"` está em `Index.tsx:167` — basta pôr o id no `<main>` do PageShell (linha 134), que já é focável; (b) `src/components/PageTransition.tsx` inteiro é código morto (nenhum importador) e `src/App.tsx:10` importa `AccessibilityProvider` sem usar — apague no mesmo PR para não deixar duas verdades sobre foco no repo.

5. Teste de aceite proposto não passa como está: com `mode="wait"`, `document.activeElement` após 300ms depende da animação do framer-motion, que o jsdom não roda igual. Teste com `MemoryRouter` + `PageShell` montado direto, verificando o texto do `role="status"` e o `activeElement === <main>` após o mount, sem timer mágico.

**Exemplo prático.**

Gestor usando NVDA em /manager clica 'Trilhas' na sidebar: hoje o leitor nao diz nada e o foco fica no botao da sidebar (que continua montado); depois ouve 'Trilhas de Aprendizado, pagina' e o foco cai no h1, a proxima Tab vai ao primeiro controle do conteudo.

function RouteAnnouncer(){ const {pathname}=useLocation(); const [msg,setMsg]=useState('');
 useEffect(()=>{ const t=setTimeout(()=>{ const h1=document.querySelector<HTMLElement>('h1'); setMsg(h1?.textContent ?? document.title); h1?.setAttribute('tabindex','-1'); h1?.focus({preventScroll:true}); },150); return()=>clearTimeout(t);},[pathname]);
 return <div role="status" aria-live="polite" className="sr-only">{msg}</div>; }

**Benefícios.** Usuarios de leitor de tela passam a saber que a navegacao ocorreu e onde estao (hoje ficam em silencio apos cada clique, o que e 'me perdi' recorrente). Tambem corrige o foco 'orfao' em teclado: o foco nao fica mais num item de menu cujo conteudo mudou.

**Referência.** WCAG 2.2 4.1.3 Status Messages: https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html ; web.dev Focus management in SPAs: https://web.dev/articles/focus ; Material Design 3 Accessibility basics: https://m3.material.io/foundations/designing/overview

**Aceite.** Com NVDA/VoiceOver, ir de / para /loja anuncia o titulo da pagina uma vez; document.activeElement apos 300ms e o h1 da nova rota; teste vitest com MemoryRouter navegando e verificando o texto do role=status.

<details><summary>Checagem do estado atual</summary>

Todas as 5 afirmações do estado atual conferem, lidas agora:
1) `src/components/PageTransition.tsx:94-96`: `const mainContent = document.getElementById("main-content"); if (mainContent) { mainContent.focus({ preventScroll: true }); }` — e `grep -rn "PageTransition" src/` só devolve o próprio arquivo (nenhum importador). Código morto confirmado. Pior: o único `id="main-content"` do app está em `src/pages/Index.tsx:167` e é uma `<div>` SEM `tabIndex`, logo esse `.focus()` nunca funcionaria em 86 das 87 páginas.
2) `src/App.tsx:4`: `import { PageTransition } from "@/components/navigation/PageTransition"` e `src/components/navigation/PageTransition.tsx:18-32` é só `motion.div` com `initial/animate/exit` em blur — sem foco e sem anúncio.
3) `src/components/navigation/PageShell.tsx:66-69`: `// Focus management: scroll to top on mount for level 2+ pages` + `useEffect(() => { window.scrollTo(0, 0); }, []);`.
4) `src/components/accessibility/AccessibilityProvider.tsx:138-151` cria/remove o nó; grep por `announceToScreenReader` só acha a declaração do tipo (:20), a impl (:138) e o value do contexto (:160) — zero consumidores. O provider ESTÁ montado (`src/components/Providers.tsx:43`).
5) Nenhum `aria-live` de rota: os 9 arquivos com `aria-live` são de feature (WarLiveFeed, ModuleViewer, LuckyWheelPage, BingoPage...), nenhum ligado a navegação.
6) `src/App.tsx:221` é de fato `<AnimatePresence mode="wait">`.

(b) NÃO está resolvido em outro lugar, mas metade do encanamento já existe: `PageShell.tsx:134` já renderiza `<main className="focus:outline-none" tabIndex={-1}>` em 60 das 87 páginas, e `PageShell.tsx:111` já renderiza o `<h1>{title}</h1>`. `.sr-only` existe (`src/styles/accessibility.css:65`). Nenhuma lib do Radix cobre troca de rota.

(c) Impacto inflado: "alto" não se sustenta. O alcance é só usuário de leitor de tela. E o `exemplo_pratico` é factualmente errado: `/manager` usa `PageShell` (`src/pages/ManagerDashboard.tsx:155`) e NÃO tem sidebar; `AppSidebar` só é montado em `src/pages/Index.tsx:154` e `src/pages/PersonalStats.tsx:8`. O gestor não clica em "Trilhas na sidebar" em /manager.

(d) Quebra sim, 3 defeitos concretos no código do exemplo (não na ideia):
- Timing: com `mode="wait"` (App.tsx:221) + `exit` de 0.25s (`navigation/PageTransition.tsx:23-26`), aos 150ms só a página ANTIGA está no DOM. `querySelector('h1')` devolve o h1 anterior: anuncia o título errado e põe foco num nó que vai desmontar (foco volta pro body).
- `querySelector('h1')` pega o h1 errado em `/` e `/estatisticas`: `src/components/sidebar/SidebarLogo.tsx:49` tem `<h1 className="font-bold text-lg text-sidebar-foreground">{name}</h1>` dentro do AppSidebar, montado em `Index.tsx:154` ANTES do `#main-content` (`Index.tsx:167`). Index.tsx não tem h1 próprio. Resultado na rota mais usada: anuncia o nome da org e joga o foco na sidebar.
- Fallback `document.title` é podre: só 44 das 87 páginas usam `SEOHead` (`src/components/SEOHead.tsx:64` escreve `document.title`) e `src/components/theme/ThemeInjector.tsx:32` faz `document.title = org.name`. Nas outras o título é o da página anterior. Além disso 4 páginas não têm h1 nem PageShell: Auth.tsx, ForgotPassword.tsx, ResetPassword.tsx, NotFound.tsx.
- Radix: `src/components/CommandPalette.tsx:87-88` faz `navigate(path); setOpen(false)` e `src/components/MobileDrawer.tsx:95` navega de dentro do Drawer. O foco do Radix volta ao trigger no close; a guarda proposta ("não mexer se o foco está dentro de um dialog") erraria justamente aí, porque aos 150ms o dialog ainda pode estar fechando.

</details>

### 144. Tornar o painel de acessibilidade alcancavel (hoje nao esta em nenhuma tela)

- **Impacto:** medio · **Esforço:** M · **Checagem:** checado
- **Onde:** `src/components/accessibility/AccessibilitySettings.tsx:37` · fonte ajustavel e preferencias

**Como está hoje**

```
src/components/accessibility/AccessibilitySettings.tsx existe (201 linhas, usa useAccessibility, :37) mas nao e importado por nenhuma pagina/componente fora da pasta e das stories (grep `AccessibilitySettings` fora de components/accessibility e stories = vazio; nao ha rota /acessibilidade em App.tsx). O unico consumidor real do contexto e useHaptics.ts:54. Logo as classes `.font-large`/`.font-larger` (styles/accessibility.css:32-38), `.high-contrast` e `.reduce-motion` so sao ativadas por preferencia do SO (AccessibilityProvider.tsx:48-68 so aplica prefers-reduced-motion/contrast quando nao ha valor salvo, e :93-112 aplica as classes). Usuario que nao mexeu no SO nao tem como ampliar fonte, subir contraste ou desligar animacao.
```

**Proposta.** Expor o painel em 3 pontos: (1) secao 'Acessibilidade' no Perfil (src/pages/Profile.tsx), (2) item 'Acessibilidade' no menu do usuario do DashboardHeader (:224) e no MobileDrawer, (3) atalho no help de teclado. Persistencia ja existe (localStorage 'accessibility-settings', :32). Para colaborador logado, tambem gravar em profile para seguir o usuario entre dispositivos (decisao de negocio: so localStorage basta no MVP). Borda: respeitar valor do SO como default, mas se o usuario escolher 'normal' explicitamente nao sobrescrever no change do SO.

AJUSTE DA REVISAO: Faça, mas com 4 correções técnicas; sem elas a entrega publica regressão e um toggle falso.

1) O ponto (2) está errado no código: `src/components/dashboard/DashboardHeader.tsx` não importa `dropdown-menu` (grep "DropdownMenu" = vazio). O menu do usuário é artesanal: `motion.button` em `:219-228` com `aria-label="Menu do usuário"` abrindo um `motion.div role="menu"` (`:236-242`) com `<button role="menuitem">` ("Meu Perfil" chamando `handleNavigateToProfile`, depois `handleSignOut`). Copie esse padrão (`<button role="menuitem" onClick={...}>`), não `<DropdownMenuItem onSelect>`.

2) `/profile#acessibilidade` não rola: não há tratamento de hash nem `scrollIntoView` em `src/App.tsx` nem em `src/components/navigation/PageShell.tsx`, e o react-router não rola para hash. Navegue para `/profile` puro, ou acrescente o scroll explícito.

3) Antes (ou junto) de expor o painel, troque `.high-contrast body { filter: contrast(...) }` (`src/styles/accessibility.css:18-20`) por algo que não crie containing block — ajuste de tokens HSL em `.high-contrast` (`src/index.css` já tem os tokens) ou `filter` num wrapper interno que não contenha os `fixed`/portais. Caso contrário, ligar "Alto contraste" desloca `MobileBottomNav.tsx:168` e todo Dialog/Sheet/Drawer do Radix.

4) Limpe os controles antes de mostrá-los: remova o Switch `screenReaderMode` (`AccessibilitySettings.tsx:89-95`, sem nenhum consumidor) ou dê efeito a ele, e adicione o toggle de `hapticsEnabled`, que já é lido por `useHaptics.ts:59` e hoje não tem UI.

Escopo mínimo que realmente entrega valor (1 linha + 1 CSS): `<SectionErrorBoundary sectionName="Acessibilidade"><AccessibilitySettings /></SectionErrorBoundary>` ao lado de `<SoundSettingsCard />` em `src/pages/Profile.tsx:234` — a página já é o depósito de preferências (`SoundSettingsCard`, `PushNotificationToggle`, `InAppNotificationToggle`, `:234-249`), então é o lugar certo e o precedente existe. Header/MobileDrawer e atalho de teclado podem ficar para depois.

Brinde: `src/App.tsx:10` importa `AccessibilityProvider` sem nunca renderizar (o provider real está em `Providers.tsx:43`) — apague o import no mesmo PR.

A borda citada na proposta está certa e é obrigatória: os listeners `AccessibilityProvider.tsx:52-58` sobrescrevem a escolha explícita do usuário quando a preferência do SO muda. Guarde "escolhi na mão" (ex.: flag por chave em settings) antes de expor os toggles, senão a configuração do usuário evapora. Persistência em localStorage basta no MVP; não precisa gravar em `profile`.

**Exemplo prático.**

Colaboradora de 55 anos no celular: Perfil -> Acessibilidade -> 'Texto: Maior' e todo texto em rem cresce 25% na hora (ver proposta de px->rem). Hoje essa opcao nao existe na UI.

// Profile.tsx
<section aria-labelledby="a11y-h"><h2 id="a11y-h">Acessibilidade</h2><AccessibilitySettings /></section>
// DashboardHeader menu
<DropdownMenuItem onSelect={()=>navigate('/profile#acessibilidade')}>Acessibilidade</DropdownMenuItem>

**Benefícios.** Libera a funcionalidade ja construida e paga (fonte, contraste, movimento, foco) para quem mais precisa: baixa visao, vestibular, idosos na equipe. Cobre o ponto 'fonte ajustavel' sem codigo novo grande.

**Referência.** WCAG 2.2 1.4.4 Resize Text: https://www.w3.org/WAI/WCAG22/Understanding/resize-text.html ; Apple HIG Accessibility (Dynamic Type): https://developer.apple.com/design/human-interface-guidelines/accessibility

**Aceite.** Existe um caminho clicavel ate o painel a partir de / e /profile no desktop e no mobile; alterar 'Texto maior' adiciona `font-large` em <html> e persiste apos reload; teste de importacao (grep) mostra >=1 consumidor de AccessibilitySettings.

<details><summary>Checagem do estado atual</summary>

Confere no essencial, verificado agora (HEAD local = b214547, não 6bde6fc).

1) Inalcançável: confirmado. `grep -rn "AccessibilitySettings" src/ tests/ .storybook/` retorna só a própria definição (`src/components/accessibility/AccessibilitySettings.tsx:34`), o barrel (`src/components/accessibility/index.ts:4: export { AccessibilitySettings } from "./AccessibilitySettings";`) e a story (`src/stories/accessibility/Accessibility.stories.tsx:60: <AccessibilitySettings />`). Nenhuma das 89 rotas de `src/App.tsx:223-311` é `/acessibilidade`, e `grep -rn "Acessibilidade|Alto contraste|Tamanho da fonte" src/pages src/components --exclude-dir=accessibility` não acha nenhuma outra UI (só texto de transcrição em `src/components/trails/ModuleDraftForm.tsx:139`). 201 linhas e `:37 const { settings, updateSetting, toggleSetting, resetSettings } = useAccessibility();` conferem.

2) Contexto montado e único consumidor: `src/components/Providers.tsx:43 <AccessibilityProvider>` (envolve o app). `grep -rn "useAccessibility" src/ | grep -v accessibility/` → só `src/hooks/useHaptics.ts:54 const { settings } = useAccessibility();`. Confere.

3) ERRO NÃO DITO NA PROPOSTA: `src/App.tsx:10 import { AccessibilityProvider, SkipLinks } from "@/components/accessibility";` — `AccessibilityProvider` aparece 1 vez só no arquivo (o import); nunca é renderizado em App.tsx. É import morto, não segundo provider.

4) CSS confere: `src/styles/accessibility.css:32-34 .font-large { font-size: 112.5%; }` e `:36-38 .font-larger { font-size: 125%; }`; aplicação das classes em `AccessibilityProvider.tsx:94 root.classList.add("reduce-motion")`, `:101 "high-contrast"`, `:109 "font-large"`, `:111 "font-larger"`; default do SO só sem valor salvo em `:61-68 const stored = localStorage.getItem(STORAGE_KEY); if (!stored) {...}` e os listeners `:52-58` sobrescrevem a escolha do usuário na troca do SO. STORAGE_KEY em `:32`.

5) IMPACTO INFLADO (alto → medio), três motivos lidos:
- `index.html:5 <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />` — sem `user-scalable=no`/`maximum-scale`. Zoom do navegador/pinça já funciona, então WCAG 1.4.4 não está violado hoje; o painel é conveniência, não conformidade.
- A dependência de "px→rem" é falsa: `src/index.css:149-151 html { scroll-behavior: smooth; }` não fixa `font-size`, e as escalas do Tailwind são rem. `.font-large` em `<html>` já escala o texto sem mexer em px.
- 2 dos 5 controles não fazem nada ou faltam: `screenReaderMode` tem Switch em `AccessibilitySettings.tsx:90` e nenhum consumidor (grep em src/: só provider + o próprio Switch; nenhuma classe CSS); e `hapticsEnabled` (`AccessibilityProvider.tsx:9,29`, lido por `useHaptics.ts:59`) NÃO tem controle no painel. Expor o painel entrega um toggle morto e deixa de fora o único que tem efeito real além de fonte/contraste/foco.

6) QUEBRA O QUE EXISTE (a proposta não cita): `src/styles/accessibility.css:18-20 .high-contrast body { filter: contrast(var(--contrast-multiplier)); }`. `filter` != none torna o `body` containing block de todo descendente `position: fixed`, inclusive de portais Radix montados em document.body. Afeta `src/components/mobile/MobileBottomNav.tsx:168 "fixed bottom-0 left-0 right-0 z-30"` e `:80 "fixed inset-0 ... z-40"`, e `src/components/ui/dialog.tsx:22 "fixed inset-0 z-50"` / `:39 "fixed left-[50%] top-[50%] z-50"`. Hoje o bug está dormente porque ninguém consegue ligar "Alto contraste"; tornar o painel alcançável publica a regressão (nav inferior e modais ancorados na altura do documento, não da viewport). Somado a `:22-24 .high-contrast [class*="border"] { border-color: currentColor !important; }`, que casa com praticamente todo card deste UI.

</details>

### 145. Trocar textos de 10-11px fixos por escala em rem para o ajuste de fonte funcionar

- **Impacto:** medio · **Esforço:** M · **Checagem:** não checada
- **Onde:** `src/index.css:149` · fonte ajustavel e zoom 200%

**Como está hoje**

```
Ajuste de fonte e feito so por `font-size: 112.5%/125%` no <html> (styles/accessibility.css:32-38), o que escala apenas rem. Mas `text-[10px]`/`text-[11px]` aparece 387 vezes em 132 arquivos de src (grep), inclusive em rotulos de navegacao: MobileBottomNav.tsx:150 (rotulos do menu 'Mais') e ~225 `text-[10px] mt-0.5` (rotulo de cada aba), PageShell.tsx:101 (`text-[10px] uppercase tracking-[0.2em]` 'Visualizando X'), SidebarNavGroup.tsx:77 (badge), GlobalSearch.tsx:147 e :164, Shop.tsx:206 (descricao do dialogo de resgate) e :253/:259 (botoes), NotificationCenter e dashboards. Esses textos nao crescem com 'Texto maior' nem com zoom de fonte do navegador.
```

**Proposta.** Criar tokens em tailwind.config (`text-2xs: 0.75rem`, `text-3xs: 0.6875rem` com line-height) e fazer codemod `text-[10px]` -> `text-2xs`, `text-[11px]` -> `text-xs` em todos os arquivos (um PR mecanico, sem mudar layout alem do +2px). Piso de 12px (0.75rem) para texto informativo; micro-labels decorativos podem ficar 11px em rem. Revisar o bottom nav: label 10px -> text-xs e altura 68px -> min-h para nao cortar com fonte 125%. Borda: gamificacao tem badges circulares de 16px com numero 10px - trocar por `min-w-4 h-4 text-2xs` com padding.

**Exemplo prático.**

Usuario com fonte do navegador em 150%: hoje a barra inferior mantem rotulos 'Metas/Ligas/Trilhas' em 10px enquanto o resto cresce; depois os rotulos acompanham.

// tailwind.config
fontSize: { '2xs': ['0.75rem', {lineHeight:'1rem'}] }
// ex.: MobileBottomNav.tsx
'relative z-10 text-2xs mt-0.5'

**Benefícios.** Torna util a configuracao de fonte (e o zoom nativo) em todos os fluxos; melhora leitura para baixa visao e usuarios acima de 45 anos sem redesenho. Reduz suporte 'nao consigo ler'.

**Referência.** WCAG 2.2 1.4.4 Resize Text e 1.4.12 Text Spacing: https://www.w3.org/WAI/WCAG22/Understanding/resize-text.html ; Apple HIG Typography/Dynamic Type: https://developer.apple.com/design/human-interface-guidelines/typography

**Aceite.** grep -rn 'text-\[1[01]px\]' src retorna 0 (fora stories); com html font-size 125% o rotulo do bottom nav tem altura computada maior que antes; sem corte nem overflow horizontal a 320px.

### 146. Itens de navegacao devem ser links (<a>), nao botoes com navigate()

- **Impacto:** medio · **Esforço:** M · **Checagem:** não checada
- **Onde:** `src/components/sidebar/SidebarNavGroup.tsx:48` · texto de link e semantica

**Como está hoje**

```
Navegacao principal usa `motion.button onClick={() => navigate(path)}` em: src/components/sidebar/SidebarNavGroup.tsx:48-50 e :60-65 (modo recolhido) e :134-139 (expandido); src/components/mobile/MobileBottomNav.tsx:119-125 e :188-199; src/components/MobileDrawer.tsx:179-186; AppSidebar footer (SidebarFooter.tsx:34,43 botoes com onClick de navegacao). Nenhum usa <Link>/<a href>. Leitor de tela anuncia 'botao' em vez de 'link', nao existe 'abrir em nova aba', Ctrl/Cmd+clique e botao do meio nao funcionam e o usuario nao ve o destino na barra de status. `aria-label={item.label}` e redundante ao texto visivel (SidebarNavGroup.tsx:139, MobileDrawer.tsx:185).
```

**Proposta.** Trocar por `<NavLink to={path}>` (react-router ja instalado) mantendo as classes e `aria-current` automatico do NavLink; manter whileTap via `motion(NavLink)` ou wrapper. Lista de arquivos (<=10): SidebarNavGroup.tsx, MobileBottomNav.tsx, MobileDrawer.tsx, SidebarFooter.tsx, GlobalBreadcrumbs (ja usa Link), DashboardHeader.tsx (botao 'Meu perfil' :130). Remover aria-label redundante para o nome acessivel vir do texto (WCAG 2.5.3 Label in Name). Borda: itens que abrem acao (sair) continuam botao; a matching de 'ativo' por `startsWith(item.path)` (SidebarNavGroup.tsx:36,57) marca /quiz ativo em /quiz/admin e /loja em /loja/admin - usar `end` quando necessario.

**Exemplo prático.**

Gestora no desktop quer abrir 'Relatorios' e 'Check-ins' em duas abas para comparar: hoje clique do meio nao faz nada; depois abre nova aba normalmente.

<NavLink to={item.path} end={item.path==='/'} className={({isActive})=>cn(base,isActive&&active)}>
 <item.icon/> <span>{item.label}</span>
</NavLink>

**Benefícios.** Fluxo de trabalho do gestor/admin (varias abas), semantica correta para leitor de tela e melhor prefetch/SEO interno; barra de status mostra destino. Menos aria-label manual para manter.

**Referência.** WCAG 2.2 4.1.2 Name, Role, Value e 2.5.3 Label in Name: https://www.w3.org/WAI/WCAG22/Understanding/label-in-name.html ; React Router NavLink: https://reactrouter.com/en/main/components/nav-link ; NN/g Links vs buttons: https://www.nngroup.com/articles/buttons-vs-links/

**Aceite.** Todos os itens de menu renderizam <a href>; Ctrl+clique abre nova aba; `getAllByRole('link')` lista os destinos da sidebar nos testes; aria-current='page' so no item exato.

### 147. Sino do cabecalho mobile leva ao Perfil e mostra bolinha fixa: alinhar com o NotificationCenter

- **Impacto:** medio · **Esforço:** M · **Checagem:** não checada
- **Onde:** `src/components/MobileHeader.tsx:84` · paridade desktop/mobile e texto de link

**Como está hoje**

```
src/components/MobileHeader.tsx:82-89: `<motion.button onClick={() => navigate("/profile")} aria-label="Notificacoes">` com `<span className="absolute top-2 right-2 w-2 h-2 bg-primary rounded-full" />` sempre visivel (:89). No desktop existe o NotificationCenter completo com contagem e aria-label dinamico (NotificationCenter.tsx:220 `Notificacoes (N nao lidas)`), montado em DashboardHeader.tsx:123/202 (so na Home). Em todas as paginas com PageShell no celular o usuario ve um sino 'Notificacoes' que abre o Perfil e uma bolinha que nunca some.
```

**Proposta.** Trocar o botao por <NotificationCenter /> (Popover vira Sheet/Drawer no mobile) ou, no minimo, ligar a bolinha ao unreadCount real e remover quando 0; nome acessivel igual ao destino ('Notificacoes, N nao lidas'). Se o destino continuar sendo outra tela, renomear para o que faz. Borda: NotificationCenter ja trata teclado (role=button com guarda de e.target, linhas 80-95), reaproveitar.

**Exemplo prático.**

Colaboradora no celular em /loja ve a bolinha, toca no sino e cai no Perfil sem nenhuma notificacao - perde o contexto; depois abre a lista de notificacoes na propria tela e o leitor anuncia '2 nao lidas'.

const { unreadCount } = useNotifications();
<NotificationCenter trigger={<Button aria-label={`Notificacoes${unreadCount?`, ${unreadCount} nao lidas`:''}`}>...}/>

**Benefícios.** Paridade: o canal de reconhecimento/kudos/conquistas chega ao colaborador mobile em qualquer tela; some a falsa urgencia permanente; nome do controle passa a ser verdadeiro (WCAG 2.4.4/3.2.4).

**Referência.** WCAG 2.2 3.2.4 Consistent Identification: https://www.w3.org/WAI/WCAG22/Understanding/consistent-identification.html ; Material Design 3 Badges: https://m3.material.io/components/badges/accessibility

**Aceite.** No mobile em /loja o sino abre a lista de notificacoes (nao navega para /profile); bolinha so com unreadCount>0 e aria-label com contagem.

### 148. Paridade dos menus: Loja e Ponto fora do bottom nav mobile e itens de admin visiveis para todos

- **Impacto:** medio · **Esforço:** M · **Checagem:** não checada
- **Onde:** `src/components/mobile/MobileBottomNav.tsx:15` · paridade desktop/tablet/mobile

**Como está hoje**

```
Tres listas de navegacao divergentes, todas hardcoded e sem filtro por papel (grep `isAdmin|role` em MobileDrawer.tsx, MobileBottomNav.tsx e AppSidebar.tsx = vazio): MobileBottomNav.tsx:15-31 tem 4 abas + 8 em 'Mais' sem Loja, Ponto, Duelos, Mentoria nem Pontos/Recompensas; inclui `Painel Admin` (/admin) para qualquer usuario (:29). MobileDrawer.tsx:26-58 lista ~30 itens (Admin Quiz, Auditoria, Analytics, Painel Admin, Relatorios...) tambem sem filtro; AppSidebar.tsx:60-126 tem outros grupos (Loja so em 'Recompensas', :125). Colaborador comum clica 'Auditoria' e e barrado por ProtectedRoute (App.tsx:~236 requiredRole="admin").
```

**Proposta.** Criar src/lib/navigation.ts com uma unica lista tipada {label, path, icon, group, roles, mobilePriority} consumida por Sidebar, Drawer, bottom nav, breadcrumb e CommandPalette; filtrar por papel com o hook de role existente; bottom nav = 4 destinos de maior uso + 'Mais' (Home, Loja, Missoes/Metas, Ligas) conforme metrica de uso. Borda: gestor enxerga itens de manager, admin tudo; item ativo em sub-rota; lista longa do Drawer agrupada com headings (nao 30 botoes planos).

**Exemplo prático.**

Colaborador de vendas no celular quer a Loja: hoje precisa Menu hamburguer -> rolar 20 itens ou 'Mais' que nao a tem; depois 'Loja' esta a 1 toque no bottom nav. E nao ve mais 'Auditoria'/'Painel Admin' que so geram redirecionamento.

export const NAV: NavItem[] = [{label:'Loja',path:'/loja',roles:['user'],mobile:true,...}];
const items = NAV.filter(i=>canSee(i.roles, role));

**Benefícios.** Menos telas inuteis para leitor de tela (30 itens, metade inacessivel ao papel), caminho curto ate o fluxo de resgate (receita de engajamento), um so lugar para manter rotas (evita links quebrados como /shop).

**Referência.** Material Design 3 Navigation bar (3-5 destinos): https://m3.material.io/components/navigation-bar/guidelines ; Apple HIG Tab bars: https://developer.apple.com/design/human-interface-guidelines/tab-bars ; NN/g Mobile navigation: https://www.nngroup.com/articles/mobile-navigation-patterns/

**Aceite.** Um unico modulo de rotas importado por sidebar/drawer/bottom nav/busca; teste: usuario com papel 'user' nao tem link para /admin, /audit, /analytics nos tres menus; Loja presente na barra inferior mobile.

---

## Bloco 9 — Otimização de fluxos complexos

### 149. Auto-save local do QuestBuilder e aviso ao sair com dados

- **Impacto:** medio · **Esforço:** S · **Checagem:** checado
- **Onde:** `src/pages/QuestBuilder.tsx:26` · auto-save e aviso antes de perder dado

**Como está hoje**

```
QuestBuilder.tsx:26-41 guarda 15 campos em useState (title, description, steps, tags...) sem persistencia nem guarda de saida; grep de `useUnsavedChanges|beforeunload|localStorage` neste arquivo = nenhum resultado. O hook existe (src/hooks/useUnsavedChanges.ts:10) mas so e usado em Mentoria.tsx:796 (`useUnsavedChanges(hasUnsavedChanges);`). PageShell tem `backFallback="/manager"` (QuestBuilder.tsx:79) que volta sem perguntar.
```

**Proposta.** Criar hook `useDraftAutosave(key, state)` que grava JSON em localStorage (debounce 800 ms, try/catch, chave `quest-draft:{userId}:{editId|new}`), restaura na montagem com banner 'Retomar rascunho de 14:32? [Retomar] [Descartar]' e limpa no save bem-sucedido. Ligar `useUnsavedChanges(isDirty)` para fechar aba. Borda: localStorage bloqueado (modo privado) -> funciona sem draft; rascunho com mais de 7 dias expira; dois dispositivos nao sincronizam (aceitavel, documentar).

AJUSTE DA REVISAO: Proposta válida, mas com 3 erros técnicos e a prioridade invertida.

1. Chave errada: a chave `quest-draft:{userId}:{editId|new}` pressupõe modo edição, que NÃO existe — rota única `/quest-builder` sem param (src/App.tsx:233) e insert fixo (QuestBuilder.tsx:56). Use `quest-draft:v1:{user.id}` e versione o schema (campo `v`) para rascunho antigo não explodir o JSON.parse depois de mudar os campos.

2. O aviso de saída não resolve o que o estado_atual acusa: `useUnsavedChanges` só cobre reload/fechar aba (`useBeforeUnload` + listener `beforeunload`, useUnsavedChanges.ts:16-38). O "volta sem perguntar" do `backFallback` é navegação SPA (PageShell.tsx:80 → DesktopBackButton.tsx:30 `goBack()` de `useSmartBack`) e beforeunload nunca dispara aí; `useBlocker` não funciona porque App usa `BrowserRouter` (App.tsx:319), não data router. Ou retire essa frase do estado_atual, ou acrescente um AlertDialog explícito no clique de voltar (custo extra, não é "ligar o hook").

3. `isDirty` não pode usar o bloco 26-41 inteiro: `showPreview`, `isSaving` e `saveSuccess` (linhas 39-41) são estado de UI — `showPreview` já começa `true` e marcaria a página como suja na montagem, disparando o diálogo nativo em toda recarga. Derive de um snapshot dos 13 campos de dado.

4. No snippet, `value` nas deps do `useEffect` é objeto/array novo a cada render: o efeito re-roda sempre. Serialize antes e use a string como dep. Limpe a chave no sucesso de `handleSave`, antes do `navigate("/manager")` (QuestBuilder.tsx:70-73), e no "Descartar".

5. Banner: `role="status"` + `aria-live="polite"`, botões reais (não div clicável) e sem roubar foco — PageShell faz `window.scrollTo(0, 0)` na montagem (PageShell.tsx:65-67). Nessa forma não conflita com Radix, nem com rota, atalho ou SkipLinks.

6. Prioridade: antes do autosave local, corrija QuestCard.tsx:86 — "Editar Quest" manda `?edit={id}` e o QuestBuilder ignora, criando quest duplicada e deixando todo rascunho salvo no servidor inacessível. Isso perde mais trabalho de gestor que a queda de aba, e é pré-requisito para a chave com `editId` que a proposta queria.

Impacto medio (não alto): só gestores (`requiredRole="manager"`, App.tsx:233) e já existe "Salvar Rascunho" a um clique. Esforço S: página de 118 linhas, hook de saída já pronto.

**Exemplo prático.**

Gestor monta quest com 6 passos no desktop, o notebook dorme e a aba recarrega: hoje perde tudo; depois ve o banner e retoma.
```ts
function useDraftAutosave<T>(key:string, value:T){
  useEffect(()=>{const t=setTimeout(()=>{try{localStorage.setItem(key,JSON.stringify({v:value,at:Date.now()}))}catch{}},800);return()=>clearTimeout(t)},[key,value]);
}
```

**Benefícios.** Negocio: menos retrabalho de gestores, mais quests publicadas. Usuario: zero perda por queda de bateria/aba.

**Referência.** WCAG 2.2 SC 3.3.4 Error Prevention (Legal, Financial, Data) e SC 3.3.7 Redundant Entry: https://www.w3.org/WAI/WCAG22/Understanding/redundant-entry.html

**Aceite.** Digitar titulo, recarregar a pagina e ver o banner de retomada com o titulo; salvar com sucesso remove a chave do localStorage; fechar a aba com campos preenchidos dispara o dialogo nativo.

<details><summary>Checagem do estado atual</summary>

Confere, com 1 erro de linha e 1 omissão grave. (1) QuestBuilder.tsx:26-41 = 16 `useState` sem persistência: `const [title, setTitle] = useState("");` ... `const [saveSuccess, setSaveSuccess] = useState(false);`. (2) grep no arquivo de `useUnsavedChanges|beforeunload|localStorage` = 0 ocorrências (só `PageShell` nas linhas 10/80/116). (3) O hook existe: src/hooks/useUnsavedChanges.ts:10 `export function useUnsavedChanges(isDirty: boolean, message = "Você tem alterações não salvas...")`, e o único uso em produção é src/pages/Mentoria.tsx:796 `useUnsavedChanges(hasUnsavedChanges);` (o resto é src/test/useUnsavedChanges.test.tsx). (4) Não há autosave/draft local em nenhum lugar do front: `grep -rn "localStorage.setItem" src | grep -i "draft|rascunho|form"` = 0; nada no shadcn/Radix cobre isso. (5) Erro: `backFallback="/manager"` está em QuestBuilder.tsx:80, não 79. (6) OMISSÃO: src/components/manager/QuestCard.tsx:86 `onClick={() => navigate(`/quest-builder?edit=${quest.id}`)}` ("Editar Quest"), mas QuestBuilder não tem `useSearchParams` e sempre faz INSERT (QuestBuilder.tsx:56 `supabase.from("custom_quests").insert({...})`) — editar quest existente cria duplicata, e o "Salvar Rascunho" (status `draft`, QuestBuilder.tsx:86) nunca pode ser reaberto. (7) A rota é só `/quest-builder` com `requiredRole="manager"` (src/App.tsx:233) — público afetado = gestores, não base toda. (8) `BrowserRouter` em src/App.tsx:319, logo `useBlocker` do react-router v6 não está disponível nesta app.

</details>

### 150. Rascunho persistente e validacao em tempo real no editor de modulos de trilha

- **Impacto:** medio · **Esforço:** S · **Checagem:** checado
- **Onde:** `src/components/trails/TrailModuleEditor.tsx:124` · auto-save + validacao por campo

**Como está hoje**

```
TrailModuleEditor.tsx:124-131 valida so em handleSave: `const result = validateModuleDraft(editing.draft); setErrors(result.errors); if (!result.valid) { toast.error("Revise os campos destacados antes de salvar");`. O draft vive em `useState<EditingState>` (84) e e descartado em 310-315. ModuleDraftForm.tsx (379 linhas) edita quiz com varias perguntas (166-275), flashcards (277-333) e checklist (335-370) sem nenhum rascunho local.
```

**Proposta.** (1) Persistir `editing.draft` em localStorage por `trailId:moduleId|new` com debounce e restaurar ao reabrir o dialogo; (2) rodar `validateModuleDraft` no blur de cada campo e mostrar erro inline sem esperar o save; (3) contador 'N perguntas, N sem resposta correta'. Borda: draft do modulo 'new' e unico por trilha; ao salvar limpar; conflito se o modulo foi editado por outro admin (comparar updated_at e avisar).

AJUSTE DA REVISAO: Impacto inflado para "alto": público é só admin/gestor (TrailDetail.tsx:135), o draft sobrevive a save que falha (TrailModuleEditor.tsx:144-160) e a janela de perda é só dismiss acidental ou reload. Medio.

Corte 2 das 3 partes e o escopo cai para S:

1. MANTER, com restrição: persistir em localStorage SOMENTE `editing.mode === "create"`. Persistir o modo "edit" é perigoso — um draft velho restaurado sobre um módulo já alterado por outro admin sobrescreve conteúdo no `updateModule` (src/services/trailsService.ts:399-401); e a checagem de `updated_at` proposta não resolve de verdade porque `src/hooks/useTrails.ts:161-173` manda `Partial<TrailModule>` sem compare-and-set (sem `.eq("updated_at", ...)` o write é last-write-wins). Com chave `module-draft:${trailId}:new` não existe conflito a tratar: some a borda inteira. Limpar a chave no sucesso (dentro do try, junto do `setEditing({ mode: "closed" })` em TrailModuleEditor.tsx:156) e no descarte explícito.

2. VALIDAÇÃO NO BLUR como está descrita quebra a UX: `validateModuleDraft` (trailAuthoring.ts:153) é validação do draft inteiro — chamar no blur e fazer `setErrors(result.errors)` pinta erro em TODO campo ainda não preenchido (título, body, video_url) na primeira saída de campo. Se fizer, guarde um `Set<string>` de campos tocados e faça merge só das chaves tocadas. O defeito real e menor aqui é outro: `errors` nunca é recalculado no `onChange` (TrailModuleEditor.tsx:332 só chama `setEditing`), então a mensagem fica congelada até o próximo clique em Salvar. Limpar a chave do erro no patch do campo resolve 90% do incômodo com ~3 linhas. Faltam também `aria-invalid`/`aria-describedby`: `FieldError` (ModuleDraftForm.tsx:27-34) usa `role="alert"` solto e os `Input`/`Textarea` não apontam para ele — com validação a cada blur isso vira anúncio repetido no leitor de tela. Não quebra nada do Radix (nenhum componente Radix é tocado; o dialog interno é irmão do externo, não aninhado).

3. DESCARTAR o contador "N sem resposta correta": conta estado impedido pelo clamp em ModuleDraftForm.tsx:243-249. Se quiser contador, use "N perguntas, N com alternativa vazia" — `quizQuestionSchema` não barra opção em branco (trailAuthoring.ts:63 `questions: z.array(quizQuestionSchema).optional()`), esse é o furo que passa pelo save.

Bug adjacente achado no caminho, maior que o auto-save para "não perder conteúdo": `useCreateModule` (src/hooks/useTrails.ts:150-159) não tem `onError`, mas TrailModuleEditor.tsx:158-160 captura o erro com `catch {}` e o comentário "Toast already surfaced by the mutation hooks" — falso no modo criar. RLS negada ou rede caída ao criar módulo = silêncio total, botão volta de "Salvando..." para "Salvar módulo" sem nenhuma mensagem. Fix de 3 linhas, impacto maior que o rascunho.

**Exemplo prático.**

Admin digita 10 perguntas de quiz, fecha o dialogo sem querer (ver proposta de descarte) ou perde a conexao: hoje reescreve tudo; depois reabre 'Novo modulo' e ve 'Rascunho restaurado'.
```ts
const key=`module-draft:${trailId}:${editing.mode==='edit'?editing.moduleId:'new'}`;
```

**Benefícios.** Negocio: conteudo de treinamento (o ativo mais caro) nao e perdido. Usuario: admin edita sem medo.

**Referência.** WCAG 2.2 SC 3.3.7 Redundant Entry; Material Design 3 text-field error states https://m3.material.io/components/text-fields/guidelines

**Aceite.** Preencher titulo e 2 perguntas, recarregar, reabrir Novo modulo: dados restaurados; erro de campo aparece ao sair do campo; salvar remove o rascunho.

<details><summary>Checagem do estado atual</summary>

Confere no núcleo, com duas premissas falsas. VERDADE: src/components/trails/TrailModuleEditor.tsx:84 `const [editing, setEditing] = useState<EditingState>({ mode: "closed" });` (draft só em memória); TrailModuleEditor.tsx:126-131 `const result = validateModuleDraft(editing.draft); setErrors(result.errors); if (!result.valid) { toast.error("Revise os campos destacados antes de salvar");` (valida só no save); TrailModuleEditor.tsx:310-315 `if (!next) { setEditing({ mode: "closed" }); setErrors({}); }` (descarta sem confirmar, Esc/clique fora fecham); src/components/trails/ModuleDraftForm.tsx tem 379 linhas e nenhum localStorage — quiz 166-275, flashcard 277-333, checklist 335-370. FALSO 1 — "perde a conexao: hoje reescreve tudo": em TrailModuleEditor.tsx:144-160 o `setEditing({ mode: "closed" })` só roda APÓS o `await` bem-sucedido, então save que falha mantem o dialog aberto com as 10 perguntas intactas; a perda real só ocorre em dismiss acidental do dialog ou reload. FALSO 2 — o contador "N sem resposta correta" conta estado que a UI já impede: ModuleDraftForm.tsx:243-249 `const correct = question.correct >= options.length ? options.length - 1 : question.correct;` faz clamp ao remover alternativa, e src/lib/trailAuthoring.ts:104-112 só emite "A alternativa correta não existe" quando `correct >= question.options.length`; com radio e default `correct: 0` (trailAuthoring.ts:252) esse erro é inalcançável. Nada equivalente existe pronto: src/hooks/useUnsavedChanges.ts só avisa no beforeunload e é usado apenas em src/pages/Mentoria.tsx:796 — não salva rascunho; não há helper de storage em src/lib (só playerResume.ts, de player de vídeo). Alcançabilidade OK: src/pages/TrailDetail.tsx:535-541 renderiza o editor sob `canAuthor` (TrailDetail.tsx:135 `const canAuthor = isAdmin || isManager;`), rota `/trails/:id` registrada em src/App.tsx:238, e a gravação é tabela direta (src/services/trailsService.ts:364-366 `.from("trail_modules")`) — sem edge function/allowlist no caminho.

</details>

### 151. 'Salvar e criar outro' e 'Duplicar' nas telas de cadastro repetitivo

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/components/shop-admin/RewardFormDialog.tsx:218` · atalho para repetir ultima acao

**Como está hoje**

```
So modulo de trilha tem duplicar: TrailModuleEditor.tsx:176 `toast.success("Módulo duplicado")`. Mas ao criar, :151-156 faz `toast.success("Módulo criado com sucesso!"); setEditing({ mode: "closed" })`. RewardFormDialog.tsx:218-224 tem apenas Cancelar/Salvar; CreateMarketDialog.tsx:89-95 fecha e zera os campos; QuestBuilder.tsx:72 redireciona. QuestCard.tsx:86 nao tem 'Duplicar'.
```

**Proposta.** Adicionar botao secundario 'Salvar e criar outro' que mantem o dialogo aberto, limpa so os campos unicos (nome/descricao) e preserva categoria, raridade, preco e estoque; mais 'Duplicar' no menu de quest/recompensa/mercado (copia com sufixo ' (copia)' e abre ja em edicao). Borda: nao copiar contadores (participantes, estoque vendido); chave de idempotencia por clique.

**Exemplo prático.**

Admin cadastra 12 brindes da mesma categoria na Loja (ShopAdmin): hoje 12 x (abrir, preencher 8 campos, salvar); depois preenche 2 campos por item.
```tsx
<Button type="button" variant="secondary" onClick={() => submit({ keepOpen: true })}>Salvar e criar outro</Button>
```

**Benefícios.** Negocio: onboarding de catalogo mais rapido. Usuario: menos cliques repetidos.

**Referência.** NN/g, Efficiency / flexibility and efficiency of use (heuristica 7): https://www.nngroup.com/articles/ten-usability-heuristics/

**Aceite.** Salvar e criar outro grava, mostra toast, mantem categoria/preco e limpa nome; Duplicar abre copia com ' (copia)' sem id.

### 152. Selecao em lote de usuarios coerente entre filtros/paginas e 'selecionar todos os N filtrados'

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/components/admin/UsersManager.tsx:100` · acao em lote

**Como está hoje**

```
UsersManager.tsx:37 `selectedUsers` persiste ao mudar filtro/pagina (163-174 e 258-259 so chamam setCurrentPage); handleSelectAll (100-102) compara com `paginatedUsers.length` e seleciona so a pagina: `setSelectedUsers(selectedUsers.length === paginatedUsers.length ? [] : paginatedUsers.map(...))`. Se houver ids de outras paginas selecionados, o checkbox do cabecalho (208) fica incoerente e o lote atinge usuarios nao visiveis.
```

**Proposta.** Regra: o checkbox do cabecalho usa estado indeterminado quando parcial; ao selecionar a pagina inteira aparecer faixa 'Selecionados 20 desta pagina. [Selecionar os 143 que batem com o filtro]'; mudar filtro limpa a selecao (ou avisa 'N selecionados fora do filtro'). A barra em lote (186-197) mostra sempre a contagem real que sera afetada. Borda: limite maximo por lote (ex.: 200) com mensagem.

**Exemplo prático.**

RH filtra departamento 'Vendas' (60 pessoas, 3 paginas) e quer atribuir a role 'manager' a todos: hoje seleciona pagina a pagina; depois um clique em 'Selecionar os 60'.
```tsx
<Checkbox checked={all?true:some?'indeterminate':false} />
{pageAll && !all && <Button variant="link" onClick={()=>setSelectedUsers(filteredUsers.map(u=>u.id))}>Selecionar os {filteredUsers.length}</Button>}
```

**Benefícios.** Negocio: gestao de acessos 5-10x mais rapida em empresas maiores. Usuario: sabe exatamente quem sera afetado.

**Referência.** Material Design 3, Selection patterns https://m3.material.io/foundations/interaction/selection ; NN/g Bulk actions: https://www.nngroup.com/articles/bulk-actions/ (verificar URL, nao acessada)

**Aceite.** Mudar o filtro zera a selecao; 'Selecionar todos os N' seleciona o conjunto filtrado; a contagem na barra bate com `userIds.length` enviado a mutacao.

### 153. Mostrar falhas parciais e permitir 'tentar so os que falharam' nas acoes em lote

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/components/admin/UsersManager.tsx:267` · acao em lote (feedback de erro)

**Como está hoje**

```
useAdminUsers.ts:233-236 retorna `{ successful, failed, total: userIds.length }` via Promise.allSettled, mas UsersManager.tsx:267 faz `toast.success(`Role atribuído para ${result.successful} usuário(s)`); setBulkRoleDialog(false); setSelectedUsers([])` e as linhas 268-269 igual: `failed` nunca e lido e a selecao e limpa mesmo com falhas. Os ids que falharam nao sao retornados.
```

**Proposta.** Mutacoes de lote devem retornar `failedIds` com motivo. UI: se failed>0, toast.warning 'Atribuido a 18 de 20. [Ver falhas]' abrindo lista; manter apenas os falhos selecionados e oferecer 'Tentar novamente'. Remover o catch generico 'Erro ao atribuir roles' para o caso total. Borda: skipped (usuario ja tinha role, useAdminUsers.ts:221-223) contado a parte, nao como sucesso nem falha.

**Exemplo prático.**

Admin atribui departamento a 20 pessoas; 2 falham por RLS: hoje ve 'adicionado(s): 18' sem saber quem ficou de fora; depois a selecao fica com os 2 e um botao Tentar novamente.
```ts
return { ok: results.filter(r=>r.status==='fulfilled').length, failed: results.flatMap((r,i)=>r.status==='rejected'?[{id:userIds[i],reason:String(r.reason)}]:[]) };
```

**Benefícios.** Negocio: evita usuarios sem permissao/departamento sem ninguem notar (afeta ranking por departamento). Usuario: confianca na acao em lote.

**Referência.** NN/g Error-message guidelines https://www.nngroup.com/articles/error-message-guidelines/ ; WCAG 2.2 SC 3.3.3 Error Suggestion

**Aceite.** Forcar falha em 1 de 3 ids: toast avisa 2 de 3, a selecao permanece com 1 id e o botao reenvia so ele.

### 154. Importacao em lote de perguntas: depois de falha parcial, remover as ja salvas e oferecer reenvio so das falhas

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/components/wager/WagerBulkImportDialog.tsx:70` · acao em lote + retomada

**Como está hoje**

```
WagerBulkImportDialog.tsx:70-85 `const result = await importMutation.mutateAsync(importable.map(row => row.draft)); if (result.failures.length === 0) { toast.success(...); setOpen(false); setReport(null); } else { toast.warning(`${result.saved} salva(s); ${result.failures.length} falharam (${result.failures.slice(0,3).map(f=>f.date).join(", ")}).`) }`. No ramo parcial o dialogo continua aberto com o mesmo `report` (importable inclui as ja salvas) e o aviso lista so 3 datas; novo clique em Importar reenvia tudo e gera conflito de data para as salvas.
```

**Proposta.** No ramo parcial: remover do `report` as linhas salvas, marcar as falhas com o motivo na propria tabela (que ja renderiza errors, linhas 161-181) e trocar o botao para 'Reenviar N que falharam'. Oferecer 'Baixar CSV de falhas' para corrigir offline. Mostrar o resumo completo, nao so 3 datas. Borda: ids de conflito de data resolvidos pelo servidor.

**Exemplo prático.**

Admin importa 30 perguntas; 4 falham: hoje ve toast com 3 datas e se clicar de novo gera conflitos; depois a lista mostra as 4 com motivo e botao 'Reenviar 4'.
```ts
setReport(r => ({...r, valid: r.valid.filter(row => failedDates.has(row.draft.date))}));
```

**Benefícios.** Negocio: agenda de perguntas diarias sem buracos nem duplicatas. Usuario admin corrige so o necessario.

**Referência.** NN/g Error-message guidelines https://www.nngroup.com/articles/error-message-guidelines/ ; Material Design 3 Forms error handling

**Aceite.** Forcar falha em 2 de 5: tabela mostra so 2 com motivo; Reenviar processa apenas essas; zero erros de conflito.

### 155. Guardar a aba do painel admin na URL (deep link, voltar e recarregar)

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/pages/AdminPanel.tsx:81` · estado de fluxo na URL

**Como está hoje**

```
AdminPanel.tsx:81 `const [activeTab, setActiveTab] = useState("overview");` e :131 `<Tabs value={activeTab} onValueChange={setActiveTab}>` com ~tabs em `AdminTabsList`. Estado so em memoria: F5, botao voltar do navegador e link compartilhado voltam para 'overview'.
```

**Proposta.** Trocar por `useSearchParams` (`?tab=metrics`), com valor default 'overview', `replace: true` ao trocar de aba para nao poluir o historico, e validacao contra lista de abas conhecidas (valor invalido cai em overview). Borda: aba que o usuario nao tem permissao para ver cai em overview com aviso. Permite links diretos de alertas e notificacoes para uma aba especifica.

**Exemplo prático.**

Admin edita permissoes (aba 'Usuarios'), da F5 ou volta de uma pagina de detalhe: hoje cai em Visao geral; depois permanece em /admin?tab=users.
```tsx
const [sp,setSp]=useSearchParams(); const tab=TABS.includes(sp.get('tab')??'')?sp.get('tab')!:'overview';
<Tabs value={tab} onValueChange={v=>setSp({tab:v},{replace:true})}>
```

**Benefícios.** Negocio: suporte pode mandar link direto para a aba certa. Usuario admin em tela densa nao se perde.

**Referência.** NN/g, Tabs used right https://www.nngroup.com/articles/tabs-used-right/ ; web.dev (URL como estado) https://web.dev/articles/url-state (verificar)

**Aceite.** Selecionar aba Metricas muda a URL para ?tab=metrics; F5 mantem; voltar do navegador retorna a pagina anterior (nao a aba anterior); valor invalido cai em overview.

### 156. Guardar navegacao interna (links, menu, voltar) em formularios sujos, nao so o fechamento da aba

- **Impacto:** medio · **Esforço:** M · **Checagem:** checado
- **Onde:** `src/hooks/useUnsavedChanges.ts:10` · aviso antes de perder dado em navegacao SPA

**Como está hoje**

```
useUnsavedChanges.ts:14-37 so registra `useBeforeUnload` e `window.addEventListener("beforeunload", ...)` (dois handlers redundantes para o mesmo evento); nao intercepta troca de rota interna. Usado so em Mentoria.tsx:796. App.tsx:319 usa `<BrowserRouter` (router nao-data), com react-router-dom ^7.18.6 (package.json:98), onde `useBlocker` nao funciona. LuckyWheelAdmin.tsx:94-95 (`const dirtyIds = Object.keys(edits); const isDirty = dirtyIds.length > 0;`) e WagerQuestionAdminPage.tsx:493 (`isDirty={budgetDirty}`) tem estado sujo mas nenhuma guarda.
```

**Proposta.** Duas opcoes: (a) migrar App.tsx para `createBrowserRouter`/`RouterProvider` e usar `useBlocker(isDirty)` com AlertDialog; (b) mais barata e sem mexer no router: contexto `NavigationGuardProvider` consultado por PageShell (botao voltar), AppSidebar e MobileBottomNav antes de `navigate`. Remover o handler duplicado. Aplicar em Mentoria, LuckyWheelAdmin, WagerQuestionAdminPage, QuestBuilder. Borda: guarda desligada apos save; navegar para a mesma rota nao pergunta.

AJUSTE DA REVISAO: Impacto inflado: de "alto" para "medio". A superfície real é administrativa e pequena — só 7 arquivos em `src/` mencionam dirty/unsaved (`grep -rl "isDirty|hasUnsavedChanges|dirty" src/pages src/components`), dos quais 2 são de incidentes (`IncidentMetrics.tsx`, `Postmortems.tsx`) e 1 já guardado (`Mentoria.tsx:796`). Nenhum fluxo de massa (loja, missões, trilhas, ponto, kudos) tem formulário longo em risco. Protege admin/gestor, não colaborador.

A opção (a) da proposta é inviável no escopo declarado (L): migrar para `createBrowserRouter` obriga a reescrever as 89 rotas e desmontar `AnimatePresence`+`AnimatedRoutes` (`src/App.tsx:311-314`) e os providers que hoje vivem dentro do `<BrowserRouter>` (`:321-326`: `GlobalErrorBoundary`, `OnboardingTourProvider`, `ScrollRestorationProvider`, `Suspense`, `TopLoadingBar`, `TourSpotlight`...). É XL e arrisca a transição de página de todo o app para proteger 3 telas. Descarte (a).

A opção (b) está certa na direção, mas vaza mais do que a proposta admite — e vazamento é pior que ausência, porque ensina confiança falsa. Hoje há 95 chamadas `navigate(` em 55 arquivos e 39 componentes importando `react-router-dom` (`<Link>`). Guardar só PageShell + sidebar + bottom nav deixa fora: `CommandPalette`/`GlobalSearch`, todo `<Link>`, e o botão voltar real do navegador/Android (popstate) — que **nenhuma** solução sem data router intercepta. O swipe de borda também escapa: `src/hooks/useSwipeNavigation.ts:33-36` chama `goBack()`, que é `src/hooks/useNavigationHelpers.ts:20-24` `navigate(-1)` / `navigate(fallbackPath)`.

Escopo que recomendo (esforço M, nesta ordem):
1. Remover o handler duplicado (`useUnsavedChanges.ts:29-39`), mantendo só o `useBeforeUnload`. Os 4 testes de `src/test/useUnsavedChanges.test.tsx:37-58` continuam passando, porque eles checam `event.defaultPrevented` e o `e.preventDefault()` está no callback que sobra (`:19`).
2. Aplicar o hook que **já existe** em `LuckyWheelAdmin` (`isDirty` de `:95`), `QuestBuilder` e `WagerQuestionAdminPage` (`budgetDirty`). Isso é diff de 1 linha por página e já cobre fechar aba/recarregar — a maior parte do benefício, hoje.
3. Só então o `NavigationGuardProvider`, interceptando os 3 pontos reais de `navigate` (`src/components/sidebar/SidebarNavGroup.tsx:49`, `src/components/mobile/MobileBottomNav.tsx:52`, `src/hooks/useNavigationHelpers.ts:20-24` — este último cobre `DesktopBackButton`, `MobileBackButton` e o swipe de uma vez, melhor que mexer no `PageShell`).

Correções técnicas obrigatórias na proposta: trocar `AppSidebar.tsx` por `sidebar/SidebarNavGroup.tsx:49`; trocar `src/components/MobileBottomNav.tsx` por `src/components/mobile/MobileBottomNav.tsx:52`; corrigir a versão para `^7.18.7`; apagar o snippet de `useBlocker` (não compila sob `<BrowserRouter>`); e declarar no aceite que o botão voltar do navegador **não** será coberto — senão o aceite é impossível de cumprir.

Não quebra acessibilidade: `AlertDialog` do Radix (`src/components/ui/alert-dialog.tsx`) com foco preso e Esc é o padrão correto; nenhuma rota ou atalho é alterado pelo escopo acima.

**Exemplo prático.**

Admin edita pesos da roleta (LuckyWheelAdmin), clica em 'Loja' na sidebar: hoje perde as edicoes em silencio; depois ve 'Sair sem salvar 3 alteracoes?'.
```tsx
const blocker = useBlocker(({currentLocation,nextLocation}) => isDirty && currentLocation.pathname!==nextLocation.pathname);
```

**Benefícios.** Negocio: protege edicoes administrativas. Usuario: nao perde trabalho ao clicar no menu.

**Referência.** React Router useBlocker (requer data router): https://reactrouter.com/en/main/hooks/use-blocker ; NN/g, Confirmation dialogs: https://www.nngroup.com/articles/confirmation-dialog/

**Aceite.** Com LuckyWheelAdmin sujo, clicar em qualquer item do menu abre a confirmacao; 'Ficar' mantem a pagina; apos salvar navega sem perguntar.

<details><summary>Checagem do estado atual</summary>

Os fatos conferem, com 2 erros de detalhe.

CONFERE (lido agora, commit 33842ee):
- Dois handlers para o mesmo evento: `src/hooks/useUnsavedChanges.ts:15` `useBeforeUnload(` + `:37` `window.addEventListener("beforeunload", handler);` (o segundo com comentário `:28` "Native beforeunload for extra safety"). Ambos guardados por `isDirty` (`:18` e `:30`), então a duplicação é redundante, não bug de comportamento.
- Nenhuma interceptação de rota interna: `grep "useBlocker|NavigationGuard|usePrompt" src/` = 0 ocorrências.
- Único consumidor: `src/pages/Mentoria.tsx:796` `useUnsavedChanges(hasUnsavedChanges);` (dirty definido em `:790-795`).
- Router não-data: `src/App.tsx:319` `<BrowserRouter` e `:339` `</BrowserRouter>`.
- `useBlocker` realmente não funciona aí: `node_modules/react-router/dist/development/chunk-6KYCQHYJ.mjs:6544` `let { router, basename } = useDataRouterContext("useBlocker");` — exige data router (invariant), confirmado na versão instalada (`react-router` 7.18.5 / `react-router-dom` 7.18.6).
- Estado sujo sem guarda: `src/pages/LuckyWheelAdmin.tsx:94-95` `const dirtyIds = Object.keys(edits); const isDirty = dirtyIds.length > 0;` e `src/pages/WagerQuestionAdminPage.tsx:493` `isDirty={budgetDirty}` — exatamente nessas linhas.
- `src/pages/QuestBuilder.tsx:26-38` tem 13 `useState` de formulário e nenhum `dirty`/guarda; `:72` `setTimeout(() => navigate("/manager"), 1500);`.

NÃO CONFERE:
1. `package.json:98` é `"react-router-dom": "^7.18.7"`, não `^7.18.6`.
2. Caminhos dos choke points estão errados: `src/components/AppSidebar.tsx` não chama `navigate(` nem `Link` — quem navega é `src/components/sidebar/SidebarNavGroup.tsx:49` `navigate(item.path);`. E `src/components/MobileBottomNav.tsx` não existe: é `src/components/mobile/MobileBottomNav.tsx:52` `navigate(path);`.

NÃO está resolvido em outro lugar: nada no shadcn/Radix faz isso. Há só pista visual de "não salvo" — `src/pages/LuckyWheelAdmin.tsx:166` (`Descartar`, `disabled={!isDirty}`) e `:170` (`Salvar`), e `src/components/wager/WagerMonthlyExposureCard.tsx:124-131` (`variant={isDirty ? "default" : "outline"}`) — botões que mudam de estado, mas nenhum aviso ao sair.

</details>

### 157. Quebrar o QuestBuilder em 3 etapas com progresso e validacao por etapa

- **Impacto:** medio · **Esforço:** M · **Checagem:** não checada
- **Onde:** `src/pages/QuestBuilder.tsx:48` · progresso por etapas e validacao por etapa

**Como está hoje**

```
QuestBuilder.tsx:104 renderiza `<BasicInfoSection/> <AdvancedSection/> <StepsSection .../>` em uma unica pagina; a validacao so ocorre no clique de salvar (50-51: `if (!title.trim()) { toast(... "Adicione um título.") ... }`), uma por vez via toast, sem destacar o campo. Nao ha indicador de passo atual/total (grep `Progress|step` so acha o tipo QuestStep, linha 14).
```

**Proposta.** Stepper 'Passo 2 de 3': 1 Basico (titulo, descricao, icone, dificuldade), 2 Recompensas e limites (XP, moedas, prazo, vagas, tags), 3 Passos e revisao (com a QuestPreview ja existente na linha 110). Botao Avancar valida so a etapa (zod por etapa) e mostra erro inline com aria-describedby e foco no primeiro campo invalido; Voltar nunca apaga dados. No desktop manter a previa lateral; no mobile esconder a previa (hoje `showPreview` default true, linha 39) e mostrar so na etapa 3. Borda: em edicao (?edit) todas as etapas ficam clicaveis no topo.

**Exemplo prático.**

Gestor no celular preenche titulo vazio e toca Avancar: o campo fica vermelho com 'Informe um título' e o foco vai nele; hoje so descobre ao tocar em Publicar no fim da pagina longa.
```tsx
const STEPS=[{id:'basic',schema:basicSchema},{id:'rewards',schema:rewardsSchema},{id:'steps',schema:stepsSchema}];
<Progress value={(step+1)/STEPS.length*100} aria-label={`Passo ${step+1} de ${STEPS.length}`}/>
```

**Benefícios.** Negocio: menos quests incompletas publicadas. Usuario: carga cognitiva menor, erro encontrado no lugar certo.

**Referência.** NN/g Wizards: https://www.nngroup.com/articles/wizards/ ; Material Design 3 Progress indicators: https://m3.material.io/components/progress-indicators/guidelines ; WCAG 2.2 SC 3.3.1 Error Identification

**Aceite.** Avancar com titulo vazio mantem na etapa 1, marca o campo e foca nele; indicador mostra 'Passo N de 3'; Voltar preserva valores; ultima etapa mostra resumo antes de Publicar.

### 158. Bloquear resgate sem saldo e sem conexao, com idempotencia e proximo passo pos-resgate

- **Impacto:** medio · **Esforço:** M · **Checagem:** não checada
- **Onde:** `src/pages/Shop.tsx:249` · validacao antes de enviar + fila/offline

**Como está hoje**

```
Shop.tsx:249-262: footer com `Abortar` e `CONFIRMAR AQUISIÇÃO`, o ultimo so com `disabled={purchaseMutation.isPending}` (259); nao ha checagem de `userCoins` vs preco (userCoins em :43) nem de rede. O resumo exibe saldo apos compra `(userCoins - (flashSalePrice ?? price)).toLocaleString()` (linha ~241), que pode ficar negativo. Sucesso: Shop.tsx:55 `onSuccess: () => { setSelectedReward(null); ...; triggerCelebration(rewardRarity); }` + toast em useShop.ts:62 (sem link para o pedido).
```

**Proposta.** (1) Desabilitar confirmar e mostrar 'Faltam 120 moedas' (com atalho para missoes) quando saldo < preco; (2) desabilitar com 'Sem conexao' quando offline; (3) enviar chave de idempotencia por abertura do dialogo para evitar duplo resgate em rede lenta (a RPC deve honrar; DDL = fluxo de banco); (4) apos sucesso, estado final no proprio dialogo: 'Resgate registrado #123. [Ver meus resgates] [Continuar comprando]' em vez de fechar de repente. Borda: preco flash expirado entre abrir e confirmar -> reabrir com preco novo e avisar.

**Exemplo prático.**

Colaborador com 300 moedas toca em item de 450: hoje confirma e so recebe erro do servidor; depois o botao vira 'Faltam 150 moedas' e leva a Quests.
```tsx
const price = flashSalePrice ?? selectedReward.price_coins;
const short = Math.max(0, price - userCoins);
<Button disabled={short>0||!isOnline||purchaseMutation.isPending}>{short>0?`Faltam ${short} moedas`:'Confirmar'}</Button>
```

**Benefícios.** Negocio: menos erro e suporte em resgates; fecha ciclo da loja (usuario sabe onde acompanhar). Usuario: sem frustracao no fim do fluxo.

**Referência.** NN/g Confirmation dialogs https://www.nngroup.com/articles/confirmation-dialog/ ; Material Design 3 Dialogs https://m3.material.io/components/dialogs/guidelines

**Aceite.** Saldo menor que preco: botao desabilitado com texto de falta; offline: desabilitado; apos sucesso o dialogo mostra o estado de concluido com link para historico.

### 159. Ativacao de 2FA em 3 passos com progresso, confirmacao dos codigos de backup e auto-envio

- **Impacto:** medio · **Esforço:** M · **Checagem:** não checada
- **Onde:** `src/components/auth/TwoFactorSetup.tsx:146` · barra de progresso por etapas (2FA)

**Como está hoje**

```
TwoFactorSetup.tsx mostra tudo numa tela: '1. Escaneie o QR Code' (146), bloco 'Códigos de Backup' (174-190, so botao copiar), '2. Digite o código do aplicativo' (194) com Input manual de 6 digitos e botao 'Verificar e Ativar' (205); `Cancelar` (209) so faz `setShowSetup(false)`. Sem indicador 'passo X de Y' e sem exigir que o usuario confirme ter guardado os codigos. No login, TwoFactorVerify.tsx:30-41 ja auto-envia ao completar 6 digitos; no setup nao.
```

**Proposta.** Stepper 'Passo 1 de 3 Escanear', '2 Confirmar codigo' (InputOTP com auto-envio como no login), '3 Guardar codigos de backup' (somente depois de ativado, com 'Baixar .txt', copiar e checkbox 'Guardei meus codigos' que habilita 'Concluir'). Cancelar no meio pede confirmacao e invalida o segredo gerado. Borda: usuario fecha a aba no passo 3 -> reexibir/regenerar codigos em Seguranca; permitir chave manual (copySecret ja existe, :77-87) para quem nao consegue escanear.

**Exemplo prático.**

Admin ativa 2FA no celular onde tambem esta o autenticador: escaneia nao funciona, usa a chave manual; ao fim ve os 10 codigos e so conclui ao marcar 'Guardei'.
```tsx
<ol aria-label="Progresso"><li aria-current={step===1}>1 Escanear</li><li>2 Confirmar</li><li>3 Backup</li></ol>
```

**Benefícios.** Negocio: menos contas travadas sem recuperacao. Usuario: fluxo previsivel de seguranca.

**Referência.** WCAG 2.2 SC 3.3.8 Accessible Authentication https://www.w3.org/WAI/WCAG22/Understanding/accessible-authentication-minimum.html ; NN/g Wizards https://www.nngroup.com/articles/wizards/

**Aceite.** Passos numerados com indicador; digitar 6 digitos valida sem clicar; concluir so apos marcar 'Guardei'; cancelar no meio pede confirmacao.

### 160. Ligar o ReauthProvider as acoes sensiveis e trocar confirm() nativo por dialogo padrao

- **Impacto:** medio · **Esforço:** M · **Checagem:** não checada
- **Onde:** `src/components/auth/TwoFactorSetup.tsx:67` · confirmacao e reautenticacao de acao destrutiva

**Como está hoje**

```
ReauthProvider.tsx implementa senha + etapa 2FA (37-135), mas grep `useReauth|requireReauth` em src/**/*.tsx so encontra o proprio provider, entao nenhuma tela o usa. Enquanto isso ha confirmacao nativa em: TwoFactorSetup.tsx:67 `if (confirm("Tem certeza que deseja desativar a autenticação de dois fatores?"))`, QuestsList.tsx:54 `if (confirm("Tem certeza?"))` (sem dizer o que sera excluido), LeaguesManager.tsx:78, AnnouncementPublisher.tsx:88, SurveyCreator.tsx:118, FeedbackCycleManager.tsx:81, EditWebhookDialog.tsx:107, CampaignImportHistory.tsx:56, CampaignTeamsPanel.tsx:206 (ratear premio coletivo). TrailModuleEditor.tsx:87,367 ja usa AlertDialog (`pendingDelete`).
```

**Proposta.** Criar `<ConfirmAction title consequence confirmLabel destructive />` (AlertDialog, texto com nome do item e consequencia, botao vermelho com verbo especifico 'Excluir quest') e migrar os 9 pontos. Para desativar 2FA, promover novo secret de webhook e ratear premio, envolver com `useReauth`. Borda: janela de reauth de 5 min para nao pedir senha a cada acao em lote; mobile: confirmacao em sheet inferior com alvo >= 44px.

**Exemplo prático.**

Gestor toca Excluir numa quest: hoje `confirm("Tem certeza?")` do navegador, sem nome; depois 'Excluir "Onboarding Vendas"? 12 participantes perdem o progresso. [Cancelar] [Excluir quest]'.
```tsx
const confirm = useConfirm();
if (await confirm({title:`Excluir "${q.title}"?`, description:'Participantes perdem o progresso.', confirmLabel:'Excluir quest', destructive:true})) deleteMutation.mutate(q.id);
```

**Benefícios.** Negocio: reduz exclusao acidental e fecha lacuna de seguranca (desativar 2FA sem senha). Usuario: entende a consequencia.

**Referência.** Material Design 3 Dialogs (alertas) https://m3.material.io/components/dialogs/guidelines ; Apple HIG Alerts https://developer.apple.com/design/human-interface-guidelines/alerts ; WCAG 2.2 SC 3.3.4

**Aceite.** grep `confirm(` em src retorna zero fora de testes; excluir quest mostra o nome; desativar 2FA pede senha.

### 161. Persistir o tour de onboarding no perfil e permitir retomar do passo onde parou

- **Impacto:** medio · **Esforço:** M · **Checagem:** não checada
- **Onde:** `src/contexts/OnboardingTourContext.tsx:57` · onboarding retomavel

**Como está hoje**

```
OnboardingTourContext.tsx:57 `const STORAGE_KEY = "onboarding-tours-completed";` com leitura em 64-72 e escrita em 74-80 apenas em localStorage; `currentStep` (63) e estado em memoria; `skipTour` (148-155) marca o tour como completo para sempre; tour abre sozinho por rota em 83-96 (`triggerOnFirstVisit`). Em novo aparelho ou limpeza de dados o tour reaparece; ao fechar no passo 4 de 7 nao retoma. TourLauncher.tsx:43/119 permite iniciar manualmente, mas sempre do passo 0. TourSpotlight.tsx:241 mostra 'Passo {currentStep + 1} de {activeTour?.steps.length}'.
```

**Proposta.** Guardar `{tourId, status: 'completed'|'dismissed', lastStep}` por usuario (coluna jsonb no perfil ou tabela, DDL = fluxo de banco) com cache em localStorage como fallback. 'Pular' marca 'dismissed' e o Launcher mostra 'Retomar tour (4/7)'. Nao reabrir automaticamente quando 'dismissed'. Borda: usuario sem rede grava local e sincroniza depois; trocar de rota no meio do tour nao reinicia.

**Exemplo prático.**

Colaborador novo faz o tour no desktop e vai ao celular: hoje ve o tour de novo; depois o app sabe que concluiu. Se pulou no passo 4, ve 'Retomar tour (passo 4 de 7)' no TourLauncher.
```ts
const start = tourState[tourId]?.lastStep ?? 0; setCurrentStep(start);
```

**Benefícios.** Negocio: onboarding medido e sem repeticao irritante, aumenta adocao de funcionalidades. Usuario: nao revive o tour em cada aparelho.

**Referência.** Material Design 3, Onboarding patterns (retorno do usuario) https://m3.material.io/foundations/onboarding ; NN/g Onboarding tutorials vs contextual help https://www.nngroup.com/articles/mobile-tips-coachmarks/

**Aceite.** Concluir tour em um navegador e abrir em outro (mesmo usuario): nao reaparece; pular no passo 4 e abrir Launcher: oferece retomar no passo 4.

### 162. Formularios em dialogo no celular: rodape fixo e rolagem interna (RewardFormDialog e similares)

- **Impacto:** medio · **Esforço:** M · **Checagem:** não checada
- **Onde:** `src/components/shop-admin/RewardFormDialog.tsx:79` · limite de campos por tela / mobile

**Como está hoje**

```
RewardFormDialog.tsx:79 `<DialogContent className="max-w-lg">` sem `max-h` nem `overflow-y-auto`, com 8 campos (nome, descricao, categoria, preco, estoque, raridade, ativo, imagem; linhas 89-214) e `DialogFooter` com Salvar no fim (:218-224). Em tela baixa de celular o rodape pode ficar fora da viewport sem rolagem do conteudo (NAO VERIFICADO em dispositivo). Contraste: CreateMarketDialog.tsx:100 usa `max-h-[85vh] overflow-y-auto sm:max-w-lg` (mas o rodape tambem rola junto) e TrailModuleEditor.tsx usa ScrollArea `max-h-[60vh]`.
```

**Proposta.** Padronizar `FormDialog`: no mobile usar `Drawer` (src/components/ui/drawer.tsx existe) como bottom sheet com cabecalho e rodape fixos (`sticky bottom-0`) e area central rolavel `max-h-[calc(100dvh-10rem)]`; no desktop Dialog. Rodape com `padding-bottom: env(safe-area-inset-bottom)`. Aplicar em RewardFormDialog, CreateMarketDialog, DepartmentWarConfigDialog, CreateApiKeyDialog. Borda: teclado virtual cobre botao -> usar `dvh` e scrollIntoView no campo focado.

**Exemplo prático.**

Gestor no celular cadastra recompensa: com o teclado aberto o botao Salvar some; depois o rodape fica visivel e o formulario rola por tras.
```tsx
<DialogContent className="max-h-[100dvh] sm:max-w-lg grid grid-rows-[auto_1fr_auto] p-0"><div className="overflow-y-auto px-6">...</div><DialogFooter className="sticky bottom-0 border-t p-4 pb-[env(safe-area-inset-bottom)]"/>
```

**Benefícios.** Negocio: gestao movel utilizavel. Usuario: acao primaria sempre alcancavel.

**Referência.** WCAG 2.2 SC 1.4.10 Reflow https://www.w3.org/WAI/WCAG22/Understanding/reflow.html ; Material Design 3 Bottom sheets https://m3.material.io/components/bottom-sheets/guidelines

**Aceite.** Em viewport 360x640 com teclado aberto, botoes Cancelar/Salvar permanecem visiveis em todos os 4 dialogos; sem overflow horizontal.

### 163. Check-in/check-out de ponto resiliente a offline (fila com horario real)

- **Impacto:** medio · **Esforço:** L · **Checagem:** checado
- **Onde:** `src/pages/Attendance.tsx:94` · estado de fila quando offline

**Como está hoje**

```
Attendance.tsx:94 `onClick={() => checkIn.mutate()}`. useOnlineStatus so e consumido por OfflineIndicator.tsx (grep -l em src/*.tsx retorna 1 arquivo), que apenas mostra banner/toast (linha 21-24). Providers.tsx:18-26 define `defaultOptions.queries` (staleTime, gcTime, refetchOnWindowFocus) e nenhum `mutations`/networkMode. vite.config.ts:86-100 `workbox: { runtimeCaching: ...` so cache de fontes, sem BackgroundSync.
```

**Proposta.** Detectar offline no botao: desabilitar com rotulo 'Sem conexao' OU enfileirar localmente `{type:'check_in', clientTimestamp}` em IndexedDB e enviar ao voltar a rede, mostrando chip 'Pendente de envio (1)'. REQUER decisao de negocio: o servidor deve aceitar `occurred_at` do cliente com tolerancia e marcar 'registrado offline' para evitar fraude no calculo de pontualidade (is_punctual). Borda: dois dispositivos, check-in duplicado (idempotency key), relogio errado.

AJUSTE DA REVISAO: Corrigir a premissa e fatiar em duas entregas, porque a versão "fila completa" não é um ajuste de UX, é reescrita do fluxo de ponto.

1) Fatie o que vale agora (S, cabe numa PR, sem banco): em `src/pages/Attendance.tsx:94-95` consumir `useOnlineStatus()` e, offline, trocar o rótulo para "Sem conexão" com `disabled`, mais `title`/`aria-disabled`. Isso mata o "erro genérico" de `useAttendance.ts:90` sem inventar fila. Impacto real mas limitado: offline é transitório e a tolerância padrão é 10 min (`attendance_settings.tolerance_minutes DEFAULT 10`, migration 20251213022800:19), então na prática o colaborador reexecuta ao pegar sinal — por isso impacto medio, não alto.

2) Remova da proposta a frase "o servidor deve aceitar `occurred_at` do cliente com tolerância": não há servidor. Hoje o próprio browser grava `check_in`, `is_punctual` e `late_minutes` (attendanceService.ts:156-167) sob RLS que só valida o dono. A decisão de negócio verdadeira é a inversa: mover o cálculo para uma RPC `SECURITY DEFINER` com `now()` do Postgres aceitando um `occurred_at` do cliente só dentro de uma janela, e um índice único por (user_id, data) para idempotência. Isso é DDL em produção → pela AGENTS.md é PR aberta + dono, não merge autônomo.

3) O aceite "ao reconectar o registro é criado com o horário original" exige reexecutar toda a cadeia pós-insert (combo, XP, missões, conquistas, notificação, streak, auditoria — attendanceService.ts:208-283), que hoje roda solta no cliente, sem transação. Enquanto essa cadeia não estiver dentro de uma RPC/edge function, a fila entrega registro de ponto sem XP/streak — pior que o erro atual para gamificação.

4) Falta uma borda que inviabiliza o fluxo offline como desenhado: não há cache persistido de query (Providers.tsx:18-25 tem só `gcTime`, sem persister), então offline `todayRecord` vem vazio e o `disabled={!!todayRecord?.check_in}` da linha 94 deixa o botão habilitado mesmo para quem já bateu o ponto — a fila geraria duplicata contra um registro que o app não consegue ver. Qualquer fila precisa de persistência de leitura antes, ou da unicidade no banco.

Mantenho esforco L (na verdade é o teto de L, considerando a RPC + migration + replay da cadeia) e baixo impacto para medio.

**Exemplo prático.**

Colaborador chega na garagem sem sinal, toca Check-in: hoje recebe erro generico e fica sem registro (perde pontualidade e streak); depois ve 'Salvo no aparelho, envia quando houver conexao'.
```ts
const online = useOnlineStatus().isOnline;
<Button disabled={!online && !queueEnabled} onClick={()=> online? checkIn.mutate(): enqueue({kind:'check_in', at:new Date().toISOString(), key:crypto.randomUUID()})}>
```

**Benefícios.** Negocio: ponto e streak sao base de gamificacao e RH; erro de registro vira contestacao. Usuario no celular com rede ruim nao e punido.

**Referência.** web.dev Offline UX: https://web.dev/articles/offline-ux ; Workbox Background Sync: https://developer.chrome.com/docs/workbox/modules/workbox-background-sync

**Aceite.** Com DevTools offline, tocar Check-in cria item na fila visivel; ao reconectar o registro e criado com o horario original e a fila esvazia; clique duplo gera 1 registro.

<details><summary>Checagem do estado atual</summary>

Checado item por item do "estado_atual", tudo confirmado hoje:
1) `src/pages/Attendance.tsx:94` — literal: `<Button className="flex-1" onClick={() => checkIn.mutate()} disabled={!!todayRecord?.check_in || checkIn.isPending}>`; linha 95 idem para `checkOut.mutate()`.
2) `useOnlineStatus` tem 1 consumidor só: `src/components/OfflineIndicator.tsx:3` (`import { useOnlineStatus } from "@/hooks/useOnlineStatus"`) e `src/hooks/useOnlineStatus.ts:7` (definição). Nenhum outro arquivo em src/.
3) OfflineIndicator só avisa: `src/components/OfflineIndicator.tsx:22-25` `toast.warning("Você está offline. Alguns recursos podem estar limitados.")` + banner "Modo Offline / Dados em cache disponíveis" (linhas 78-82). O "Reconectar" só faz `fetch("/favicon.ico")` (linha 40).
4) `src/components/Providers.tsx:18-25` — `defaultOptions: { queries: { staleTime: 1000*60*5, gcTime: 1000*60*30, refetchOnWindowFocus: false } }`; não existe `mutations` nem `networkMode`.
5) `vite.config.ts:86-111` — `runtimeCaching` só `fonts.googleapis.com` e `fonts.gstatic.com` (CacheFirst); nenhum BackgroundSync.
6) Não existe infra de fila: grep por `offlineQueue|BackgroundSync|indexedDB|IndexedDB|idb` em src/ retorna zero.
7) Erro hoje é genérico: `src/hooks/useAttendance.ts:89-92` `onError: () => { toast.error('Erro ao registrar check-in') }` — confirma a dor descrita.
Nada disso está resolvido em outro lugar (componente, hook, CSS ou lib Radix/shadcn): o botão é `@/components/ui/button` puro, sem estado de Radix.

MAS a premissa técnica da proposta está errada e muda o desenho: NÃO EXISTE SERVIDOR nesse fluxo. `src/services/attendanceService.ts:143-169` faz tudo no browser — `const now = new Date()` (145), `const isPunctual = now <= toleranceEnd` (156), `lateMinutes` (157) e `insert({ user_id, check_in: now.toISOString(), is_punctual: isPunctual, late_minutes: lateMinutes })` (160-167). A RLS só confere dono: `supabase/migrations/20261228140000_congela_rls_e_grants_producao.sql:750` `CREATE POLICY "Users can insert own attendance" ... FOR INSERT TO public WITH CHECK ((auth.uid() = user_id))`. Não há RPC de check-in (grep por `register_check_in|attendance_check_in|FUNCTION public...check_in` nas migrations: zero) e `attendanceService.ts` não chama `.rpc(`. Ou seja: o cliente JÁ define horário e pontualidade; a fila não concede nada novo de "fraude".
Dois fatos que a proposta ignora e que mexem no aceite/esforço:
- Sem unicidade no banco: `supabase/migrations/20251213022800_...sql:2-11` cria `attendance_records` só com `id UUID ... PRIMARY KEY`; nenhum índice/constraint único por (user_id, dia) em nenhuma migration. O "clique duplo gera 1 registro" não se garante com chave de idempotência só no cliente.
- O check-in não é 1 insert: depois do insert vêm `comboService.registerAction` (231), `profilesService.addXp` (236), `missionsService.incrementByMetricKey` x2 (241-242), `achievementsService.checkStreakAchievements` (246), `notificationsService.create` (251-258), update de `attendance_streaks` (208-217) e `auditService.log` (272-283) — tudo encadeado no cliente, sem transação. Replay de fila tem que reexecutar essa cadeia inteira, ou o registro volta sem XP/streak.
Nada de rota/atalho/acessibilidade quebra: o atalho é só navegação (`src/hooks/useKeyboardShortcuts.ts:39` `{ key: "a", description: "Ir para Ponto", action: () => navigate("/ponto") }`).

</details>

### 164. Salvar quest e passos de forma atomica (sem quest orfa nem duplicada no retry)

- **Impacto:** baixo · **Esforço:** S · **Checagem:** checado
- **Onde:** `src/pages/QuestBuilder.tsx:54` · evitar loop / erro parcial

**Como está hoje**

```
QuestBuilder.tsx:54 insere em custom_quests; 63-67 depois insere quest_steps: `if (stepsError) throw stepsError;`. Se a segunda chamada falhar, a quest ja existe sem passos; o catch (74-75) mostra toast e `finally { setIsSaving(false) }`, e clicar Salvar de novo executa outro `.insert` do zero (nova quest duplicada).
```

**Proposta.** Mover a gravacao para uma RPC SQL unica `create_quest_with_steps(payload jsonb)` (transacao) ou, no minimo, guardar `createdQuestId` em estado e no retry apenas inserir os passos faltantes. A RPC e DDL em producao: segue o fluxo de banco.md (PR aberta, dono decide). Borda: payload com steps vazio; idempotencia por client_request_id para evitar duplo clique.

AJUSTE DA REVISAO: Descartar a RPC + DDL. Correções técnicas necessárias na proposta:

1. O "no mínimo" é que deve ser o fix, e é S (uma função, ~10 linhas): guardar o id criado em `useRef` dentro de `handleSave`; se o insert dos passos falhar, reusar o id no próximo clique e inserir só os passos (ou, mais simples, compensar com `supabase.from("custom_quests").delete().eq("id", quest.id)` no catch, já permitido pela policy de DELETE `created_by = auth.uid()`, `20261228140000_...sql:877`). Enquanto isso, trocar os dois `supabase.from(...)` por `questsService.create` + `questsService.createSteps` (`src/services/questsService.ts:66` e `:142`), o que de graça devolve o `auditService.logQuestCreated` que o builder hoje perde.

2. `client_request_id` é desnecessário: duplo clique já está bloqueado por `disabled={isSaving}` (`QuestBuilder.tsx:90`, `:93`). E, como está escrito, a ideia é incompleta: idempotência por `client_request_id` exige coluna nova + índice UNIQUE em `custom_quests` (a tabela não tem nenhum, `20251212195545_...sql:8-25`) — ou seja, DDL em produção para resolver um problema que o `disabled` já cobre.

3. Se mesmo assim a RPC for escolhida, dois pontos que a proposta omite e que quebrariam a entrega: (a) a função teria de ser `SECURITY DEFINER` e replicar o `WITH CHECK (has_role(admin) OR has_role(manager))` da policy de INSERT (`20261228140000_...sql:876`) — sem isso qualquer usuário autenticado passa a criar quest; (b) `supabase.rpc('create_quest_with_steps', ...)` não compila sem regenerar `src/integrations/supabase/types.ts`, então o passo de regerar tipos tem de entrar no escopo.

4. O "aceite" está incoerente com a alternativa barata: "nenhuma linha em custom_quests" só vale para a RPC; com o id guardado em ref a quest permanece (é isso que torna o retry seguro). Aceite correto para o fix barato: simular falha nos passos → existe 1 quest e 0 passos; clicar Salvar de novo → continua 1 quest, agora com N passos.

5. Prioridade: o `?edit=` quebrado (`QuestCard.tsx:86` sem leitura de query no `QuestBuilder.tsx`) duplica quest em uso normal, sem falha de rede. Vale mais que este item e deveria ser o ticket desta categoria.

**Exemplo prático.**

Gestor em rede movel instavel publica quest com 5 passos; a segunda request cai. Hoje fica uma quest 'ativa' sem passos visivel aos colaboradores e o retry cria outra. Depois: a transacao falha inteira e o retry e seguro.
```ts
const { data, error } = await supabase.rpc('create_quest_with_steps', { p_quest: questPayload, p_steps: steps, p_request_id: requestId });
```

**Benefícios.** Negocio: nao publica quest quebrada para colaboradores; sem lixo no banco. Usuario: retry seguro.

**Referência.** web.dev (Offline UX/idempotent requests) https://web.dev/articles/offline-ux ; NN/g Error-message guidelines https://www.nngroup.com/articles/error-message-guidelines/

**Aceite.** Simular falha na insercao de passos: nenhuma linha em custom_quests e o clique seguinte nao duplica; sucesso cria quest e N passos em uma transacao.

<details><summary>Checagem do estado atual</summary>

MECANISMO CONFERE (com off-by-one): `src/pages/QuestBuilder.tsx:54` é `try {`; o insert em `custom_quests` está em 55-60 (`.insert({...}).select().single()`), `if (questError) throw questError;` em 61, o insert dos passos em 63-68 (`if (stepsError) throw stepsError;` na 67), o catch em 73-76 (`logger.apiError`, toast, `finally { setIsSaving(false); }`). Nenhum rollback, nenhum id guardado: clicar Salvar de novo reexecuta o insert de 55 e cria OUTRA quest. Não há UNIQUE em `custom_quests` (DDL em `supabase/migrations/20251212195545_...sql:8-25`: só PK `id`), logo duplicata é possível. NÃO EXISTE RPC equivalente: `grep "create_quest" supabase/migrations/*.sql` = 0 resultados.

JÁ RESOLVIDO EM PARTE: `src/services/questsService.ts:66` (`create`) e `:142` (`createSteps`, insert em lote) já são o par pronto — e `create` ainda registra `auditService.logQuestCreated` (:76). O QuestBuilder NÃO usa o service: chama `supabase.from(...)` direto (55, 64), portanto hoje publicar quest pelo builder também não gera registro de auditoria. Duplo clique já está travado: ambos os botões têm `disabled={isSaving}` (`QuestBuilder.tsx:90` e `:93`), então `client_request_id` resolveria só o retry manual.

IMPACTO INFLADO: "quest ativa sem passos visível aos colaboradores" não se sustenta. `grep` por `assignQuest|useCreateQuest|useAssignQuest` fora de `services/questsService.ts` e `hooks/useQuests.ts` = 0 resultados: não existe UI de atribuição nem página de execução de quest para colaborador. Quest só aparece em `src/pages/ManagerDashboard.tsx:49` (contagem), `src/components/manager/QuestsList.tsx:26` (dono) e `src/components/GlobalSearch.tsx:41`; no GlobalSearch o clique vai para `/manager` (`GlobalSearch.tsx:72` e `:83`), rota `requiredRole="manager"` (`src/App.tsx:232`) — colaborador vê no máximo título/descrição numa linha de busca (RLS permite: `supabase/migrations/20261228140000_...sql:875` `status = 'active' OR created_by = auth.uid() OR has_role(admin)`). Além disso quest com 0 passos é estado LEGÍTIMO hoje: nada valida `steps.length` em `handleSave` (49-51 só exigem título e descrição) e a UI trata o vazio (`src/components/quest-builder/QuestPreview.tsx:167`, `:131` "0/{steps.length || 1} etapas"). O gestor vê "{stepsCount} etapas" (`src/components/manager/QuestCard.tsx:126`) e pode apagar (`QuestsList.tsx:42`). Dano real: lixo no banco + confusão do gestor.

NÃO QUEBRA rota, atalho nem acessibilidade Radix (o fix é só dentro de `handleSave`; `useKeyboardShortcuts.ts:29` e `MobileDrawer.tsx:46` apontam para a rota, não para o save).

BUG BEM MAIOR NO MESMO ARQUIVO (mesma categoria, frequência muito maior): `src/components/manager/QuestCard.tsx:86` navega para `/quest-builder?edit=${quest.id}`, e o QuestBuilder inteiro (118 linhas, lidas agora) não tem `useSearchParams` nem qualquer leitura de query — o menu "Editar" abre formulário vazio e salvar cria quest DUPLICADA, sem precisar de rede instável.

</details>

---

## Bloco 10 — Busca, notificações, modais e multi-aba

### 165. Corrigir atalhos de pagina da busca que caem em 404 (/achievements, /shop)

- **Impacto:** medio · **Esforço:** S · **Checagem:** checado
- **Onde:** `src/components/GlobalSearch.tsx:123` · busca: resultado leva a acao

**Como está hoje**

```
GlobalSearch.tsx:123 `{ id: "shop", label: "Loja de Recompensas", icon: "🛍️", route: "/shop" }` e :124 `route: "/achievements"`; tambem no mapa de recentes :80 `shop: "/shop", achievements: "/achievements"`. Em src/App.tsx as rotas reais sao `/loja` (:244) e `/conquistas` (:242); `grep '"/achievements\|"/shop' src/App.tsx` so retorna Navigate de /auth, entao ambos caem em `path="*"` NotFound (:311).
```

**Proposta.** Corrigir as duas rotas e, para nao regredir, derivar quickActions e actionRoutes de um unico registro (ROUTES) compartilhado com useKeyboardShortcuts e o sidebar. Teste que varre o registro e confirma que cada rota existe em App.tsx.

AJUSTE DA REVISAO: 1) Impacto cai de alto para medio: a loja nao fica protegida nem desprotegida por isso — ela tem entradas funcionando em src/components/AppSidebar.tsx:125 `{ icon: ShoppingBag, label: "Loja", path: "/loja", badge: 2 }`, src/components/MobileDrawer.tsx:48 (mesmo item), src/hooks/useKeyboardShortcuts.ts:32 `{ key: "l", description: "Ir para Loja", action: () => navigate("/loja") }` e src/components/RewardsShop.tsx:61 `navigate("/loja")`. Quebram so 2 dos 6 atalhos de um componente montado em 2 lugares. Tirar da justificativa "conversao de resgates".

2) Corrigir o "exemplo_pratico": Ctrl+K nao e exclusivo do GlobalSearch. Ha DOIS listeners de Ctrl+K no document (GlobalSearch.tsx:57 e CommandPalette.tsx:69-72) e no dashboard os dois componentes estao montados, entao Ctrl+K abre os dois dialogs empilhados. O caminho que realmente leva ao 404 e clicar na caixa "Buscar..." do header (GlobalSearch.tsx, botao com `hidden sm:flex`) ou a busca do MobileDrawer, e escolher Loja/Conquistas. Reescrever o exemplo assim.

3) Cortar o refactor do registro ROUTES compartilhado: viola diff minimo/zero churn do AGENTS.md e nao e unificavel barato — quickActions usa icone como string emoji (`icon: "🛍️"`), enquanto AppSidebar.tsx:125 e MobileDrawer.tsx:48 usam componente lucide (`icon: ShoppingBag`) e useKeyboardShortcuts.ts guarda closures `action: () => navigate(...)`, nao rotas. O fix e de 3 strings: GlobalSearch.tsx:123 `/shop` -> `/loja`, :124 `/achievements` -> `/conquistas` e :80 `shop: "/loja", achievements: "/conquistas"` (os recentes gravados continuam valendo porque :129 salva `id: action.id` e :80 resolve por id, nao por path).

4) Cortar o criterio de aceite que varre App.tsx: parsear JSX de App.tsx para casar rotas e teste fragil. Se quiser rede de seguranca, exporte as rotas de GlobalSearch (`export const QUICK_ACTIONS`) e asserte contra uma lista literal no teste, ou nem teste — 3 strings nao justificam infraestrutura.

5) Proximo passo real, maior que esta proposta: a duplicacao GlobalSearch x CommandPalette (dois paletes de busca, duas listas de navegacao, dois Ctrl+K, um com rotas erradas). Decidir qual sobrevive vale mais que corrigir as strings do que talvez deva morrer.

**Exemplo prático.**

Usuario aperta Ctrl+K, escolhe 'Loja de Recompensas' -> hoje ve a pagina 404; apos o fix abre /loja. Mesmo para o item 'Conquistas' e para os recentes salvos com id 'shop' (continuam funcionando porque o mapa passa a usar o registro).
```ts
export const QUICK_ACTIONS = [{id:'shop',label:'Loja',route:'/loja'},{id:'achievements',label:'Conquistas',route:'/conquistas'}]
```

**Benefícios.** Negocio: elimina rota quebrada no atalho mais visivel e protege a loja (conversao de resgates). Usuario: nao se perde em 404 ao usar o recurso de acesso rapido.

**Referência.** NN/g, Error-message guidelines / 404: https://www.nngroup.com/articles/404-error-pages/ ; Heuristica 'Consistencia e padroes' https://www.nngroup.com/articles/ten-usability-heuristics/

**Aceite.** Teste unitario percorre QUICK_ACTIONS e actionRoutes e afirma que cada rota casa com um <Route> de App.tsx; abrir a busca e clicar Loja e Conquistas leva a paginas reais.

<details><summary>Checagem do estado atual</summary>

Bug real e verificado: src/components/GlobalSearch.tsx:123 `{ id: "shop", label: "Loja de Recompensas", icon: "🛍️", route: "/shop" }`, :124 `route: "/achievements"` e :80 `const actionRoutes: Record<string, string> = { dashboard: "/", trails: "/trails", quiz: "/quiz", shop: "/shop", achievements: "/achievements", profile: "/profile" }`. As rotas reais sao src/App.tsx:244 `<Route path="/loja"` e :242 `<Route path="/conquistas"`; nao existe nenhum `<Route path="/shop"` ou `"/achievements"` em App.tsx, logo caem em :311 `<Route path="*" element={<NotFound />} />`. Os itens sao renderizados mesmo: GlobalSearch.tsx:192 `quickActions={quickActions}` -> src/components/search/SearchResultsList.tsx:117 `{quickActions.map((action) => (`. MAS o atalho do exemplo nao e esse componente: src/App.tsx:329 `<CommandPalette />` e o palette global e ele JA esta correto (src/components/CommandPalette.tsx:136 `handleNavigate("/loja")`, :108 `handleNavigate("/conquistas")`). Os dois escutam Ctrl+K no mesmo document (GlobalSearch.tsx:57 `if (e.key === "k" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); setOpen((o) => !o); }` e CommandPalette.tsx:69-72), e os dois estao no header do dashboard (src/components/dashboard/DashboardHeader.tsx:199 `<CommandTrigger variant="compact" />` + :200 `<GlobalSearch />`). GlobalSearch so e montado em DashboardHeader.tsx:200 e MobileDrawer.tsx:239.

</details>

### 166. Push: clique abre a tela certa em vez de so focar uma aba qualquer

- **Impacto:** medio · **Esforço:** S · **Checagem:** checado
- **Onde:** `public/push-sw.js:24` · notificacao/push: deep link

**Como está hoje**

```
O SW de push registrado e /push-sw.js (pushSubscriptionService.ts:44 `const SW_URL = "/push-sw.js";`). public/push-sw.js:24-32: `const target = event.notification.data?.url ?? "/"; ... const existing = all.find((c) => c.url.includes(target)); if (existing) return existing.focus(); return self.clients.openWindow(target);`. Com target '/' (default) `c.url.includes('/')` e sempre verdadeiro: foca a aba aberta onde estiver e NAO navega; com URL relativa incluida em aba aberta tambem so foca sem garantir o destino/query.
```

**Proposta.** Comparar origem+pathname exatos; se houver janela da app (PWA ou aba), chamar `client.navigate(absUrl)` (ou postMessage 'NAVIGATE' que o React Router consome para nao recarregar) e depois focus(); se nao houver, openWindow(absUrl). Resolver a URL no cliente via resolveNotificationUrl (src/lib/notificationUrl.ts) no momento do envio, para o push sempre carregar data.url. Caso de borda: URL externa ignorada; sem data.url -> '/'.

AJUSTE DA REVISAO: Aceitar o fix, com 4 correções técnicas:

1. `client.navigate()` sem try/catch pode deixar o clique sem efeito (pior que hoje). `navigate()` rejeita com TypeError quando o client não é controlado por ESTE SW, e em produção há dois SWs disputando o escopo "/": o gerado pelo vite-plugin-pwa (vite.config.ts:14, `injectRegister` ausente = 'auto', registra /sw.js no build) e o /push-sw.js (pushSubscriptionService.ts:82). O `matchAll` da linha 28 usa `includeUncontrolled: true`, então o client encontrado pode não ser controlado por push-sw.js. Padrão correto: `try { await c.navigate(abs); } catch { await self.clients.openWindow(abs); return; } return c.focus();`.

2. "URL externa ignorada" quebra contrato existente: supabase/functions/_shared/contracts/common.ts:27-44 (`destinoUrl`) aceita de propósito URL absoluta http(s) com host, e o comentário diz que "o service worker resolve o texto cru contra a origem". Destino externo deve continuar funcionando — mas só via `openWindow`, nunca via `navigate()` (cross-origin rejeita). Mantenha o bloqueio apenas de `//host` e de esquemas não-http(s), como o validador já faz.

3. "Resolver a URL via resolveNotificationUrl no momento do envio" não é implementável onde o push é enfileirado: src/lib/notificationUrl.ts é bundle do front, e a fila é preenchida por Postgres (`public.enqueue_push`, supabase/migrations/20260728112123_*.sql:65) e por edge functions Deno, que não importam src/. Não existe mapa equivalente em supabase/ (grep de ROTA_POR_TIPO/deep_link em supabase/functions = 0 hits). Tire isso do escopo: ou se vive com o fallback '/' no SW, ou duplicar o mapa em SQL é outra tarefa (maior).

4. Escolha do client e escopo do diff: `all.find(...)` pega uma janela qualquer (ordem do matchAll não é especificada) e `new URL(w.url)` pode lançar — prefira o client focado/visível e envolva em try/catch. Aproveite para apagar ou alinhar public/sw.js e public/sw-push.js, que já têm navigate+focus e nunca são registrados — hoje são três handlers de notificationclick divergentes no mesmo diretório.

Sobre o aceite: src/test/pushFlow.simulation.test.ts existe, mas é espelho de lógica ("Espelha o comportamento canônico do código real", linhas 11-14) e não importa public/push-sw.js — o teste valida uma cópia, não o SW. Diga isso na PR em vez de afirmar que o SW está coberto. Também ajuste o exemplo prático para um destino que o produto realmente envia (ex.: '/leilao' ou '/album'); push de duelo não existe na fila.

**Exemplo prático.**

Chega push 'Joao te enviou um desafio' com data.url=/duelos?duel=ab12; usuario esta em /loja na aba -> hoje a aba apenas ganha foco em /loja. Depois navega para /duelos?duel=ab12 destacando o duelo.
```js
const abs=new URL(target,self.location.origin).href;
const c=all.find(w=>new URL(w.url).origin===self.location.origin);
if(c){await c.navigate(abs);return c.focus();} return self.clients.openWindow(abs);
```

**Benefícios.** Negocio: push e o principal canal de reengajamento; ele precisa converter em acao (aceitar duelo, resgatar). Usuario: toca a notificacao e cai direto no assunto.

**Referência.** web.dev, Notification click & clients.openWindow/navigate https://web.dev/articles/push-notifications-notification-behaviour ; MDN WindowClient.navigate https://developer.mozilla.org/docs/Web/API/WindowClient/navigate

**Aceite.** Com app aberta em /loja, clicar push com url /duelos abre /duelos na mesma janela; com app fechada abre a URL; push sem url vai a '/'. Cobrir em src/test/pushFlow.simulation.test.ts.

<details><summary>Checagem do estado atual</summary>

O bug existe e está no SW que realmente recebe o push. public/push-sw.js:26-31 (li agora): `const target = event.notification.data?.url ?? "/";` / `const existing = all.find((c) => c.url.includes(target));` / `if (existing) return existing.focus();` / `return self.clients.openWindow(target);` — com target "/" o `includes` é sempre verdadeiro e só foca. É o SW registrado: src/services/pushSubscriptionService.ts:44 `const SW_URL = "/push-sw.js";` e :82 `const registration = await navigator.serviceWorker.register(SW_URL, { scope: "/" });` (único `serviceWorker.register` do src/). Correção de linha: `const target` está na 26, não na 24 (24 é o `addEventListener("notificationclick"`). JÁ EXISTE a solução escrita, mas em código morto: public/sw-push.js:55-77 `client.navigate(urlToOpen); return client.focus();` e public/sw.js:174-184 fazem navigate+focus — nenhum dos dois é registrado por qualquer linha do src/ ou do index.html (grep de `serviceWorker.register`/`sw.js` em src/ e index.html só retorna pushSubscriptionService.ts:82), e `public/sw.js` colide no nome com o sw gerado pelo vite-plugin-pwa (vite.config.ts:14 `VitePWA({ registerType: "autoUpdate"`, sem `injectRegister`). Impacto é menor que "alto": os 23 `enqueue_push` das migrations passam url relativa real ('/leilao' x6, '/previsoes' x4, '/chefao' x3, '/album' x3, '/clima', '/engajamento', '/admin/telemetria' — supabase/migrations/20261224140000_climate_reminder_push.sql:86-93, 20261231100000_vigia_dos_jobs_do_cron.sql:98-107), e o dispatcher repassa (supabase/functions/push-outbox-dispatcher/index.ts:105 `url: row.url ?? undefined`). Com url presente e aba em outra rota o `includes` falha e o `openWindow(target)` JÁ leva à tela certa — em janela/aba nova. O defeito real é (i) janela duplicada em vez de reusar o app aberto e (ii) só-foco quando url é nula (→ '/') ou é substring da rota atual. Rotas do exemplo existem (src/App.tsx:244 `/loja`, :246 `/duelos`), mas nenhum push do repo manda '/duelos'.

</details>

### 167. Sincronizar saldo e estoque entre abas apos resgate e ao voltar o foco

- **Impacto:** medio · **Esforço:** S · **Checagem:** checado
- **Onde:** `src/components/Providers.tsx:21` · multi-aba: saldo divergente / refetch

**Como está hoje**

```
Providers.tsx:21-23 `staleTime: 1000 * 60 * 5, gcTime: ..., refetchOnWindowFocus: false`. Shop.tsx:45 `const userCoins = profile?.coins ?? 0;` vem do cache. Nao ha BroadcastChannel nem `storage` listener no src (grep vazio). Aba A resgata, aba B segue mostrando saldo antigo por ate 5 min e deixa tentar comprar item sem moedas ou ja sem estoque.
```

**Proposta.** (1) BroadcastChannel 'tg-sync' (fallback evento storage): onSuccess de usePurchaseReward, kudos, check-in e duelo publica {keys:[profile, shop, notifications]} e as outras abas chamam invalidateQueries. (2) Para chaves criticas (profile/coins, shop rewards, notificacoes) usar refetchOnWindowFocus:true com staleTime 30s, mantendo false no resto. (3) Se o servidor rejeitar por saldo insuficiente, o toast explica 'Seu saldo mudou em outra aba' e atualiza o numero.

AJUSTE DA REVISAO: Inverta a prioridade dos itens e corte o escopo. (1) O item 2 (refetch no foco) é o que resolve de verdade e é S: `useProfile`/`useCurrentProfile` (src/hooks/useProfiles.ts:30-45) e `useShopRewards` (src/hooks/useShop.ts:25-31) recebem `refetchOnWindowFocus: true` + `staleTime: 30_000`. Faça isso POR HOOK, nunca no default do Providers.tsx:21 nem na chave `["profiles"]` inteira: `profileKeys.all` cobre `lists()`, `leaderboard()` e `publicByIds()` (useProfiles.ts:7-18), e ligar foco nelas dispara refetch de lista/ranking a cada troca de aba. Esse item também cobre o caso MAIS comum, que o BroadcastChannel não cobre: saldo mudado no servidor (admin creditando, kudos recebido, missão aprovada) com uma única aba aberta. (2) O item 1 (BroadcastChannel) é o pedaço estreito — só abas do mesmo navegador — e vira M se for fan-out nos ~10 pontos que invalidam ['profiles']. Tire `notifications` da lista de chaves publicadas: já é cross-aba por Realtime (useNotifications.ts:39-46). Se for fazer, publique de um lugar só (um `onSuccess` global no QueryCache ou um wrapper), com `typeof BroadcastChannel !== "undefined"` e `.close()` no unmount; o fallback por `storage` precisa gravar uma chave com timestamp (evento de `storage` não dispara na aba que escreveu, e valor igual não dispara nada). Note que invalidar em aba oculta refaz o fetch na hora: N abas = N requests. (3) A alternativa arquitetural correta, se o dono aceitar DDL: `ALTER PUBLICATION supabase_realtime ADD TABLE public.profiles, public.shop_rewards` + um canal filtrado por `id=eq.<user>`, no mesmo padrão dos 15 hooks que já usam Realtime. Resolve cross-aba, cross-dispositivo e mudança feita pelo servidor de uma vez; custa uma migration em produção (fluxo de docs/agentes/banco.md), por isso não é o caminho desta tarefa. (4) Corrija a premissa de estoque: "já sem estoque" não é bug de aba. shopService.purchaseReward lê o reward e grava `update({ stock: typedReward.stock - quantity })` — read-modify-write não atômico sobre valor possivelmente obsoleto, então dois usuários quaisquer oversellam o último item. Sincronizar abas não conserta isso; só um decremento atômico (RPC com `stock = stock - q WHERE stock >= q`). Trate como item separado. (5) O item 3 (toast "Seu saldo mudou em outra aba") não é verificável no cliente: o RPC devolve só `"coins insuficientes"`, sem dizer que a causa foi outra aba. Use um texto honesto ("Saldo insuficiente — seu saldo foi atualizado") e force `invalidateQueries` do perfil no `onError` de usePurchaseReward (useShop.ts:64-66), que hoje só mostra toast e deixa o número errado na tela.

**Exemplo prático.**

Abas /loja A e B com 500 moedas; compra de 300 em A. Em B o contador cai para 200 em <1s e o botao 'Resgatar' de item 400 fica desabilitado.
```ts
const bc=new BroadcastChannel('tg-sync'); bc.onmessage=e=>e.data.keys.forEach(k=>qc.invalidateQueries({queryKey:k}))
```

**Benefícios.** Negocio: menos tentativas de resgate falhas e chamados de suporte; confianca no saldo (moeda e o centro do produto). Usuario: numero sempre correto, sem 'comprei e nao baixou'.

**Referência.** web.dev, Offline/multi-tab state via BroadcastChannel https://developer.chrome.com/blog/broadcastchannel ; TanStack Query, Window Focus Refetching https://tanstack.com/query/latest/docs/framework/react/guides/window-focus-refetching

**Aceite.** Teste com dois QueryClients ligados por BroadcastChannel mock: sucesso de compra em um invalida profile no outro; focar a aba apos 60s dispara refetch de profile.

<details><summary>Checagem do estado atual</summary>

Tudo que a proposta afirma do estado atual bate literalmente: src/components/Providers.tsx:21-23 = `staleTime: 1000 * 60 * 5,` / `gcTime: 1000 * 60 * 30,` / `refetchOnWindowFocus: false,` no QueryClient único do app (linha 18, `const queryClient = new QueryClient({`); src/pages/Shop.tsx:45 = `const userCoins = profile?.coins ?? 0;`, alimentado por `useProfile(user?.id ?? "")` (Shop.tsx:29) que em src/hooks/useProfiles.ts:30-36 NÃO sobrescreve staleTime nem refetch — herda os defaults. Não existe BroadcastChannel, listener de `storage`, `visibilitychange` nem `focusManager` em src/ (grep em todo src/: só 3 hits de `refetchOnWindowFocus`, nos arquivos Providers.tsx:23, useBehavioralBadges.ts:20, useChurnPrediction.ts:9). usePurchaseReward (src/hooks/useShop.ts:52-68) tem `onSuccess` que faz `invalidateQueries({ queryKey: shopKeys.all })` + `invalidateQueries({ queryKey: ["profiles"] })` — logo só a aba que comprou atualiza. Há ~10 pontos de mutação que invalidam ['profiles'] (useShop.ts:61, useAttendance.ts:66, useLuckyWheel.ts:77, usePositions.ts:182 e :218, useAchievements.ts:36 e :66, useAvatar.ts:69, useCombo.ts:80, useBehavioralBadges.ts:29). Dois fatos que a proposta NÃO viu: (1) o problema é PIOR do que "até 5 min" — sem refetchOnWindowFocus, sem refetchInterval e com a aba já montada, a query fica obsoleta por tempo indefinido enquanto a aba B ficar aberta; staleTime só marca como stale, não refaz o fetch; (2) parte do escopo já está resolvida por Supabase Realtime: notificações (src/hooks/useNotifications.ts:39-46, `.channel("notifications-realtime")` + `table: "notifications"`) e kudos (src/hooks/useKudos.ts:35-45) já invalidam cross-aba, porque `notifications` e `kudos` estão em `ALTER PUBLICATION supabase_realtime ADD TABLE` nas migrations — enquanto `profiles` e `shop_rewards` NÃO estão em nenhuma linha de ADD TABLE (18 tabelas na publicação, nenhuma delas profiles/shop_rewards). Impacto inflado: shopService.purchaseReward chama `rpc("spend_coins", { p_user_id, p_amount })` (SECURITY DEFINER, "saldo validado no banco") e traduz `"coins insuficientes"` em "Moedas insuficientes"; ou seja, não existe compra sem saldo, o custo real é tentativa falha + número errado na tela. RewardCard.tsx:26-27 e :172 já desabilitam o botão por `canAfford`/`inStock`, mas sobre cache possivelmente obsoleto. Não quebra rota, atalho (useSwipeNavigation em App.tsx:212, useKeyboardShortcuts) nem acessibilidade do Radix: a mudança é só no QueryClient/hooks.

</details>

### 168. Historico de busca por usuario e com os termos, nao so itens abertos

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/components/search/searchUtils.ts:9` · busca: historico

**Como está hoje**

```
searchUtils.ts:9 `const RECENT_SEARCHES_KEY = "global-search-history";` chave unica sem user.id; :10 `MAX_RECENT_SEARCHES = 5`; saveRecentSearch (:21-27) e chamado so ao escolher um item (GlobalSearch.tsx:68), nunca grava o texto digitado; :25 `localStorage.setItem` sem try/catch (getRecentSearches tem :13-18, mas save/remove nao). Em PC compartilhado de loja/recepcao o historico de A aparece para B.
```

**Proposta.** Chave `global-search-history:<userId>`; limpar no logout; gravar tambem termos buscados que levaram a resultado; try/catch nas escritas (modo privado/quota); aumentar para 8 e permitir fixar. Listener `storage` para sincronizar entre abas.

**Exemplo prático.**

Recepcionista A pesquisa 'Marcos Lima', sai; colaborador B entra no mesmo navegador -> hoje ve 'Marcos Lima' nos recentes. Apos o fix a lista de B esta vazia.
```ts
const key = (uid:string)=>`global-search-history:${uid}`
try{localStorage.setItem(key(uid),JSON.stringify(updated))}catch{}
```

**Benefícios.** Negocio: privacidade (nomes buscados por gestores sao dado sensivel de RH). Usuario: recentes relevantes e sem erro em navegador privado.

**Referência.** NN/g, Search history / recent searches https://www.nngroup.com/articles/search-interface/ ; OWASP shared-device guidance (limpar dados no logout) https://cheatsheetseries.owasp.org/cheatsheets/HTML5_Security_Cheat_Sheet.html#local-storage

**Aceite.** Dois usuarios no mesmo navegador nao veem o historico um do outro; saveRecentSearch nao lanca com localStorage bloqueado; logout limpa a chave.

### 169. Eliminar SWs de push orfaos com mapa de rotas quebrado (sw.js, sw-push.js)

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `public/sw.js:106` · notificacao/push: deep link

**Como está hoje**

```
Tres arquivos tratam notificationclick: public/push-sw.js (registrado), public/sw.js:106-150 e public/sw-push.js:55-74. grep 'sw-push\|push-sw\|/sw.js' em src/vite.config.ts/index.html so acha pushSubscriptionService.ts:44 (push-sw). sw.js:117 `url = '/achievements'`, :124 `'/duels'`, :127 `'/quests'`, :136 `'/attendance'`, :130 `'/learning'`; nenhuma existe em App.tsx (reais: /conquistas, /duelos, /ponto, /trails). sw-push.js:60 usa `data.url` e `client.navigate` (melhor que push-sw.js).
```

**Proposta.** Manter um unico handler: o de push-sw.js corrigido (proposta anterior) e remover o bloco notificationclick de sw.js e o arquivo sw-push.js se nao referenciados. Se algum dia sw.js for registrado, os destinos acima levariam a 404. Alternativa: gerar o mapa de tipos a partir de ROTA_POR_TIPO (lib/notificationUrl.ts) no build. Confirmar em producao (devtools > Application) qual SW esta ativo antes de apagar.

**Exemplo prático.**

Um futuro `navigator.serviceWorker.register('/sw.js')` faria o push 'achievement' abrir /achievements (404). Removendo/centralizando, existe 1 so fonte de verdade.

**Benefícios.** Negocio: evita regressao silenciosa de deep link e confusao de manutencao. Usuario: nenhum push leva a 404.

**Referência.** web.dev, Service worker lifecycle (um SW por escopo) https://web.dev/articles/service-worker-lifecycle ; MDN ServiceWorkerRegistration.scope

**Aceite.** grep nao acha rotas '/achievements','/duels','/quests','/attendance' em public/*.js; so um arquivo define notificationclick.

### 170. Toast de notificacao em tempo real com acao 'Ver' e sem poluir

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/hooks/useNotifications.ts:65` · notificacao: toast/badge

**Como está hoje**

```
useNotifications.ts:65-68 `toast({ title: newNotification.title, description: newNotification.message ?? undefined });` apenas titulo/descricao, sem botao e sem o deep link que resolveNotificationUrl ja calcula; nao agrupa (varios kudos seguidos = varios toasts); e o contador sobe sem som/anuncio (:55-58 setQueryData).
```

**Proposta.** Toast com `action` 'Ver' que chama navigate(resolveNotificationUrl(...)) e marca como lida; coalescer tipos iguais em janela de 10s ('3 novos kudos'); nao exibir toast se a pessoa ja esta na tela de destino; aria-live polite no contador do sino. Em abas ocultas (document.hidden) nao toastar: apenas contador/titulo.

**Exemplo prático.**

Gestor em /manager recebe 'Ana recebeu kudos' -> toast com botao 'Ver' que abre o feed; se chegarem 5 kudos em 8s, um unico toast '5 novos kudos'.
```ts
toast({title,description,action:<ToastAction altText='Ver' onClick={()=>navigate(url)}>Ver</ToastAction>})
```

**Benefícios.** Negocio: aumenta clique em notificacoes in-app. Usuario: um toque chega ao assunto; menos interrupcao em rajadas.

**Referência.** Material Design 3, Snackbar (acao unica, nao bloquear) https://m3.material.io/components/snackbar/guidelines ; WCAG 2.2 SC 4.1.3 Status Messages https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html

**Aceite.** Toast mostra 'Ver' e navega; 5 INSERTs em <10s geram 1 toast agregado; sem toast quando document.hidden.

### 171. Reconectar tempo real e atualizar dados ao voltar do segundo plano (PWA/mobile)

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/hooks/useNotifications.ts:40` · multi-aba: foco de aba e PWA

**Como está hoje**

```
`grep visibilitychange src` : nenhum resultado; Providers.tsx:23 desliga refetchOnWindowFocus. useNotifications.ts:40-100 abre canal `notifications-realtime` (INSERT/UPDATE/DELETE) e nao trata retomada: ao bloquear o celular o WebSocket pode cair e o contador do sino fica velho ate staleTime (5 min) / proxima navegacao.
```

**Proposta.** Listener `visibilitychange`: ao voltar a ficar visivel apos >60s, invalidar notificacoes, contador e profile e reassinar o canal se status != SUBSCRIBED; mostrar 'Atualizado agora' discreto. PWA e aba do navegador do mesmo usuario compartilham dados por servidor: usar a sincronizacao entre abas da proposta de saldo. Cuidado para nao refetch em cascata (debounce 2s).

**Exemplo prático.**

Colaborador deixa o PWA 2h em segundo plano, recebe kudos e desafio; ao abrir, o sino mostra 2 nao lidas em <1s em vez de 0 ate recarregar.
```ts
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&Date.now()-hiddenAt>60000){qc.invalidateQueries({queryKey:notificationKeys.all});}})
```

**Benefícios.** Negocio: notificacoes e pontos refletem a realidade, reforco da gamificacao em tempo real. Usuario: nao precisa puxar para atualizar.

**Referência.** web.dev, Page Visibility API https://web.dev/articles/bfcache ; MDN visibilitychange https://developer.mozilla.org/docs/Web/API/Document/visibilitychange_event

**Aceite.** Simular hidden por 2 min e voltar dispara invalidate; canal Supabase reassina se estiver CLOSED.

### 172. Mostrar a busca no mobile fora do drawer e dar feedback de lista vazia/erro

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/components/GlobalSearch.tsx:143` · busca: mobile e estados

**Como está hoje**

```
GlobalSearch.tsx:143 o gatilho padrao tem `className="hidden sm:flex ..."` (escondido em <640px); no mobile so existe dentro do MobileDrawer (MobileDrawer.tsx:239), 2 toques adiante. Hooks de dados (:40-43 usePublishedTrails/useQuests/useProfiles/useDepartments) rodam ao montar, sem estados de loading/erro expostos ao usuario (data pode ser undefined e a lista fica vazia sem explicacao).
```

**Proposta.** Icone de lupa de 44px na barra superior mobile abrindo o CommandDialog em tela cheia (altura 100dvh, teclado visivel); carregar dados so quando abrir (enabled: open); estados: 'Carregando...', 'Nao foi possivel buscar - Tentar de novo', 'Nenhum resultado para "x" - tente outro termo ou veja Trilhas'. Cuidado com teclado virtual cobrindo resultados.

**Exemplo prático.**

Colaborador no celular toca a lupa no topo, digita 'quiz' e ve 'Quiz Diario'; sem sinal ve a mensagem de erro com botao tentar de novo em vez de lista vazia.
```tsx
const enabled = open; usePublishedTrails({enabled}); {isError && <EmptyState action={{label:'Tentar de novo',onClick:refetch}}/>}
```

**Benefícios.** Negocio: busca acessivel ao publico majoritariamente mobile. Usuario: menos toques e nenhuma tela vazia sem explicacao.

**Referência.** Apple HIG, Search fields https://developer.apple.com/design/human-interface-guidelines/search-fields ; WCAG 2.2 SC 2.5.8 Target Size (Minimum) https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html

**Aceite.** Em 390px a lupa aparece na barra superior; busca nao consulta dados ate abrir; erro e vazio mostram mensagem com acao.

### 173. Ampliar o escopo da busca: telas, acoes e prefixos, filtrados por papel

- **Impacto:** medio · **Esforço:** M · **Checagem:** não checada
- **Onde:** `src/components/GlobalSearch.tsx:119` · busca: escopo

**Como está hoje**

```
GlobalSearch.tsx:119-126 tem 6 quickActions fixos (Dashboard, Trilhas, Quiz, Loja, Conquistas, Perfil) para um app com 89 rotas; fontes buscadas: trilhas, quests, usuarios (:115-117). Nao ha busca por recompensa da loja, tela, kudos, ponto ou acao ('Enviar kudos', 'Bater ponto'). Placeholder :155 'Buscar trilhas, quests, usuários...'.
```

**Proposta.** Registro unico de destinos (rota, titulo, sinonimos PT-BR, papel minimo) indexado no Fuse; grupos novos 'Telas' e 'Acoes' (Enviar kudos, Bater ponto, Resgatar) e 'Loja' (usePublishedRewards). Prefixos opcionais: '>' acoes, '@' pessoas, '#' trilhas. Resultados ocultam o que o papel nao acessa (admin ve /admin/*, colaborador nao). Estado vazio sugere o que buscar.

**Exemplo prático.**

Gestor digita 'rel' -> grupo Telas: 'Relatorio executivo' (/admin/executive-report); admin digita '>ponto' -> acao 'Bater ponto' abre /ponto. Colaborador digita 'fone' -> ve a recompensa 'Fone Bluetooth' (150 moedas) e Enter abre /loja?reward=<id>.
```ts
const DESTINOS=[{id:'ponto',label:'Ponto',route:'/ponto',keywords:['check-in','frequencia'],role:'user'}]
```

**Benefícios.** Negocio: admin em tela densa chega a qualquer das 89 telas em segundos; mais visitas a loja/kudos. Usuario: menos navegacao por menus profundos.

**Referência.** Material Design 3, Search: https://m3.material.io/components/search/overview ; NN/g Command palettes/Search scoping https://www.nngroup.com/articles/search-scoping/

**Aceite.** Buscar 'ponto', 'kudos' e nome de recompensa retorna resultados; admin ve telas /admin, colaborador nao; teste do registro cobre papel.

### 174. Deep link de notificacao com contexto (item destacado) em vez de so a pagina

- **Impacto:** medio · **Esforço:** M · **Checagem:** não checada
- **Onde:** `src/lib/notificationUrl.ts:20` · notificacao: contexto

**Como está hoje**

```
src/lib/notificationUrl.ts:20-23 `achievement: "/conquistas", level_up: "/estatisticas", xp: "/estatisticas", quest: "/estatisticas"` e :9-14 `challenge/leaderboard/rank_up: "/"`; so executive_report ganha parametro (:56-59 `?report=<id>`). NotificationCenter.tsx:206 navega para a rota pura; a pagina destino nao recebe qual conquista/quest/duelo.
```

**Proposta.** Padrao `?highlight=<tipo>:<id>`: resolveNotificationUrl acrescenta o id do payload (achievement_id, quest_id, duel_id, kudos_id) e as paginas destino (Achievements, PersonalStats, Duels, SocialFeed) fazem scrollIntoView + realce de 3s e removem o param. Para notificacao cujo item nao existe mais: toast 'Este item nao esta mais disponivel'. Ate 10 arquivos: Achievements.tsx, PersonalStats.tsx, Duels.tsx, SocialFeed.tsx, Shop.tsx (purchase_id), Attendance.tsx, LearningTrails.tsx, Index.tsx (challenge), Profile.tsx, PeerRecognition.tsx.

**Exemplo prático.**

Notificacao 'Voce desbloqueou Mestre das Trilhas' -> abre /conquistas?highlight=achievement:42 com o emblema rolado ate a vista e pulsando, em vez de uma grade de 60 emblemas sem pista.
```ts
const id=texto(data?.achievement_id); if(type==='achievement'&&id) return `/conquistas?highlight=achievement:${id}`;
```

**Benefícios.** Negocio: fecha o ciclo notificar -> reconhecer -> engajar (gamificacao depende do feedback imediato). Usuario: nao precisa procurar o que motivou o aviso.

**Referência.** Material Design 3, Notifications (tap abre o conteudo relacionado) https://m3.material.io/foundations/content-design/notifications ; Apple HIG Notifications https://developer.apple.com/design/human-interface-guidelines/notifications

**Aceite.** Para os tipos achievement, quest, duel e kudos o URL gerado tem o id; a pagina destino rola e destaca o item; teste em src/test/notificationUrl.test.ts cobre os 4.

### 175. Pagina/folha de notificacoes com agrupamento e filtro (mobile e historico)

- **Impacto:** medio · **Esforço:** M · **Checagem:** não checada
- **Onde:** `src/components/NotificationCenter.tsx:214` · notificacao: lida/nao lida, agrupamento

**Como está hoje**

```
NotificationCenter.tsx:214 `<Popover open={open} ...>` com `PopoverContent` (:241) como unica superficie; lista plana (NotificationItem :60+) sem agrupar por dia/tipo, sem filtro 'nao lidas'; nao ha rota de notificacoes (grep 'notificacoes' em App.tsx: nenhuma). Em celular, popover pequeno com lista longa e acoes 'Limpar tudo' (:317) ao lado de itens.
```

**Proposta.** Mobile: abrir como Sheet inferior (ou rota /notificacoes) com abas Todas/Nao lidas; cabecalhos 'Hoje', 'Ontem', 'Esta semana'; itens do mesmo tipo e janela colapsam ('Ana e +3 curtiram'); 'Limpar tudo' pede confirmacao (acao destrutiva, hoje clique unico: handleClearAll :154-156/317). Desktop mantem Popover com link 'Ver todas' para a rota. A rota permite compartilhar link e voltar com o botao do aparelho.

**Exemplo prático.**

Colaborador no celular toca no sino: abre folha cheia com aba 'Nao lidas (4)'; marca todas; toca 'Limpar tudo' -> dialogo 'Apagar 38 notificacoes? Nao tem volta'.
```tsx
const Surface = isMobile ? Sheet : Popover;
const groups = groupBy(items, n => dayBucket(n.created_at));
```

**Benefícios.** Negocio: notificacoes viram historico util (auditoria de reconhecimentos). Usuario: nao perde aviso nem apaga tudo sem querer (perda de dado).

**Referência.** Material Design 3, Bottom sheets https://m3.material.io/components/bottom-sheets/overview ; NN/g, Confirmation dialogs https://www.nngroup.com/articles/confirmation-dialog/

**Aceite.** Em <640px o sino abre Sheet; existe /notificacoes com filtro e agrupamento; 'Limpar tudo' exige confirmacao; teste src/test/notificationCenterKeyboard.test.tsx continua verde.

### 176. Detalhe de recompensa, criar desafio e kudos como rota/parametro compartilhavel

- **Impacto:** medio · **Esforço:** M · **Checagem:** não checada
- **Onde:** `src/pages/Shop.tsx:33` · modal vs rota

**Como está hoje**

```
Estado so em memoria: Shop.tsx:33 `useState<ShopReward|null>(null)` e :195 Dialog; Duels.tsx:84 `<Dialog open={dialogOpen}>`; ManagerDashboard.tsx:214 `open={kudosOpen}`. useSearchParams aparece em so 6 arquivos (Runbook, ActionPlans, ResetPassword, IncidentMetrics...) e nenhum controla Dialog. Nao e possivel enviar link 'olha esta recompensa' nem recarregar e manter o modal.
```

**Proposta.** Regra do produto: modal para confirmacao curta/destrutiva e formulario simples; detalhe de item e fluxo com compartilhamento = rota ou query param. Implementar `?reward=<id>` (abre o detalhe/confirmacao, valida item existente e estoque; item inexistente -> toast e limpa param) e `/duelos?novo=1&oponente=<id>`; hook useDialogParam('reward'). Lista (ate 10): Shop.tsx, Duels.tsx, ManagerDashboard.tsx (kudos), Checkins.tsx, Feedback.tsx, Goals.tsx, Pdi.tsx.

**Exemplo prático.**

Gestor manda no chat '/loja?reward=42' -> colega clica e o detalhe 'Fone Bluetooth' abre direto; F5 mantem o modal; busca da proposta de escopo leva a este link.
```ts
const [sp,setSp]=useSearchParams(); const rewardId=sp.get('reward'); const selected=rewards?.find(r=>r.id===rewardId)
```

**Benefícios.** Negocio: compartilhamento organico de recompensas e desafios (viral interno). Usuario: recarregar nao perde contexto; Voltar do navegador funciona de forma natural.

**Referência.** NN/g, Modal & Nonmodal Dialogs https://www.nngroup.com/articles/modal-nonmodal-dialog/ ; React Router, Search Params https://reactrouter.com/en/main/hooks/use-search-params

**Aceite.** Abrir /loja?reward=<id> mostra o dialogo; fechar remove o param; id invalido nao quebra; recarregar mantem estado.

### 177. Tour de onboarding: nao interromper, persistir por usuario no servidor

- **Impacto:** medio · **Esforço:** M · **Checagem:** não checada
- **Onde:** `src/contexts/OnboardingTourContext.tsx:84` · onboarding/tour que atrapalha

**Como está hoje**

```
OnboardingTourContext.tsx:84-96 efeito auto-inicia `if (tour.triggerOnFirstVisit && !completedTours.includes(tour.id) && (!tour.route || location.pathname === tour.route)) { setActiveTour(tour); ... }` (dashboardTour: route '/' e triggerOnFirstVisit true, tours/dashboardTour.ts:7-8). Conclusao em localStorage com chave unica `onboarding-tours-completed` (:57, :64-80), sem user.id e sem servidor. Nao checa se ha dialog/notificacao a ser tratada nem se a chegada foi por deep link.
```

**Proposta.** (1) Chave por usuario e flag `tour_completed` em profiles (para nao repetir em novo aparelho/PWA vs navegador). (2) Atrasar o auto-start 800ms e so se nenhum dialog aberto e a navegacao nao veio de push/deep link (`?from=push`). (3) Botao 'Agora nao' que adia 7 dias e 'Pular' definitivo acessivel por teclado (Esc). (4) Tour nunca em /auth. Caso de borda: dois dispositivos ao mesmo tempo.

**Exemplo prático.**

Colaborador toca push 'Voce subiu no ranking' -> cai em '/' e o spotlight do tour toma a tela antes de ver o ranking; apos o fix o tour e adiado e o destaque do ranking aparece. No notebook novo ele ja viu o tour no celular: nao reaparece.
```ts
if(!seenOnServer && !isDeepLink && !document.querySelector('[role=dialog]')) setTimeout(()=>start(tour),800)
```

**Benefícios.** Negocio: onboarding menos irritante aumenta retencao dos primeiros dias. Usuario: sem sobreposicao no primeiro contato por notificacao; nao repete.

**Referência.** NN/g, Onboarding tutorials/Walkthroughs https://www.nngroup.com/articles/mobile-app-onboarding/ ; WCAG 2.2 SC 2.2.1 Timing Adjustable / 2.1.2 No Keyboard Trap https://www.w3.org/WAI/WCAG22/Understanding/no-keyboard-trap.html

**Aceite.** Segunda sessao/dispositivo nao exibe tour concluido; abrir '/' por deep link nao dispara tour; Esc dispensa o tour.

### 178. Atualizacao do PWA sem recarregar no meio de uma tarefa

- **Impacto:** medio · **Esforço:** M · **Checagem:** não checada
- **Onde:** `vite.config.ts:15` · PWA aberto junto com aba / atualizacao

**Como está hoje**

```
vite.config.ts:15 `registerType: "autoUpdate"` e `workbox` (:86-90) sem controle; `grep registerSW\|virtual:pwa src` retorna vazio (nenhum aviso de nova versao). Com autoUpdate o SW novo assume (skipWaiting/clientsClaim) e uma aba do navegador e o PWA instalado ficam em versoes diferentes ate recarregar; chunks lazy antigos (App.tsx usa lazy) podem dar 404 e ErrorBoundary (Providers.tsx:39) na proxima navegacao. Comportamento exato de reload NAO verificado (precisa testar build).
```

**Proposta.** Trocar para `registerType: 'prompt'` e usar useRegisterSW: toast persistente 'Nova versao disponivel — Atualizar' que so recarrega por clique ou quando nao ha formulario sujo/dialogo aberto; tratar erro de import dinamico (`ChunkLoadError`) com 'Atualizar e continuar' preservando a rota. Em PWA e aba simultaneos, a primeira que atualizar emite broadcast para a outra mostrar o mesmo aviso.

**Exemplo prático.**

Deploy novo as 10h; gestor com 'Criar missao' meio preenchido nao e recarregado; ve 'Nova versao disponivel' e atualiza depois de salvar.
```ts
const {needRefresh:[need],updateServiceWorker}=useRegisterSW(); need&&toast('Nova versao',{action:{label:'Atualizar',onClick:()=>updateServiceWorker(true)}})
```

**Benefícios.** Negocio: deploy frequente (merge = producao) sem perda de trabalho e sem tela de erro apos publicar. Usuario: controla quando atualizar.

**Referência.** web.dev, Handling service worker updates https://web.dev/articles/service-worker-lifecycle#updates ; vite-plugin-pwa, Prompt for update https://vite-pwa-org.netlify.app/guide/prompt-for-update.html

**Aceite.** Publicar versao nova mostra o toast e nao recarrega sozinho; clicar Atualizar recarrega; erro de chunk antigo oferece recarregar mantendo a rota.

### 179. Fazer resultado de quest e de usuario abrir o item certo (e respeitar o papel)

- **Impacto:** medio · **Esforço:** L · **Checagem:** checado
- **Onde:** `src/components/GlobalSearch.tsx:72` · busca: resultado leva direto a acao

**Como está hoje**

```
GlobalSearch.tsx:72-73 `case "quest": navigate("/manager"); break; case "user": navigate(`/profile`);` e o mesmo em handleRecentSelect :83-84. O id do resultado e descartado. /manager exige papel (App.tsx:232 `requiredRole="manager"`) e nao ha rota de perfil de terceiros (grep '/profile/:' em App.tsx: nenhuma).
```

**Proposta.** Quest: abrir rota que o proprio colaborador consegue ver (ex.: /estatisticas?quest=<id> ou pagina de quests do colaborador) e so mandar /manager?quest=<id> se o papel for gestor. Usuario: criar rota /profile/:id (somente leitura, com RLS ja existente) ou abrir painel de perfil resumido; nunca navegar para o proprio /profile ao clicar em outra pessoa. Casos de borda: usuario sem permissao -> esconder o grupo 'Quests de gestao' dos resultados; item removido -> toast 'Item nao existe mais' em vez de pagina vazia.

AJUSTE DA REVISAO: Proposta válida no diagnóstico, errada em 3 pontos técnicos e com esforço subestimado:

1) O `exemplo_pratico` cria um link morto novo: `navigate(`/quests/${id}`)` — **não existe rota `/quests`** em `src/App.tsx` (só `/quiz` na linha 268; o catch-all `src/App.tsx:311` `<Route path="*" element={<NotFound />} />` engole). Trocar um destino errado por um 404 é pior. Para colaborador: ou criar a rota de detalhe de quest, ou (mínimo) não oferecer o resultado.

2) `/manager?quest=<id>` não abre o item: `src/pages/ManagerDashboard.tsx` não tem `useSearchParams` (grep = zero ocorrências). O mesmo vale para `/estatisticas?quest=<id>` (rota existe, `src/App.tsx:243`, mas PersonalStats não lê o param). Sem ler o param, o gestor continua caindo na página genérica — o aceite "abre o item certo" não é atendido só mudando o `navigate`.

3) Esconder o grupo de quests para quem não é gestor exige esconder também o chip de filtro: `src/components/search/SearchFilters.tsx:93` renderiza `["all","trails","quests","users"]` sem condição — senão o colaborador seleciona "Quests" e vê lista vazia. Nome do grupo é "Quests", não "Quests de gestão". O gate é barato: `useRBAC().hasAnyRole(["manager","admin"])` (`src/hooks/useRBAC.ts:98-107`).

4) `/profile/:id` não é só rota: `src/pages/Profile.tsx` é a tela do próprio usuário (edição de nome, `useAvatarConfig(user?.id)`, `useUserRank()`), então é página nova de leitura, não reaproveitamento. RLS permite: `PROFILE_SAFE_COLUMNS` (`src/services/profilesService.ts:53-54`) + policy `"Authenticated users can view profiles" ... USING (true)` (migration 20261228140000:1184). Atenção: **`email` foi revogado** (`supabase/migrations/20261226210000_profiles_email_fora_do_allowlist.sql:19-20`) e não está em `PROFILE_SAFE_COLUMNS` — a tela de terceiro não pode mostrar e-mail (e, de quebra, `src/components/GlobalSearch.tsx:117` busca por `'email'`, campo que nem vem no payload: chave de busca morta).

Por isso esforço = L, não M (página nova + rota + param na tela de quest + gate + chip + estado "não existe mais"), e impacto = medio, não alto: a busca é entrada secundária (montada só em `src/components/dashboard/DashboardHeader.tsx` e `src/components/MobileDrawer.tsx`) e o caso ruim mostra tela de "Acesso Negado", não erro silencioso.

Bug mais grave e mais barato no MESMO arquivo, faça antes: as Ações Rápidas apontam para rotas inexistentes — `src/components/GlobalSearch.tsx:123` `{ id: "shop", ..., route: "/shop" }` e `:124` `{ id: "achievements", ..., route: "/achievements" }`, mais `:80` `actionRoutes = { ... shop: "/shop", achievements: "/achievements" ... }`. As rotas reais são `/loja` (`src/App.tsx:244`) e `/conquistas` (`src/App.tsx:242`): hoje "Loja de Recompensas" e "Conquistas" dão 404 (NotFound) — e esse grupo aparece **sem digitar nada**, para todo mundo. 3 linhas de diff, impacto alto.

Obs. de navegação a considerar no mesmo PR: `src/components/GlobalSearch.tsx:58` e `src/components/CommandPalette.tsx:67-70` registram ambos Cmd/Ctrl+K, e `<CommandPalette />` é global em `src/App.tsx`; os dois diálogos reagem ao mesmo atalho.

**Exemplo prático.**

Colaborador digita 'Ana', clica no resultado Ana Souza -> hoje abre o PROPRIO /profile (confunde) ; depois abre /profile/<id-da-ana> com botao 'Enviar kudos'.
```ts
case 'user': navigate(`/profile/${id}`); break;
case 'quest': navigate(isManager ? `/manager?quest=${id}` : `/quests/${id}`);
```

**Benefícios.** Negocio: busca passa a levar a acao (kudos, duelo), nao so a uma pagina generica. Usuario: remove o resultado 'enganoso' e o bloqueio de acesso para quem nao e gestor.

**Referência.** NN/g, Search: Designing for Task Completion https://www.nngroup.com/articles/search-interface/ ; Material Design 3, Search https://m3.material.io/components/search/guidelines

**Aceite.** Clicar em resultado de usuario abre a pagina daquele id; colaborador (sem papel manager) nunca e levado a /manager por resultado; recentes seguem o mesmo destino.

<details><summary>Checagem do estado atual</summary>

Todas as 4 afirmações do estado atual conferem, lidas agora:
1) `src/components/GlobalSearch.tsx:70-74` literal: `case "trail": navigate(`/trails/${id}`); break;` / `case "quest": navigate("/manager"); break;` / `case "user": navigate(`/profile`); break;` — o `id` chega em `handleSelect` (linha 67) e só é usado em `saveRecentSearch` (linha 68), nunca na navegação de quest/user.
2) Repetido em `handleRecentSelect`, `src/components/GlobalSearch.tsx:83-84`: `case "quest": navigate("/manager"); break;` / `case "user": navigate(`/profile`); break;`.
3) `src/App.tsx:232`: `<Route path="/manager" element={<ProtectedRoute requiredRole="manager">...` e `src/components/rbac/ProtectedRoute.tsx:105-113` renderiza a tela "Acesso Negado" quando `!hasAccess` — ou seja, colaborador que clica num resultado de quest cai numa tela de bloqueio.
4) Não existe rota de perfil de terceiros: `src/App.tsx:231` só tem `<Route path="/profile" element={<ProtectedRoute><PageTransition><Profile />...` e `src/pages/Profile.tsx:62-88` não usa `useParams` — busca fixa `.eq("id", user.id)`.

O caso de borda do colaborador é real: `src/services/questsService.ts:35` lê `custom_quests` e a policy congelada em `supabase/migrations/20261228140000_congela_rls_e_grants_producao.sql:875` é `"Everyone can view active quests" ... FOR SELECT TO public USING ((status = 'active') OR ...)`. Logo o colaborador VÊ o grupo de quests (heading "Quests", `src/components/search/SearchResultsList.tsx`, CommandGroup heading="Quests") e é levado ao bloqueio.

Não está resolvido em outro lugar: não achei nenhum componente/rota de perfil de terceiro (`grep -rln "UserProfileModal|ProfilePreview|UserProfileSheet|MemberProfile" src` = vazio); o outro palette, `src/components/CommandPalette.tsx:103-110`, é só navegação estática (`handleNavigate("/conquistas")`), não busca quest/usuário. Nem shadcn/cmdk nem Radix resolvem destino de resultado.

</details>

### 180. Botao Voltar do celular fecha o modal/folha em vez de sair da pagina

- **Impacto:** medio · **Esforço:** L · **Checagem:** checado
- **Onde:** `src/components/ui/dialog.tsx:30` · modal vs rota / Voltar

**Como está hoje**

```
`grep -rn popstate src` retorna vazio; ui/dialog.tsx, ui/sheet.tsx e ui/drawer.tsx (Radix/vaul) nao empurram entrada no historico. Shop.tsx:33 guarda `selectedReward` em useState; MobileDrawer e CommandDialog (GlobalSearch.tsx:153) idem. No Android/PWA o gesto Voltar com o dialogo aberto sai da pagina (e perde o modal).
```

**Proposta.** Hook useHistoryModal(open,onClose): ao abrir faz `history.pushState({modal:id},'')`; popstate fecha; ao fechar por UI faz history.back() se a entrada e a do modal. Aplicar em Dialog, Sheet, Drawer e CommandDialog em viewport mobile/PWA standalone. Caso de borda: modal aberto por deep link nao deve empilhar duas entradas; fechamento programatico apos navigate nao pode chamar back.

AJUSTE DA REVISAO: Manter a ideia, corrigir a implementação em 5 pontos: (1) NÃO usar `history.pushState` cru — preserva o bookkeeping do react-router 7: ou `history.pushState({ ...window.history.state, tgModal: id }, "")` ou, melhor, passar pelo router (`navigate(location.pathname + location.search, { state: { ...location.state, tgModal: id } })` e fechar com `navigate(-1)`), senão o `idx` de node_modules/react-router/dist/development/chunk-6KYCQHYJ.mjs:222/286 é apagado e `navigate(-1)`/useSmartBack passam a operar com índice NaN. (2) NÃO colocar o hook dentro de `DialogContent` em src/components/ui/dialog.tsx (80 arquivos consumidores + stories + testes jsdom): criar `src/hooks/useHistoryModal.ts` e aplicar opt-in apenas nos overlays de fluxo mobile — Shop.tsx:195 (Confirmar Resgate), MobileDrawer.tsx (ui/drawer), GlobalSearch.tsx:153 — ou, se quiser global, expor prop `historyAware` no wrapper `Dialog` (dialog.tsx:7) com default false. (3) Stack LIFO com id próprio: fechar por UI só chama `history.back()` se a entrada do topo for a daquele modal (compare `window.history.state?.tgModal === id`); modais aninhados (dialog dentro de sheet) precisam fechar em ordem. (4) Fechamento após navegação: em GlobalSearch.tsx:69-85 e :130-131 o padrão é `setOpen(false)` seguido de `navigate(...)`, e MobileDrawer navega com o drawer aberto — nesses casos o fechamento deve descartar a entrada (flag `skipBack`) antes do navigate, ou sobra entrada órfã e o primeiro Voltar "não faz nada". (5) Aceite: trocar o teste por (a) teste unitário vitest do hook (pushState/popstate em jsdom, inclusive o caso "fechar pelo X não deixa entrada extra") e (b) se quiser E2E, adicionar um project mobile novo em playwright.config.ts (hoje só existe `chromium`/Desktop Chrome, linhas 14-17) — isso é escopo extra, não cabe em "M". Guardar por `window.matchMedia("(display-mode: standalone)")`/viewport reaproveitando a detecção que já existe em src/hooks/usePWAInstall.ts:21-23 em vez de escrever outra.

**Exemplo prático.**

Colaborador no celular abre 'Confirmar Resgate' e toca Voltar do sistema -> hoje vai para a tela anterior; depois fecha so o modal e continua em /loja.
```ts
useEffect(()=>{ if(!open) return; history.pushState({m:id},''); const h=()=>onClose(); addEventListener('popstate',h); return()=>removeEventListener('popstate',h)},[open])
```

**Benefícios.** Negocio: menos abandono no fluxo de resgate no mobile (maior parte dos colaboradores). Usuario: comportamento esperado do Voltar.

**Referência.** Material Design 3, Predictive back / Navigation https://m3.material.io/foundations/interaction/gestures ; NN/g, Back button https://www.nngroup.com/articles/back-button/

**Aceite.** Em viewport 390px e display-mode standalone, abrir dialogo e acionar history.back fecha so o dialogo (teste Playwright mobile); fechar pelo X nao deixa entrada extra.

<details><summary>Checagem do estado atual</summary>

Estado atual confere, verificado agora: (1) `grep -rn popstate src/` retorna vazio (zero linhas) e `grep -rn "history.pushState|history.back|window.history" src/` só acha 3 usos, nenhum ligado a overlay — src/hooks/useNavigationHelpers.ts:21 `if (hasHistory.current && window.history.length > 2)`, src/pages/Auth.tsx:94 `window.history.replaceState(...)`, src/pages/NotFound.tsx:72 `onClick={() => window.history.back()}`. (2) src/components/ui/dialog.tsx:7 `const Dialog = DialogPrimitive.Root;` e DialogContent (L30-52) só montam Portal/Overlay/Content do Radix — nenhuma entrada de histórico; src/components/ui/sheet.tsx:1 `import * as SheetPrimitive from "@radix-ui/react-dialog"` e src/components/ui/drawer.tsx:2 `import { Drawer as DrawerPrimitive } from "vaul"` idem (nem Radix 1.3.1 nem vaul 1.1.2 tocam history — package.json:51 e :103). (3) src/pages/Shop.tsx:33 `const [selectedReward, setSelectedReward] = useState<ShopReward | null>(null);` e :195 `<Dialog open={!!selectedReward} onOpenChange={() => { setSelectedReward(null); ... }}>` com DialogTitle "Confirmar Resgate" (:205) — estado puro em React. (4) src/components/GlobalSearch.tsx:153 `<CommandDialog open={open} onOpenChange={setOpen}>` e src/components/ui/command.tsx:26-34 `CommandDialog` = `<Dialog {...props}><DialogContent ...>` — mesma base. Logo: no Android/PWA o Voltar com modal aberto realmente sai da rota. NÃO está resolvido em outro lugar. Impacto é médio, não alto: nenhum desses modais guarda formulário longo (o de resgate é confirmar/cancelar, Shop.tsx:249-264), o usuário volta para /loja em 1 toque pela MobileBottomNav, e não há perda de dado — é atrito/expectativa quebrada, não abandono mensurável. Esforço é L, não M: 80 arquivos importam `@/components/ui/dialog` (contagem `grep -rln 'ui/dialog"' src/ | wc -l` = 80), 3 o sheet e 2 o drawer, então mexer dentro do primitivo muda os 80 de uma vez (inclui dialogs de admin desktop, aninhados e src/stories/overlays/Modals.stories.tsx). Quebra real que a proposta ignora: react-router-dom 7.18.7 (package.json:98, `<BrowserRouter>` em src/App.tsx:2 e :319) guarda o índice do histórico DENTRO do state — node_modules/react-router/dist/development/chunk-6KYCQHYJ.mjs:222 `function getHistoryState(location, index) { return { usr: location.state, key: location.key, idx: index, ... } }` e :286-292 `function getIndex() { let state = globalHistory.state || { idx: null }; return state.idx; }` + `let delta = nextIndex == null ? null : nextIndex - index;`. O snippet da proposta (`history.pushState({m:id},'')`) sobrescreve esse state e zera o `idx`, corrompendo o índice interno do router (próximos push viram `idx: NaN`, delta null no pop). Além disso src/App.tsx:212 `useSwipeNavigation()` registra touchstart/touchend em `window` (useSwipeNavigation.ts:41-42, passive) e chama `goBack()` → com entrada de modal no stack o swipe de borda passa a fechar o modal em vez de navegar (muda comportamento existente), e useSmartBack decide por `window.history.length > 2` (useNavigationHelpers.ts:21), métrica que infla com as entradas sintéticas. O aceite como escrito não roda: playwright.config.ts:14-17 tem um único project `name: 'chromium'` com `devices['Desktop Chrome']` — não existe projeto mobile nem forma de emular display-mode standalone ali. Acessibilidade do Radix não é afetada (a mudança é só de histórico, fora do Portal/focus trap).

</details>

### 181. Impedir fechar o modal de resgate durante a compra em andamento

- **Impacto:** baixo · **Esforço:** S · **Checagem:** checado
- **Onde:** `src/pages/Shop.tsx:195` · modal: fechar com Esc/clique fora

**Como está hoje**

```
Shop.tsx:195 `<Dialog open={!!selectedReward} onOpenChange={() => { setSelectedReward(null); setFlashSalePrice(undefined); }}>` fecha incondicionalmente (Esc, clique fora, X) mesmo com `purchaseMutation.isPending` (botao desabilita so em :259 `disabled={purchaseMutation.isPending}`). Resultado da compra so chega via onSuccess (:55-58), que depois chama triggerCelebration; em erro o usuario ja nao ve o dialogo.
```

**Proposta.** `onOpenChange={(o)=>{ if(!o && purchaseMutation.isPending) return; ... }}` e `onInteractOutside/onEscapeKeyDown` com preventDefault enquanto isPending; botao Cancelar tambem desabilitado; mostrar estado 'Sincronizando...' ja existente. Se a aba fechou/reload no meio: ao voltar, checar ultimo pedido para nao deixar o usuario em duvida. Padrao repetido: Duels.tsx:84, ManagerDashboard.tsx:214 (kudos), Checkins.tsx, Feedback.tsx, Goals.tsx, Pdi.tsx (todos Dialog com onOpenChange simples).

AJUSTE DA REVISAO: Manter a mudanca, mas reescrever a justificativa e cortar escopo:

1) Beneficio real = so nao perder o contexto da confirmacao e mostrar o erro dentro do dialogo. Remover de "beneficios" "evita resgate duplicado" e "contestacao de moedas": ja coberto por RewardCard.tsx:172 + Shop.tsx:259 + RPC `spend_coins` (shopService.ts:151-158). Impacto alto → baixo.

2) Remover a referencia a WCAG 3.3.4: a prevencao de erro ja e atendida pelo proprio passo de confirmacao (Shop.tsx:195-262). Se quiser norma, a pertinente e o oposto — WCAG 2.1.2 (sem armadilha de teclado), que o fix precisa respeitar.

3) Implementacao segura:
- `onOpenChange={(open) => { if (!open && purchaseMutation.isPending) return; if (!open) { setSelectedReward(null); setFlashSalePrice(undefined); } }}` (cobre tambem o X hardcoded de dialog.tsx:47, que nao aceita `disabled`).
- `onEscapeKeyDown`/`onInteractOutside` com `preventDefault()` so enquanto `purchaseMutation.isPending`.
- Nao bloquear para sempre: nao ha timeout em shopService.ts:151. Liberar o fechamento apos ~10s de pendencia (ou `aria-busy` + manter Esc liberado e apenas avisar), senao a usuaria fica presa se a rede pendurar.
- Marcar o X e o "Abortar" com `aria-disabled` enquanto pendente; desabilitar o "Abortar" (:252) e cosmetico — ele nao cancela a mutation.

4) Erro dentro do dialogo: exige expor o erro na pagina. Hoje o erro so existe como toast (useShop.ts:65). Usar `purchaseMutation.error?.message` num bloco de alerta no DialogContent (`role="alert"`), sem mexer no toast do hook.

5) Cortar do escopo "se a aba fechou/reload no meio, checar ultimo pedido": isso e outra tarefa (persistencia/idempotencia) e nao cabe em S; o historico ja existe na aba "ARQUIVO DE AQUISICOES" (Shop.tsx, `<PurchaseHistory />`).

6) Replicar em Duels.tsx:84 / ManagerDashboard.tsx:214 nao se justifica por este argumento — nao sao financeiros. Tratar como item separado, se for o caso.

**Exemplo prático.**

Usuaria clica Confirmar, rede lenta, aperta Esc: hoje o dialogo some e ela nao sabe se comprou; depois do fix o dialogo permanece 'Sincronizando...' ate resolver e mostra erro dentro dele se falhar.
```tsx
<DialogContent onEscapeKeyDown={e=>pending&&e.preventDefault()} onInteractOutside={e=>pending&&e.preventDefault()}>
```

**Benefícios.** Negocio: evita resgate duplicado (usuario reabre e compra de novo) e contestacao de moedas. Usuario: feedback inequivoco de sucesso/erro.

**Referência.** WCAG 2.2 SC 3.3.4 Error Prevention (Legal, Financial, Data) https://www.w3.org/WAI/WCAG22/Understanding/error-prevention-legal-financial-data.html ; Material Design 3, Dialogs https://m3.material.io/components/dialogs/guidelines

**Aceite.** Com mutation pendente, Esc/clique fora/X nao fecham; erro de compra aparece dentro do dialogo; teste de Shop cobre o caso.

<details><summary>Checagem do estado atual</summary>

O trecho literal confere: src/pages/Shop.tsx:195 `<Dialog open={!!selectedReward} onOpenChange={() => { setSelectedReward(null); setFlashSalePrice(undefined); }}>` fecha sem checar pendencia; Shop.tsx:259 `disabled={purchaseMutation.isPending}` e :262 `{purchaseMutation.isPending ? "SINCRONIZANDO..." : "CONFIRMAR AQUISICAO"}`; Shop.tsx:56 `onSuccess: () => { setSelectedReward(null); ... triggerCelebration(rewardRarity); }`; botao Abortar em :252 `onClick={() => setSelectedReward(null)}` (nao cancela a mutation).

MAS o beneficio alegado ja esta resolvido em outro lugar, em tres camadas:
1) Feedback nao se perde ao fechar: src/hooks/useShop.ts:62 `toast.success("🎉 Recompensa resgatada com sucesso!")` e :65 `toast.error(error.message || "Erro ao resgatar recompensa")`, com o Sonner montado globalmente em src/components/Providers.tsx:63 `<Sonner />` (linha 13 `import { Toaster as Sonner } from "@/components/ui/sonner"`). Fechou no Esc, a usuaria ainda recebe sucesso/erro em toast — e a celebracao dispara igual (Shop.tsx:56).
2) Resgate duplicado ja esta bloqueado: src/components/shop/RewardCard.tsx:23 `const isPurchasing = purchasingRewardId === reward.id;` + :172 `disabled={!canAfford || !inStock || isPurchasing}`, e `purchasingRewardId` so e limpo em `onSettled` (Shop.tsx:57), ou seja persiste depois do dialogo fechar. Para qualquer outra recompensa, o botao de confirmar do dialogo esta desabilitado pelo mesmo `purchaseMutation.isPending` (:259), porque a mutation e uma so.
3) Contestacao de moedas: src/services/shopService.ts:151-158 debita por RPC `spend_coins` com saldo validado no banco (`spendError.message === "coins insuficientes"` → "Moedas insuficientes"); nao ha caminho para saldo negativo por clique duplo.

Sobre quebrar algo: nao quebra Radix — src/components/ui/dialog.tsx:43 repassa `{...props}` para `DialogPrimitive.Content`, entao `onEscapeKeyDown`/`onInteractOutside` funcionam. Dois detalhes reais: o X e hardcoded no componente compartilhado (dialog.tsx:47 `<DialogPrimitive.Close className="absolute right-4 top-4 ...">`), sem prop `disabled` — so o guard em `onOpenChange` o neutraliza, e ele continua focavel/clicavel sem indicar bloqueio; e nao ha timeout na chamada (shopService.ts:151), logo travar Esc indefinidamente cria risco de keyboard trap (WCAG 2.1.2) se a requisicao pendurar.

O aceite "teste de Shop cobre o caso" ainda nao tem base: nao existe teste da pagina Shop — so src/components/shop/__tests__/ProductGridLoading.test.tsx e RewardCardImage.test.tsx.

Padrao repetido confere parcialmente: src/pages/Duels.tsx:84 `<Dialog open={dialogOpen} onOpenChange={setDialogOpen}>` e src/pages/ManagerDashboard.tsx:214 `<Dialog open={kudosOpen} onOpenChange={setKudosOpen}>` — mas sao dialogos de formulario, nao transacao financeira; o argumento WCAG 3.3.4 nao se estende a eles.

</details>

---

## Bloco 11 — Instrumentação, KPIs e validação

### 182. Roteiro pronto de teste de usabilidade com 5 usuarios por perfil e fluxo

- **Impacto:** medio · **Esforço:** S · **Checagem:** checado
- **Onde:** `docs/ux/roteiro-usabilidade.md (novo):1` · teste de usabilidade

**Como está hoje**

```
Nao existe: `grep -rniE "usabilidade|roteiro|think.aloud|heuristic" docs` = vazio; docs/agentes e docs/ nao tem pasta de pesquisa. Fluxos reais para testar: login Auth.tsx, resgate Shop.tsx:50-195, ponto Attendance, kudos PeerRecognition, trilha/modulo, criar missao QuestBuilder, campanha admin.
```

**Proposta.** Entregar um roteiro padrao, 45 min por sessao, 5 pessoas por perfil (NN/g: 5 acham ~85% dos problemas; fazer 2 rodadas). Perfis: (A) colaborador no celular real do dia a dia; (B) gestor no desktop; (C) admin em tela densa. Tarefas com criterio de sucesso e tempo-alvo: A1 entrar com 2FA e chegar ao inicio (<60s); A2 resgatar uma recompensa de 200 moedas (<90s, 0 ajuda); A3 registrar ponto (<20s); A4 dar um kudos a um colega (<40s); A5 concluir 1 modulo de trilha e voltar a lista (<2 min, sem se perder); A6 achar a Liga e a propria posicao (<30s); B1 criar missao e atribuir a equipe (<4 min); B2 aprovar um resgate pendente; B3 achar o relatorio da equipe; C1 criar campanha com meta; C2 achar quem alterou um papel (Auditoria); C3 achar uma rota 'escondida' (/previsoes, /chefao). Metodo: pensar em voz alta, moderador neutro, sem dar dica, registrar: sucesso (S/P/F), tempo, erros, cliques no Voltar, frases literais; ao final SUS + 1 pergunta 'o que foi mais confuso?'. Consentimento por escrito (LGPD), sem gravar rosto sem autorizacao; conta de teste dedicada com saldo e dados ficticios. Saida: planilha de achados com severidade 0-4 (Nielsen) e dono.

AJUSTE DA REVISAO: 1) Corrigir o exemplo prático: a Loja não está no menu "mais" — ela não existe na bottom nav (src/components/mobile/MobileBottomNav.tsx:15-30, `mainNavItems` + `moreNavItems`); só aparece no drawer (src/components/MobileDrawer.tsx:48 `{ icon: ShoppingBag, label: "Loja", path: "/loja" }`) e na sidebar desktop (src/components/AppSidebar.tsx:125). O achado real é mais grave do que a proposta descreve: no celular, chegar à Loja exige abrir o MobileDrawer. Usar a rota `/loja` (src/App.tsx:244), não `/shop`, e o caminho `src/components/mobile/MobileBottomNav.tsx`.

2) Trocar a tarefa C3: `/previsoes` e `/chefao` já estão na AppSidebar (L99-100), no MobileDrawer (L54,56) e nos breadcrumbs (GlobalBreadcrumbs.tsx:58-60) desde o PR #72. Substituir por duas tarefas que o código sustenta: C3a "no celular, encontre a Loja e veja seu saldo" (mede o custo do drawer vs. bottom nav); C3b "encontre o Admin da Loja" (`/loja/admin`, src/App.tsx:305, requiredRole="admin").

3) Tirar a rodada piloto do `aceite`. O agente não modera sessão com humano (AGENTS.md: nada de passo manual do dono); aceite executável = o arquivo `docs/ux/roteiro-usabilidade.md` com tarefas, critérios, termo e modelo de planilha. A rodada piloto fica como item separado, do dono/RH, com data.

4) O repo é PÚBLICO: o termo de consentimento LGPD e a seção de conta de teste não podem conter nome real, e-mail, CPF de participante nem credencial/e-mail da conta de teste — só placeholders (`<nome>`, `<e-mail>`), e os achados/transcrições ficam fora do repo. Dizer isso explicitamente no doc.

5) Ajustar 2 tempos-alvo ao que o código faz: A1 (<60s) inclui `verify-ip` por edge function com allowlist (src/pages/Auth.tsx:52 `if (!isFunctionDeployed("verify-ip"))`) e verificação 2FA (L160) — medir "tempo até o dashboard" separando espera de rede de hesitação do usuário, senão o número mede deploy, não usabilidade. A2 precisa de recompensa com `price_coins` ≤ saldo da conta de teste, porque o resgate passa pelo diálogo "Confirmar Resgate" (src/pages/Shop.tsx:205) que mostra saldo remanescente (L242).

**Exemplo prático.**

Rodada 1 (5 colaboradores): 4/5 nao acham a tela de resgate pelo menu inferior (so Dashboard, Metas, Ligas, Trilhas aparecem, MobileBottomNav.tsx:16-19; Loja fica em 'mais') => achado severidade 3, vira item de backlog com tempo-alvo 90 s.
Roteiro (trecho): 'Imagine que voce juntou moedas e quer trocar por uma garrafa termica. Mostre como faria.' Nao dizer onde clicar.

**Benefícios.** Barato (1 dia por perfil) e revela problemas que nenhuma metrica mostra; da evidencia qualitativa para priorizar a reforma. Nao depende de nenhum codigo novo.

**Referência.** NN/g Why 5 users: https://www.nngroup.com/articles/why-you-only-need-to-test-with-5-users/ ; NN/g Usability testing 101: https://www.nngroup.com/articles/usability-testing-101/ ; severidade: https://www.nngroup.com/articles/how-to-rate-the-severity-of-usability-problems/

**Aceite.** Arquivo docs/ux/roteiro-usabilidade.md com as tarefas, criterios de sucesso, termo de consentimento e planilha de achados; 1 rodada piloto de 1 usuario por perfil executada e roteiro ajustado.

<details><summary>Checagem do estado atual</summary>

(a) O núcleo do "estado atual" confere. `ls docs/` hoje devolve apenas `AUTOMACAO_LOCAL.md agentes api auditoria-rpc-2811.md contexto estado incidente-migrate-helper.md pendencias planos prod-readiness.md` — não existe `docs/ux/` (`ls docs/ux/: No such file or directory`), e `grep -rniE "usabilidade|roteiro|think.aloud|heuristic" docs --include="*.md"` devolve zero linhas (os 4 arquivos que apareceram num grep anterior eram só substring de "SUS" dentro de palavras; com `\bSUS\b` = vazio). Os fluxos citados existem mesmo: src/pages/Auth.tsx:22 `type AuthView = "login" | "signup" | "2fa-verify"` e :160 `const is2FA = await twoFactorService.isTwoFactorEnabled(data.user.id)`; src/pages/Shop.tsx:205 `<DialogTitle ...>Confirmar Resgate</DialogTitle>` (270 linhas, faixa 50-195 válida); src/App.tsx:239 `<Route path="/ponto" ... <Attendance />`; src/components/PeerRecognition.tsx renderizado em src/components/dashboard/DashboardLeftColumn.tsx:100 `<PeerRecognitionLazy />`; src/App.tsx:235 `/audit` (AuditLogs, requiredRole="admin"), :306 `/campanhas`, :237-238 `/trails` e `/trails/:id`.

(b) Não está resolvido em outro lugar: nenhum componente, hook, CSS ou lib substitui teste com usuário. Não há nada em docs que descreva método de pesquisa.

(c) Impacto inflado. O entregável é um .md: zero mudança de produto, e o valor só aparece se alguém recrutar 15 pessoas e moderar 15 sessões. Pelo AGENTS.md ("Nunca passo manual do dono... o agente executa a engenharia inteira via MCP"), o agente não consegue executar nem a rodada piloto exigida no `aceite` — o doc entra como ativo parado até o dono/RH agendar. Rebaixei para médio; esforço S confere para escrever o arquivo (um .md, sem código, sem CI: o guarda GA02 `scripts/ci/check-claude-md-integrity.mjs` só cobre `AGENTS.md`/`CLAUDE.md`/`docs/agentes/*.md`, não `docs/ux/`).

(d) Não quebra nada — não toca rota, atalho nem acessibilidade do Radix.

PORÉM dois fatos do exemplo/das tarefas estão errados: (1) src/components/mobile/MobileBottomNav.tsx:15-30 — `mainNavItems` = Dashboard "/", Metas "/goals", Ligas "/leagues", Trilhas "/trails"; `moreNavItems` = Quiz Diário, Estatísticas, Feed Social, Perfil, Conquistas, Avisos, Painel Admin, Pesquisas. **Loja não está no "mais"** — não está em lugar nenhum da bottom nav; e a rota é `/loja` (src/App.tsx:244), não `/shop`. O caminho do arquivo também não é `src/components/MobileBottomNav.tsx` e sim `src/components/mobile/MobileBottomNav.tsx`. (2) A tarefa C3 ("achar uma rota escondida /previsoes, /chefao") está obsoleta: docs/pendencias/04-navegacao-rotas-sem-entrada-rota-fantasma.md:3 `Estado: **CONCLUIDO** via PR #72` e o código confirma — src/components/AppSidebar.tsx:99-101, src/components/MobileDrawer.tsx:54-56 e src/components/navigation/GlobalBreadcrumbs.tsx:58-60 já têm Previsões/Chefão/Pergunta do Dia.

</details>

### 183. Medir uso do Voltar (botao, gesto de borda, popstate) e Voltar que nao volta

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/hooks/useNavigationHelpers.ts:20` · uso do Voltar

**Como está hoje**

```
src/hooks/useNavigationHelpers.ts:20-26 `const goBack = useCallback(() => { if (hasHistory.current && window.history.length > 2) { navigate(-1); } else { navigate(fallbackPath); }`; src/hooks/useSwipeNavigation.ts:34-38 chama `haptic.trigger("medium"); goBack();` ; NotFound.tsx:63 usa `window.history.back()` direto; DesktopBackButton em PageShell.tsx:~90. Nada disso emite evento.
```

**Proposta.** Emitir `nav_back` com {method:'button'|'swipe'|'browser'(popstate, via useNavigationType==='POP'), used_fallback:boolean, from, to}. Indicadores: (a) taxa de Voltar por pagina = nav_back/page_view (alta = usuario se perdeu ou a tela nao entrega); (b) fallback_rate (usuario entrou por link direto/push e o Voltar mandou para '/' em vez do pai logico); (c) 'ping-pong' A->B->A em <5s (clicou errado). Borda: `window.history.length > 2` e heuristica fraca (conta abas anteriores do mesmo tab), por isso o evento deve registrar used_fallback para calibrar depois.

**Exemplo prático.**

Painel mostra que /trails/:id tem 38% de Voltar em <5s => a lista de trilhas nao mostra o suficiente antes do clique; aciona melhoria no card.
```ts
const goBack = useCallback(()=>{ const fb = !(hasHistory.current && history.length>2);
  track('nav_back',{method, used_fallback: fb, from: toPattern(location.pathname)});
  fb ? navigate(fallbackPath) : navigate(-1); },[...]);
```

**Benefícios.** Detecta telas confusas sem perguntar ao usuario; valida diretamente qualquer mudanca de breadcrumb/voltar.

**Referência.** NN/g Back button (navegacao previsivel): https://www.nngroup.com/articles/back-button-ux/ ; Apple HIG Navigation: https://developer.apple.com/design/human-interface-guidelines/navigation-and-search

**Aceite.** Teste do hook: com historico => nav_back used_fallback=false e navigate(-1); sem historico => true e navigate(fallback); swipe e botao geram method distinto.

### 184. Registrar 404 e rota morta em producao (hoje so console em DEV)

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/pages/NotFound.tsx:9` · 404 e rota morta

**Como está hoje**

```
src/pages/NotFound.tsx:9-12 `// Log 404 only in development` `if (import.meta.env.DEV) { console.warn("404 Error: ...", location.pathname); }` => em producao nada e registrado. App.tsx:292 `<Route path="*" element={<NotFound />} />`. Auditoria estatica que rodei (links/navigate/path de componentes vs 88 rotas de App.tsx) = 0 link interno morto hoje, entao 404 real vem de bookmark antigo, push com url errada e links externos.
```

**Proposta.** Em useEffect do NotFound: track('route_404',{path_sanitizado, referrer_interno: document.referrer da mesma origem ? pagina anterior : 'externo', source: location.state?.from}) e Sentry.captureMessage('404', level info, fingerprint por path). Sanitizar: remover query e trocar segmentos que parecem id (uuid/numero) por ':id'. KPI: 404 por 1000 page_views (meta < 0.5%) e top 10 paths. Borda: bots/scanners (/wp-admin) poluem: ignorar quando nao ha sessao autenticada e agrupar em 'scanner'. Complementar: sugerir na propria tela rota parecida (Levenshtein sobre a lista de rotas) para recuperar o usuario.

**Exemplo prático.**

Semana 1: top 404 = '/ranking' (rota antiga). Cria redirect `/ranking -> /leagues` e o 404 some do painel; usuario com push antigo passa a cair na tela certa.
```tsx
useEffect(()=>{ track('route_404',{path: sanitize(location.pathname), from_internal: !!location.state?.from}); },[location.pathname]);
```

**Benefícios.** Transforma rota morta em backlog priorizado; evita a sensacao de produto quebrado vinda de push/e-mail com link velho (campanha de push ja existe no produto).

**Referência.** NN/g 404 error pages: https://www.nngroup.com/articles/404-error-pages/ ; Sentry fingerprinting: https://docs.sentry.io/platforms/javascript/usage/sdk-fingerprinting/

**Aceite.** Acessar /rota-xyz autenticado grava 1 evento route_404 com path '/rota-xyz'; /trails/<uuid> invalido grava '/trails/:id'; nenhum evento em DEV duplicado.

### 185. Web Vitals (INP/LCP/CLS) por rota em campo, nao so em DEV

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/main.tsx:24` · desempenho percebido da navegacao

**Como está hoje**

```
src/hooks/usePerformanceTrack.ts:13-30 loga mount time so `if (import.meta.env.DEV)`; `grep -rn "web-vitals\|PerformanceObserver" src` = vazio; Sentry tem `browserTracingIntegration()` (main.tsx:24) com `tracesSampleRate: IS_PROD ? 0.1` (:31) e rotas sem nome parametrizado. TopLoadingBar.tsx:~40 `setTimeout(completeLoading, 300)` e uma animacao fixa de 300ms, nao mede carregamento real (o proprio comentario admite).
```

**Proposta.** Coletar INP, LCP e CLS com PerformanceObserver nativo (ou `web-vitals`, ~2 KB, dependencia nova: avisar na PR) e anexar ao evento com route_pattern e viewport; amostragem 100% para eventos de vitals (sao poucos por sessao). Metas Google (p75): LCP <= 2,5 s, INP <= 200 ms, CLS <= 0,1. Medir tambem 'tempo de transicao de rota' = Suspense resolvido - clique (performance.mark em click de link ate o primeiro render da rota). Borda: p75 em celular de entrada (colaborador de loja/producao) pode ser 2x pior que desktop: segmentar por viewport. Aviso: o TopLoadingBar mente se a pagina demora >300ms.

**Exemplo prático.**

Relatorio: INP p75 em /feed no mobile = 410 ms (ruim) => priorizar virtualizar lista; depois do fix cai para 180 ms.
```ts
import {onINP,onLCP,onCLS} from 'web-vitals';
[onINP,onLCP,onCLS].forEach(f=>f(m=>track('vital',{name:m.name,value:m.value,route:currentPattern()})));
```

**Benefícios.** Prova objetivamente se a navegacao ficou mais rapida; usuarios de celular simples sao os mais beneficiados.

**Referência.** web.dev Core Web Vitals: https://web.dev/articles/vitals ; INP: https://web.dev/articles/inp

**Aceite.** Em build de producao, carregar /feed gera evento vital LCP/CLS com route '/feed'; INP aparece apos uma interacao; teste unitario do mapeamento nome->route.

### 186. Nomear transacoes do Sentry por padrao de rota (rotas parametrizadas)

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/main.tsx:24` · hook de rota / observabilidade

**Como está hoje**

```
src/main.tsx:24 `Sentry.browserTracingIntegration(),` generico: sem integracao com react-router, entao transacoes e breadcrumbs ficam com URL crua (/trails/<uuid>, /eventos/<id>, /campanhas/<id>/ranking-equipes) em vez de '/trails/:id'. Rotas com parametro em App.tsx: 238, 245, 229, 261..., 268 etc.
```

**Proposta.** Trocar por `Sentry.reactRouterV6BrowserTracingIntegration({ useEffect, useLocation, useNavigationType, createRoutesFromChildren, matchRoutes })` e envolver `Routes` com `Sentry.withSentryReactRouterV6Routing(Routes)` em AnimatedRoutes. Resultado: agrupamento por padrao (p75 de '/trails/:id'), tag de rota em todos os erros. Atualizar src/test/sentryPrivacy.test.ts que mocka so browserTracingIntegration (:3). Borda: key={location.pathname} no <Routes> (App.tsx:222) remonta a arvore a cada rota; validar que o wrapper nao duplica spans. Nao ativar enquanto o DSN nao estiver confirmado (proposta 1).

**Exemplo prático.**

Sentry: 'Performance > /trails/:id: p75 1,8 s; 4% erro' em vez de 2000 transacoes distintas por uuid.
```tsx
const SentryRoutes = Sentry.withSentryReactRouterV6Routing(Routes);
<SentryRoutes location={location} key={location.pathname}>
```

**Benefícios.** Torna legiveis os dados de desempenho/erro por tela, sem custo adicional de coleta.

**Referência.** Sentry - React Router v6: https://docs.sentry.io/platforms/javascript/guides/react/features/react-router/v6/

**Aceite.** Teste atualizado do Sentry passa com a nova integracao mockada; em staging, transacao navegando para /trails/<id> aparece com nome '/trails/:id'.

### 187. Aplicar o SUS trimestral reutilizando o motor de Pulse que ja existe

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/components/PulseSurveyWidget.tsx:16` · feedback qualitativo (usabilidade percebida)

**Como está hoje**

```
src/components/PulseSurveyWidget.tsx:16-32 ja renderiza pesquisa multi-pergunta com `RadioGroup`, `Slider`, `Progress` e envia por `submitResponse({ surveyId, answers })`; admin cria em components/admin/SurveyCreator.tsx; pagina /surveys e widget no dashboard (DashboardLeftColumn.tsx:91). Nada hoje mede usabilidade percebida do app (`grep -rni "SUS\|usabilidade" src` sem resultado de pesquisa).
```

**Proposta.** Cadastrar (via SurveyCreator, sem codigo) uma pesquisa 'Como esta usar o Task Gifts?' com as 10 perguntas do SUS em escala 1-5 (traduzidas), 1 vez por trimestre, publico = amostra de 30% dos colaboradores + todos os gestores. Calculo do score: soma ((impares-1)+(5-pares))*2,5 -> 0-100; meta inicial >= 68 (media de mercado). Fazer rodada antes (baseline) e depois da reforma de navegacao. Borda: respostas anonimas (a Pulse ja tem has_responded sem expor autor? NAO VERIFICADO); minimo de 5 respostas por segmento para exibir. Precisa de um pequeno calculo de score no ENPSDashboard/Surveys (hoje nao ha tipo 'SUS').

**Exemplo prático.**

Baseline julho: SUS 61 (colaborador) / 55 (admin). Apos reforma de navegacao: 72 / 63. Resultado vira argumento para o dono.
```ts
const sus = (a:number[]) => a.reduce((s,v,i)=> s + (i%2===0 ? v-1 : 5-v),0) * 2.5;
```

**Benefícios.** Metrica unica comparavel no tempo que o dono entende; custo quase zero por reusar o motor existente.

**Referência.** NN/g - SUS e usabilidade percebida: https://www.nngroup.com/articles/measuring-perceived-usability/ ; Brooke, SUS: https://www.usability.gov/how-to-and-tools/methods/system-usability-scale.html

**Aceite.** Pesquisa SUS criada e respondida em ambiente de teste; funcao sus() com teste (todos 5 nos impares e 1 nos pares = 100); painel mostra score por perfil com minimo de 5 respostas.

### 188. Teste de integridade rota x menu em vitest (trava link morto e rota sem entrada)

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/test/navigationIntegrity.test.ts (novo):1` · teste automatizado de navegacao

**Como está hoje**

```
Auditoria pontual que rodei: 0 link/navigate/path estatico de componentes aponta para rota inexistente entre as 88 rotas de App.tsx. Mas nao ha teste que garanta isso: docs/pendencias/04-navegacao-rotas-sem-entrada-rota-fantasma.md registra que ja houve `/bitrix24` (404) e 3 rotas sem entrada (/previsoes, /chefao, /pergunta-do-dia), corrigidos manualmente na PR #72. smoke.spec.ts:'404 renderiza NotFound' cobre so uma rota inexistente. `ls src/test | grep -i "rout\|nav\|link"` = vazio.
```

**Proposta.** Teste unitario sem navegador: (1) le as rotas de src/App.tsx por regex `path="([^"]+)"`; (2) le os destinos de AppSidebar, MobileDrawer, MobileBottomNav (mobile/MobileBottomNav.tsx), CommandPalette, GlobalBreadcrumbs, useKeyboardShortcuts (G+tecla) e rotas em notificationUrl.ts; (3) falha se algum destino nao casa com uma rota (convertendo :param em segmento); (4) falha se uma rota nao-admin nao-parametrizada nao aparece em nenhuma navegacao (com allowlist explicita e comentada para rotas deep-link). Roda no `bun run test`, mais barato que Playwright. Borda: destinos montados dinamicamente (template strings) escapam do regex -> aceitar e registrar limite no proprio teste.

**Exemplo prático.**

Dev adiciona `<Route path="/ranking-novo">` e esquece o menu: teste falha 'rota /ranking-novo sem entrada de navegacao (adicione ou inclua na allowlist com motivo)'.
```ts
const routes = [...app.matchAll(/path="([^"]+)"/g)].map(m=>m[1]);
expect(deadTargets(navTargets, routes)).toEqual([]);
```

**Benefícios.** Fecha para sempre a classe de bug 'feature inalcancavel' que o AGENTS.md ja cita como risco deste repo.

**Referência.** NN/g Navegacao e arquitetura da informacao: https://www.nngroup.com/articles/ia-vs-navigation/ ; Vitest: https://vitest.dev/guide/

**Aceite.** Teste verde hoje; ao remover uma rota usada no menu ou adicionar rota sem entrada, falha com mensagem acionavel; roda dentro de `bun run test`.

### 189. Corrigir e testar os Skip Links (alvos #main-content e #search-input inexistentes na maioria das paginas)

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `src/components/accessibility/SkipLinks.tsx:16` · teste automatizado de navegacao / acessibilidade

**Como está hoje**

```
src/components/accessibility/SkipLinks.tsx:16-18 aponta para `#main-content`, `#main-nav`, `#search-input`; `grep -rn 'id="main-content"' src` = so src/pages/Index.tsx:167 (e uma story); `#main-nav` existe em AppSidebar.tsx:141; `id="search-input"` = 0 ocorrencias em componentes. SkipLinks e montado globalmente (App.tsx:~329), logo em /loja, /trails etc. o link 'Ir para conteudo principal' nao leva a lugar nenhum.
```

**Proposta.** Colocar `<main id="main-content" tabIndex={-1}>` em PageShell/PageWrapper (um lugar para ~80 paginas) e `id="search-input"` no botao/gatilho da GlobalSearch; ao navegar, mover foco para o h1/main (hoje PageShell so faz `window.scrollTo(0, 0)`, PageShell.tsx:~64) e anunciar o titulo via `announceToScreenReader` que ja existe (AccessibilityProvider.tsx:138). Teste Playwright: em 5 rotas, Tab -> primeiro foco e o skip link, Enter -> `document.activeElement` esta dentro de #main-content. Opcional: @axe-core/playwright (dependencia nova, avisar na PR) com `checks` de bypass-blocks. Borda: paginas sem PageShell (Index.tsx, Auth) precisam do id manualmente.

**Exemplo prático.**

Usuario de teclado/leitor de tela abre /feed, aperta Tab, Enter em 'Ir para conteudo principal' e cai no feed (hoje: nada acontece).
```ts
await page.keyboard.press('Tab'); await page.keyboard.press('Enter');
await expect(page.locator('#main-content')).toBeFocused();
```

**Benefícios.** Conformidade e usabilidade real para teclado e leitor de tela; teste trava regressao em todo o app.

**Referência.** WCAG 2.2 SC 2.4.1 Bypass Blocks: https://www.w3.org/WAI/WCAG22/Understanding/bypass-blocks.html ; Playwright Accessibility testing: https://playwright.dev/docs/accessibility-testing

**Aceite.** Em /loja, /trails, /feed, /ponto e /profile, Enter no skip link move o foco para #main-content; teste Playwright verde; #search-input existe.

### 190. Linha de base de 2 semanas e metas por KPI antes de qualquer mudanca de navegacao

- **Impacto:** medio · **Esforço:** S · **Checagem:** não checada
- **Onde:** `docs/ux/kpis-navegacao.md (novo):1` · metas e validacao antes/depois

**Como está hoje**

```
Nao existe baseline nem metas registradas (`grep -rniE "baseline|linha de base" docs/pendencias/_linha-de-base.md` refere-se a CI/lint, nao a UX; `.env.example` nao define VITE_APP_VERSION e release do Sentry e undefined, main.tsx:21). Sem anotacao de release nao da para comparar antes/depois.
```

**Proposta.** Documento curto versionado com: definicao exata de cada KPI (formula, fonte, perfil, viewport), baseline (coletar 14 dias antes da primeira mudanca de navegacao), meta (ex.: conclusao de resgate +5 p.p.; Voltar rapido -20%; 404 < 0,5%; erro de mutation < 2%; INP p75 <= 200 ms; SUS >= 68) e regra de decisao: so conta se o efeito se mantem por 2 semanas e nenhum guardrail piora. Congelar a janela: nenhuma outra mudanca de navegacao nas semanas de medicao. Marcar cada deploy com release (proposta 1) e anotar no painel. Borda: sazonalidade (campanhas, fim de mes de pontos) distorce comparacao -> comparar semanas equivalentes e registrar eventos de negocio.

**Exemplo prático.**

Planilha: KPI | baseline (jul 1-14) | meta | semana 1 | semana 2 | veredito. 'Conclusao do resgate 66% -> 71% em 2 semanas, sem piora de erro => aprovado'.

**Benefícios.** Evita declarar vitoria sem prova e impede refazer trabalho por falta de criterio; da ao dono um criterio de aceite de negocio.

**Referência.** NN/g Quantitative usability metrics: https://www.nngroup.com/articles/usability-metrics/ ; Google HEART framework: https://research.google/pubs/measuring-the-user-experience-on-the-web/

**Aceite.** Documento com tabela de KPIs preenchida com baseline real de 14 dias, metas e regra de decisao aprovados pelo dono; releases visiveis no painel.

### 191. Confirmar e ativar o Sentry em producao com release e source maps

- **Impacto:** medio · **Esforço:** M · **Checagem:** checado
- **Onde:** `src/main.tsx:18` · base de medicao (erro por tela)

**Como está hoje**

```
src/main.tsx:14 `const SENTRY_DSN = import.meta.env.VITE_SENTRY_DSN` e :18 `if (SENTRY_DSN) {` ; `grep SENTRY .env.example` = vazio (a variavel nao esta documentada); `release: import.meta.env.VITE_APP_VERSION || undefined` (main.tsx:21) mas `grep VITE_APP_VERSION vite.config.ts vercel.json ci.yml` = vazio, logo release sempre undefined; sem config de sourcemap/upload (vite.config.ts so cita @sentry no manualChunks, :172). Se o DSN existe no Vercel: NAO VERIFICADO (doc de 2026-08 dizia ausente).
```

**Proposta.** Antes de medir qualquer melhoria e preciso saber se a coleta existe. 1) Conferir via MCP Vercel (filter_project_envs, so nomes) se VITE_SENTRY_DSN esta em Production; se nao, o dono cria o projeto Sentry e o DSN (segredo/custo = chamar o dono). 2) Documentar VITE_SENTRY_DSN e VITE_APP_VERSION no .env.example. 3) Definir VITE_APP_VERSION = VERCEL_GIT_COMMIT_SHA (curto) via `define` no vite.config.ts para cada deploy ter release. 4) Gerar sourcemaps `hidden` e subir ao Sentry (so no build do Vercel, nunca publicos). Borda: DSN e publico por natureza (VITE_*), mas auth token de upload de sourcemap NAO pode ir em VITE_*. Previews nao devem poluir producao: ja ha `environment: MODE`; usar VERCEL_ENV.

AJUSTE DA REVISAO: **Impacto: alto → medio.** Não é inflado no diagnóstico (a coleta é literalmente zero), mas é inflado como entrega de UX: zero efeito visível para colaborador, gestor ou admin, e o valor só existe se o dono criar/pagar o projeto Sentry. É habilitador, não correção — a própria proposta admite ("sem isso as demais propostas de erro não têm destino").

**Esforço: S → M.** O que é S de verdade: documentar as 2 vars no `.env.example` e passar a versão ao build. O resto não é S: exige dependência nova `@sentry/vite-plugin` (hoje `package.json:71` só tem `@sentry/react`), `SENTRY_AUTH_TOKEN` como env **não-VITE** no Vercel, criação do projeto Sentry pelo dono (bloqueante) e o fio das boundaries.

Correções técnicas:

1. **O aceite "`bun run build` não publica .map no dist servido" é falso com o que a proposta propõe.** `build: { sourcemap: 'hidden' }` só remove o comentário `//# sourceMappingURL=`; os `.map` continuam sendo escritos em `dist/` e o Vercel os publica (path adivinhável a partir do nome do chunk). Para cumprir o aceite é obrigatório apagar após o upload: `sentryVitePlugin({ sourcemaps: { filesToDeleteAfterUpload: ['./dist/**/*.map'] } })`. Sem isso o código-fonte do app fica público (repo já é público, mas o bundle não precisa expor source map).

2. **Troque o `define` por env var de build.** O snippet `define: { 'import.meta.env.VITE_APP_VERSION': ... }` mexe no objeto que o Vite já trata de forma especial e quebra `vi.stubEnv` para essa chave. Caminho comprovado neste projeto: o Vite injeta no bundle qualquer `process.env` com prefixo `VITE_` — é exatamente assim que `VITE_SUPABASE_URL` do painel do Vercel chega ao front hoje. Então basta o Build Command do Vercel: `VITE_APP_VERSION=${VERCEL_GIT_COMMIT_SHA:0:7} bun run build`. Zero diff em `vite.config.ts` para o release, e `main.tsx:22` fica intacto.

3. **Adicione ao escopo o que falta para "erro por tela" existir** (sem isso o aceite da categoria não fecha, só o evento de teste fecha): `onError` no `react-error-boundary` de `src/components/GlobalErrorBoundary.tsx:71` e `Sentry.captureException(error, { contexts: { react: { componentStack } } })` em `src/components/ErrorBoundary.tsx:29` e `src/components/SectionErrorBoundary.tsx:28`, ao lado do `logger.error` que já existe. Hoje `GlobalErrorBoundary.tsx:21` promete "Nossa equipe foi notificada" e ninguém é notificado.

4. **Separar preview de produção com `VERCEL_ENV`, não com `MODE`.** `main.tsx:21` usa `environment: MODE`, que é "production" em qualquer `vite build` — preview cairia no mesmo environment. Exponha `VITE_VERCEL_ENV=$VERCEL_ENV` no build e use-a em `environment` e em `IS_PROD` (`main.tsx:16`), senão a amostragem de produção também se aplica a preview.

5. **Risco a declarar na PR como NÃO VERIFICADO:** este projeto é Vite 8/rolldown (o comentário em `vite.config.ts:160-161` diz "Vite 8 (rolldown) exige manualChunks como função"). Não rodei build, então compatibilidade de `@sentry/vite-plugin` e de `build.sourcemap` com rolldown não está provada. Teste isso antes de prometer stack legível.

6. Ordem correta de execução, já que o passo 1 original está pronto: a checagem via MCP Vercel **já foi feita e o DSN não existe** — comece pedindo ao dono o projeto Sentry + DSN (custo/segredo = chamar o dono) e só depois mexa no código. Se o dono não quiser Sentry, a alternativa barata e sem dependência nova é mandar os erros das boundaries para uma tabela do Supabase com RLS via `loggingService`, que já é o ponto único de erro no front.

**Exemplo prático.**

Admin abre Sentry apos o deploy 6bde6fc e ve 'Erros por release': a release 6bde6fc tem 0.3% de sessoes com erro em /loja contra 1.1% da anterior; o stack aponta Shop.tsx:50 em vez de chunk minificado.
```ts
// vite.config.ts
define: { 'import.meta.env.VITE_APP_VERSION': JSON.stringify((process.env.VERCEL_GIT_COMMIT_SHA||'dev').slice(0,7)) },
build: { sourcemap: 'hidden' }
```

**Benefícios.** Negocio: deixa de decidir UX no escuro e permite provar antes/depois por release. Usuario: bugs de tela corrigidos mais rapido. Sem isso as demais propostas de erro nao tem destino.

**Referência.** Sentry Releases e source maps: https://docs.sentry.io/platforms/javascript/guides/react/sourcemaps/ ; web.dev Vitals como base de medicao: https://web.dev/articles/vitals

**Aceite.** Sentry recebe um evento de teste com tag release = SHA do deploy e stack legivel (arquivo:linha original); .env.example lista as duas variaveis; `bun run build` nao publica .map no dist servido.

<details><summary>Checagem do estado atual</summary>

Todas as afirmações do estado_atual batem com o código de hoje, e o único "NÃO VERIFICADO" agora está resolvido — para pior, o que reforça a premissa:

1. `src/main.tsx:14` → `const SENTRY_DSN = import.meta.env.VITE_SENTRY_DSN as string | undefined;` e `:18` → `if (SENTRY_DSN) {`. Confere literalmente.
2. `src/main.tsx:22` → `release: import.meta.env.VITE_APP_VERSION || undefined,`. `grep -rn VITE_APP_VERSION` em todo o repo (fora de docs/graphify-out) retorna **só essa linha**: nenhum `.env`, `vite.config.ts`, `vercel.json` ou `.github/workflows/ci.yml` define a variável → release é sempre `undefined`. Confere.
3. `.env.example` (lido integralmente): tem `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_BITRIX_WEBHOOK_URL`, `VITE_APP_NAME`, `VITE_APP_ENV`, `VITE_ENABLE_ANALYTICS`, `VITE_ENABLE_DEBUG`, `VITE_DEPLOYED_EDGE_FUNCTIONS`. Nenhum `SENTRY`, nenhum `APP_VERSION`. Confere.
4. `vite.config.ts:157-178`: o bloco `build:` contém **só** `rollupOptions.output.manualChunks`; `vite.config.ts:172` → `if (id.includes("@sentry")) return "sentry";`. Sem `sourcemap`, sem `define`, sem plugin do Sentry. Confere (linha exata).
5. **DSN em produção — agora VERIFICADO (não é mais incerto):** `mcp__Vercel__filter_project_envs` em `prj_1A90yGrM8KbAdPij1YkocIdQqinO` / `team_QyN41X0q8hrqhW80AwokbFLv`, hoje, retorna 23 vars e `hiddenProductionEnvCount: 0`. As chaves são: `VITE_DEPLOYED_EDGE_FUNCTIONS`, `VITE_SUPABASE_ANON_KEY`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `POSTGRES_*` (7), `SUPABASE_*` (6), `NEXT_PUBLIC_*` (3), `VITE_BITRIX_WEBHOOK_URL`, `VITE_APP_NAME`, `VITE_APP_ENV`, `VITE_ENABLE_ANALYTICS`, `VITE_ENABLE_DEBUG`. **`VITE_SENTRY_DSN` não existe; `VITE_APP_VERSION` não existe.** Logo `if (SENTRY_DSN)` é falso em produção e o Sentry **nunca inicializa**: a coleta hoje é zero, não "fraca". (De bônus: `VITE_SUPABASE_PUBLISHABLE_KEY` **agora existe** — `docs/agentes/vercel-deploy.md:51` está desatualizado nesse ponto.)

Não está resolvido em outro lugar. Único consumidor de Sentry fora do main é `src/lib/requestId.ts:34,48,61` (`addBreadcrumb` / `withScope` / `captureMessage(\`edge:${fnName}:${info.kind}\`)`), que depende do mesmo `init` morto. `src/services/loggingService.ts` não tem nenhuma referência a Sentry nem a `fetch`/`supabase` (grep vazio) — é log local, não telemetria.

**Furo que a proposta NÃO viu e que invalida o aceite de "erro por tela":** as três error boundaries engolem o erro de render e nenhuma reporta ao Sentry. `src/components/ErrorBoundary.tsx:29-34` chama só `logger.error(...)`; `src/components/SectionErrorBoundary.tsx:28-36` idem; e `src/components/GlobalErrorBoundary.tsx:71-76` passa apenas `FallbackComponent` e `onReset={() => { // Opcional: registrar o erro em algum serviço de telemetria }}` — **sem `onError`**. Como React boundary impede a exceção de chegar ao `window.onerror`, mesmo com o DSN configurado o erro de tela não vira evento. Pior: `GlobalErrorBoundary.tsx:21` mostra ao usuário "Nossa equipe foi notificada" — hoje é mentira.

Não quebra nada existente: o diff proposto toca `main.tsx` (init), `vite.config.ts` (build) e `.env.example`. Nenhuma rota de `src/App.tsx`, nenhum atalho (`useKeyboardShortcuts`), nenhum componente Radix. O teste `src/test/sentryPrivacy.test.ts:8` usa `vi.stubEnv("VITE_SENTRY_DSN", ...)` e não stuba `VITE_APP_VERSION`, então continua passando.

A proposta também está certa no ponto do ambiente: `main.tsx:15-16` (`const MODE = import.meta.env.MODE; const IS_PROD = MODE === "production"`) — todo `vite build`, inclusive o de preview do Vercel, roda com MODE="production", então preview poluiria o environment "production" e a amostragem baixa (`tracesSampleRate: 0.1`) se aplicaria a preview também.

</details>

### 192. Reportar ao Sentry o erro capturado pelo GlobalErrorBoundary e mostrar codigo de suporte

- **Impacto:** medio · **Esforço:** M · **Checagem:** checado
- **Onde:** `src/components/GlobalErrorBoundary.tsx:70` · erro por tela

**Como está hoje**

```
src/components/GlobalErrorBoundary.tsx:21 promete `Nossa equipe foi notificada.` mas :73-75 `onReset={() => { // Opcional: registrar o erro em algum servico de telemetria }}` e nao ha onError; `grep -rn captureException src` = so requestId.ts:61 usa captureMessage; react-error-boundary nao reporta sozinho. Providers.tsx:39 tem ainda um segundo `ErrorBoundary` proprio.
```

**Proposta.** Passar `onError={(error, info) => Sentry.captureException(error, { contexts: { react: { componentStack: info.componentStack } }, tags: { route: location.pathname } })}` e exibir na tela um codigo curto (event id) com botao 'Copiar codigo' para o colaborador mandar ao suporte. A frase 'equipe foi notificada' so pode ficar se o envio estiver ativo (DSN presente); senao trocar o texto. Borda: nao reportar o mesmo erro em loop ao clicar 'Tentar novamente'; remover detalhe tecnico de usuario comum (hoje o botao 'Detalhes tecnicos (dev)' aparece para todos, :56-64). Nao incluir props/estado (PII).

AJUSTE DA REVISAO: Três correções técnicas na proposta (ela está certa no diagnóstico, errada na implementação):

1. **O snippet do `exemplo_pratico` não funciona.** `onError` do react-error-boundary é chamado dentro de `componentDidCatch`, que o React executa DEPOIS de comitar o fallback; e `lastId.current` é ref, que não re-renderiza. Resultado: o código de suporte nunca apareceria na tela. Faça a captura DENTRO do `ErrorFallback`, com `useState` para o id e `useRef` como trava de envio único:
```tsx
const sent = useRef(false);
const [eventId, setEventId] = useState<string>();
useEffect(() => {
  if (sent.current) return;
  sent.current = true;
  setEventId(Sentry.captureException(error, { contexts: { react: { componentStack } } }));
}, [error]);
```
O `componentStack` só chega pelo `onError` da linha 71-76, então guarde-o em estado do `GlobalErrorBoundary` e passe ao fallback — ou abra mão dele e capture só o erro (o stack do JS já vai). A trava de ref também é obrigatória porque `src/main.tsx:76` usa `StrictMode`, que invoca effect duas vezes em dev → envio duplicado. Já a borda "não duplicar ao clicar Tentar novamente" é falsa: `resetErrorBoundary` não dispara `onError`; o fallback desmonta e, se o erro repetir, é um evento novo e legítimo.

2. **Tirar `tags: { route: location.pathname }`.** `src/main.tsx:24` já tem `Sentry.browserTracingIntegration()`, que grava a URL/transação. Se mesmo assim quiser a tag, use `window.location.pathname` — meter `useLocation()` no `GlobalErrorBoundary` (que hoje não usa hook nenhum, linhas 69-80) o faz re-renderizar a cada navegação do app inteiro.

3. **Pré-requisito que manda no impacto: `VITE_SENTRY_DSN` no Vercel.** Sem ela o `if (SENTRY_DSN)` de `src/main.tsx:18` é falso e todo o resto é decoração. É decisão/ação do dono (env var em produção, `docs/agentes/vercel-deploy.md:41-48`) e precisa vir junto, senão a frase honesta ("se o envio estiver ativo") vai cair sempre no ramo "desativado" e o código de suporte sai em branco. Enquanto o DSN não existir, entregue a parte que vale sozinha: texto honesto + esconder `Detalhes técnicos` atrás de `import.meta.env.DEV`.

Escopo a somar (por isso M, não S): a mesma frase falsa está em `src/components/ErrorBoundary.tsx:77` e esse boundary (Providers.tsx:39) também não reporta — corrija os dois no mesmo PR, ou o produto continua mentindo em um dos caminhos. Centralize o envio num helper (ex.: `src/lib/reportError.ts`) e chame dos três boundaries (`GlobalErrorBoundary`, `ErrorBoundary`, `SectionErrorBoundary.tsx:28-38`), em vez de repetir `captureException` em cada um.

Não quebra nada verificável: o botão de detalhes é `<button>` puro (linha 48), não Radix; nenhuma rota, atalho (`useKeyboardShortcuts`) ou SkipLink referencia esse componente; `useNavigate` do fallback (linha 8) continua válido porque `App.tsx:319-321` monta o boundary dentro do `BrowserRouter`. O teste de aceite deve mockar `@sentry/react` como `src/test/sentryPrivacy.test.ts:3` já faz.

**Exemplo prático.**

Colaboradora no celular abre /loja, o componente quebra, ve 'Ops! Algo deu errado' + 'Codigo: 3f9a1c'. Manda print ao RH; o admin busca 3f9a1c no Sentry e ve a rota /loja, o componente e a release.
```tsx
<ErrorBoundary FallbackComponent={ErrorFallback}
  onError={(e, info) => { lastId.current = Sentry.captureException(e, {contexts:{react:{componentStack: info.componentStack}}}); }}>
```

**Benefícios.** Hoje o produto afirma algo falso e a equipe nao ve a falha; corrigir da confianca e permite medir 'erro por tela' de verdade.

**Referência.** Sentry React Error Boundary: https://docs.sentry.io/platforms/javascript/guides/react/features/error-boundary/ ; NN/g Error-message guidelines: https://www.nngroup.com/articles/error-message-guidelines/

**Aceite.** Teste vitest: componente filho que lanca erro => Sentry.captureException chamado 1 vez (mock) e o codigo aparece na tela; 'Tentar novamente' nao duplica envio.

<details><summary>Checagem do estado atual</summary>

Confere, item por item, no código de hoje:
- `src/components/GlobalErrorBoundary.tsx:21`: `Encontramos um problema inesperado. Nossa equipe foi notificada.` — promessa falsa.
- `src/components/GlobalErrorBoundary.tsx:71-76`: `<ErrorBoundary FallbackComponent={ErrorFallback} onReset={() => { // Opcional: registrar o erro em algum serviço de telemetria }}>` — só `onReset`, nenhum `onError`.
- `src/components/GlobalErrorBoundary.tsx:48-62`: botão `"Detalhes técnicos (dev)"` sem guarda de ambiente (mostra `error.message` para qualquer colaborador). Contraste: `src/components/ErrorBoundary.tsx:92` faz `process.env.NODE_ENV === "development" && ...`.
- `react-error-boundary` 6.1.6 (`package.json:95`) não reporta sozinho: `node_modules/react-error-boundary/dist/react-error-boundary.d.ts` → `componentDidCatch(error, info)` e `onError?: (error: unknown, info: ErrorInfo) => void` (opcional). O prop `onError` EXISTE, então a API da proposta é válida.
- Nenhum `captureException` em `src/` (só `supabase/functions/_shared/sentry.ts:35`); no front, apenas `src/lib/requestId.ts:61` `Sentry.captureMessage(\`edge:${fnName}:${info.kind}\`)`.
- `src/components/Providers.tsx:39`: `<ErrorBoundary>` próprio (`src/components/ErrorBoundary.tsx`), fora do Router, e `src/App.tsx:321` põe `<GlobalErrorBoundary>` dentro do `BrowserRouter` — logo o GlobalErrorBoundary é o que captura erro de rota/página.

Não está resolvido em outro lugar: `src/services/loggingService.ts:65-81` (`logger.error`) só faz `console.error` + `__GLOBAL_MESSAGE_SYSTEM__` e termina com `// In production, you could send errors to an external service here`. `src/components/ErrorBoundary.tsx:29-36` e `src/components/SectionErrorBoundary.tsx:28-38` chamam esse logger — nada vai para o Sentry. Os handlers globais do Sentry (`src/main.tsx:19-71`) não veem erro engolido por error boundary.

Agravante que a proposta não cobre: a MESMA frase falsa está em `src/components/ErrorBoundary.tsx:77` (`Nossa equipe foi notificada.`). Corrigir só o GlobalErrorBoundary deixa a mentira viva no boundary de Providers.

Furo de impacto: `src/main.tsx:14,18` → `const SENTRY_DSN = import.meta.env.VITE_SENTRY_DSN` / `if (SENTRY_DSN) { Sentry.init({...}) }`. `VITE_SENTRY_DSN` não existe no `.env.example` (grep SENTRY = vazio) e, pela medição registrada em `docs/agentes/vercel-deploy.md:50-73` (2026-11-08), não está entre as vars do projeto Vercel; `docs/estado/06-integracoes.md:112` diz `sem ela o Sentry do frontend nunca liga`. Tentei confirmar agora com `mcp__Vercel__filter_project_envs` e tomei 403 (scope `juca` exige re-autorização do dono) → **NÃO VERIFICADO hoje**. Se o DSN continua ausente, `captureException` é no-op e `lastEventId()` volta `undefined`: o "Código: 3f9a1c" sai vazio para todo mundo e zero evento chega ao Sentry.

Nenhum teste toca error boundary hoje (grep `ErrorBoundary` em `src/test` e `tests/` = vazio), então o aceite é teste novo, sem risco de quebrar suíte.

</details>

### 193. Criar hook useRouteTelemetry (page_view first-party) no AnimatedRoutes

- **Impacto:** medio · **Esforço:** M · **Checagem:** checado
- **Onde:** `src/App.tsx:216` · hook de rota / tempo ate a acao

**Como está hoje**

```
Nao existe: `grep -rniE "posthog|gtag|plausible|mixpanel|amplitude|hotjar|web-vitals" package.json src index.html` so acha @sentry/react e testes; `VITE_ENABLE_ANALYTICS` esta no .env.example:18 mas e usado em 0 arquivos de src (grep). src/App.tsx:216-222 `const AnimatedRoutes = () => { ... const location = useLocation(); <Routes location={location} key={location.pathname}>` nao dispara nada. A unica telemetria propria e query_telemetry (AdminTelemetria.tsx:146), que mede latencia de query, nao navegacao.
```

**Proposta.** Hook `useRouteTelemetry()` chamado dentro de AnimatedRoutes: a cada mudanca de location registra {event:'page_view', route_pattern (ex.: /trails/:id, via matchRoutes sobre a lista de rotas, nunca o id real), prev_pattern, nav_type (useNavigationType: PUSH/POP/REPLACE), viewport 'm'|'d', role, release, ts}. Grava em lote (fila em memoria, flush a cada 10s e em visibilitychange/pagehide via navigator.sendBeacon ou supabase insert) numa tabela nova `ux_events` com RLS de insert-only. Respeitar VITE_ENABLE_ANALYTICS como kill-switch e Do-Not-Track. Borda: StrictMode duplica efeitos (main.tsx usa StrictMode) -> dedupe por location.key; rota com query sensivel (?redirect=, ?code=) nunca vai no evento. Exige migration (chamar o dono antes de aplicar, fluxo banco.md).

AJUSTE DA REVISAO: Proposta válida em essência, com 5 correções técnicas obrigatórias:

1. `navigator.sendBeacon` não serve para Supabase. O PostgREST exige headers `apikey` + `Authorization`, e sendBeacon só permite definir o Content-Type do Blob — o insert voltaria 401. Use `fetch(`${url}/rest/v1/ux_events`, { method:'POST', keepalive:true, headers:{apikey, Authorization:`Bearer ${token}`} })` no `pagehide`/`visibilitychange`, e `supabase.from('ux_events').insert(...)` no flush normal de 10s.

2. Dedupe por `location.key` quebra o próprio critério de aceite. Em react-router v6 a key pertence à entrada do histórico: voltar (POP) restaura a MESMA key da entrada anterior (o repo já usa essa semântica em src/hooks/useNavigationHelpers.ts:16 `if (location.key !== "default")`). Com dedupe por key, o POP de `/loja` para `/` seria descartado e o aceite "PUSH,PUSH,POP" nunca passa. Deduplique por par (`location.key` + `navigationType`) guardado em `useRef`, ou por contador de navegação.

3. `matchRoutes` não tem lista de rotas para casar. As 88 rotas são JSX filhos de `<Routes>` (src/App.tsx:222 em diante); não existe registro de rotas no repo (`src/config/` não existe; nenhum `ROUTES =`/`routeRegistry`). Montar uma lista paralela de 88 patterns cria divergência silenciosa. Em vez disso, normalize por forma do segmento (UUID/hex/numérico → `:id`) — `toPattern('/trails/abc123') === '/trails/:id'` sem lista — e cubra com o teste vitest já previsto. Se quiser matchRoutes de verdade, é preciso extrair as rotas para array e trocar `<Routes>` por `useRoutes`, o que vira refatoração grande (não cabe no diff mínimo).

4. RLS: a política precisa cobrir `anon`, não só `authenticated`. As rotas públicas `/auth`, `/forgot-password`, `/reset-password`, `/verificar` e `/verificar/:code` (src/App.tsx:224-230) são navegadas sem sessão; se a policy copiar `query_telemetry` (`TO authenticated`, supabase/migrations/20260323120633_...sql:31) todo page_view de login é rejeitado e vira ruído de erro. Decida: policy `TO anon, authenticated` com `user_id` nulo, ou o hook não enfileira sem sessão (e aí o funil de login fica fora da medição — diga isso ao dono).

5. Kill-switch: `VITE_ENABLE_ANALYTICS` já existe em production+preview no Vercel com valor que não está no código (docs/agentes/vercel-deploy.md:68, medido 2026-11-08) e o `.env.example:18` traz `=true`. Ligar coleta lendo essa var pode começar a gravar no primeiro deploy sem decisão explícita do dono. Trate como opt-in: só coleta se `=== 'true'` E registre a decisão de coleta (LGPD) com o dono antes do merge, junto da migration.

Observação de contexto que a proposta não menciona e muda a leitura do estado: `query_telemetry` não tem NENHUM escritor no repo (grep em src/, supabase/functions/, scripts/ só acha as leituras em src/pages/AdminTelemetria.tsx:146 e :171) — é tabela morta, o painel de telemetria mostra vazio. Mesmo risco aqui: se `ux_events` nascer sem leitor na UI de admin, repete o padrão. Inclua no escopo a tela/consulta que o admin realmente abre, senão o item não é "pronto" pela regra do AGENTS.md.

**Exemplo prático.**

Admin consulta: SELECT route_pattern, count(*) FROM ux_events WHERE event='page_view' GROUP BY 1 ORDER BY 2 DESC => descobre que /previsoes tem 12 views/semana, enquanto /loja tem 900; usa isso para ordenar a navegacao.
```ts
export function useRouteTelemetry(){
  const loc = useLocation(); const type = useNavigationType();
  useEffect(()=>{ track('page_view',{route:toPattern(loc.pathname),nav:type}); },[loc.key]);
}
```

**Benefícios.** Base de todos os KPIs (rotas mortas, uso do menu, funil). Negocio ve o que realmente se usa entre 87 paginas; usuario ganha menu ordenado por uso real.

**Referência.** web.dev - Measure performance in the field (RUM): https://web.dev/articles/vitals#tools-to-measure-and-report-core-web-vitals ; LGPD art. 6 (necessidade): https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm

**Aceite.** Navegar /->/loja->voltar gera 3 linhas em ux_events com route_pattern e nav_type PUSH,PUSH,POP; /trails/abc123 grava '/trails/:id'; teste vitest do toPattern; desligar VITE_ENABLE_ANALYTICS=false => 0 insert.

<details><summary>Checagem do estado atual</summary>

Estado atual confere, literal. src/App.tsx:216-222: `const AnimatedRoutes = () => {` / `const { user } = useAuth();` / `const location = useLocation();` / ... / `<Routes location={location} key={location.pathname}>` — nenhum efeito, nenhuma chamada de telemetria no componente. `.env.example:18` = `VITE_ENABLE_ANALYTICS=true`, sob o comentário `# FEATURES FLAGS`, e sem leitor em src/ (grep só acha .env.example, docs/ e o cache do graphify). Nenhuma lib de analytics: grep de posthog|gtag|plausible|mixpanel|amplitude|hotjar|web-vitals em package.json, index.html e src/ volta vazio. src/pages/AdminTelemetria.tsx:146 `.from("query_telemetry" as any)` e a tabela em supabase/migrations/20260323120633_269712f4-aec2-4211-877d-cfbab217dd68.sql:1-14 tem colunas `operation, table_name, rpc_name, duration_ms, severity` — latência de query, não navegação, como a proposta diz.

Não está resolvido em outro lugar, mas há sobreposição parcial que a proposta ignora: src/main.tsx:24 `Sentry.browserTracingIntegration(),` com `tracesSampleRate: IS_PROD ? 0.1 : 1.0` (main.tsx:31) já gera transações de navegação — porém sem `reactRouterV6BrowserTracingIntegration`, logo com URL crua (`/trails/abc123`, id real) e não o pattern, a 10% de amostragem, e só se `VITE_SENTRY_DSN` existir (main.tsx:15); essa var não aparece entre as configuradas no Vercel em docs/agentes/vercel-deploy.md:50-68. src/hooks/usePerformanceTrack.ts:17 `if (import.meta.env.DEV)` — só console em dev, nada persistido; src/components/PageWrapper.tsx:21 só o chama. src/services/auditService.ts:4-25 tem `AuditAction` fechado em ações de negócio (`user_login`, `kudos_given`...), sem `page_view` — reusar `audit_logs` exigiria mexer no enum/constraint, então tabela nova se justifica.

Impacto: rebaixado de alto para medio. O benefício "usuário ganha menu ordenado por uso real" não está nesta proposta (nenhuma mudança de UI/navegação no diff descrito); por si só o item não entrega nada ao colaborador, só habilita decisão do dono sobre 88 rotas (grep -c 'path="' src/App.tsx = 88). E há precedente ruim no próprio repo: query_telemetry não tem escritor nenhum, então dado coletado sem tela que o dono abra já aconteceu aqui.

Não quebra nada existente: o hook é efeito sem render dentro de AnimatedRoutes, não toca `<Routes>`, PageTransition, atalhos (src/hooks/useKeyboardShortcuts.ts), swipe (useSwipeNavigation em src/App.tsx:212) nem acessibilidade do Radix. Esforço M se o toPattern for por forma de segmento; vira L se exigir registro de rotas/useRoutes. Depende de DDL em produção -> PR aberta e dono chamado (AGENTS.md, fluxo de banco.md).

</details>

### 194. MutationCache global para medir erro de mutation por tela (wrapper unico)

- **Impacto:** medio · **Esforço:** M · **Checagem:** checado
- **Onde:** `src/components/Providers.tsx:18` · erro por tela / wrapper de mutation

**Como está hoje**

```
src/components/Providers.tsx:18-26 `const queryClient = new QueryClient({ defaultOptions: { queries: {...} } })` sem `mutationCache`/`queryCache` nem onError global. `grep -rn useMutation src/hooks` = 347 ocorrencias em 73 arquivos, com 129 `onError` locais, cada um so faz `toast.error(...)` (ex.: src/hooks/useENPS.ts:61-63 `onError: (error: Error) => { toast.error(`Erro ao criar pesquisa: ${error.message}`); }`).
```

**Proposta.** Adicionar `new MutationCache({ onError: (err, vars, ctx, mutation) => track('mutation_error', { key: mutation.options.mutationKey?.join('.'), route: toPattern(location.pathname), code: err.code||err.name, status }) })` e idem QueryCache para queries criticas. Nao substitui os toasts locais (zero churn); apenas observa. Sem mensagem de erro bruta (pode ter dado). Exigir `mutationKey` nas mutations novas (lint/regra de revisao) para nao cair em 'anon'. KPI: erro de mutation / mutation iniciada, por rota e por chave; alerta se >3% em 1h. Borda: erro 401 por sessao expirada deve ir para categoria propria 'auth_expired' (gera deslogar), nao para 'bug'.

AJUSTE DA REVISAO: Aceitar a ideia, com 5 correções técnicas:

1. Corrigir a contagem: 316 call sites de `useMutation(` em todo o `src` (não 347 mutations), espalhados por `src/hooks` MAIS 20+ arquivos em `src/components/{admin,security,manager,rbac,campaigns}` e `src/pages`. O benefício é "cobre 316 call sites", e o diff mínimo continua valendo.

2. O entregável day-1 é "erro por ROTA", não "por chave". Como `mutationKey` tem 0 ocorrências no repo, 100% dos eventos cairiam em `'anon'` e o KPI "por chave" teria um único bucket. Ou se aceita só rota + `mutationFn.name`, ou o esforço inclui adicionar chave nos call sites (aí não é S). Recomendado: fase 1 só rota (S); chave como fase 2 opcional nas ~10 mutations de negócio (resgate, kudos, check-in, missão), não nas 316.

3. Não inventar sink: usar o Sentry que já está em `src/main.tsx:19` (`Sentry.captureMessage` + `setTag`), exatamente como `tagFailure()` faz em `src/lib/requestId.ts`. Consequência honesta: sem `VITE_SENTRY_DSN` o hook não mede nada, e o "painel com 6,4% de erro em /loja" não sai de graça — agregação/alerta `>3% em 1h` é trabalho de Sentry/painel, fora do diff de `Providers.tsx`. Por isso o esforço total é M, não S.

4. Reaproveitar a classificação de erro existente em vez de criar outra: `describeEdgeError`/`EdgeErrorInfo` em `src/lib/edgeErrors.ts` já distingue 401 (`:142`), rate limit, network e server_error. A borda "auth_expired" sai disso, não de um `if` novo. Atenção: erro de tabela via supabase-js é `PostgrestError` (`code`/`details`/`hint`), não `Error` — ler `code` com fallback e nunca mandar `message` bruta nem `user_id` (o `Sentry.init` já desliga `userInfo: false` de propósito, e o repo é público).

5. Cortar o `QueryCache.onError` desta tarefa. Query dispara em refetch de background e nos curtos-circuitos de allowlist/404 de edge (`isFunctionDeployed` em `src/lib/requestId.ts`), e com `retry` multiplica eventos — viraria ruído sem valor de UX. Só `MutationCache`.

Trocar o exemplo prático: a melhoria citada (desabilitar botão por saldo) já existe em `src/components/shop/RewardCard.tsx:163-184`. Um exemplo defensável seria mutation de check-in/ponto (`src/pages/Attendance.tsx`) ou aprovação de resgate no admin, onde não há guarda prévia no clique.

Aceite também precisa ajuste: o teste vitest deve montar o `QueryClient` com o `mutationCache` e asseverar (i) 1 evento por rejeição, (ii) que o `onError` local ainda roda (toast), (iii) rota lida de `window.location.pathname` — não de `useLocation`, que não existe no escopo de módulo do `Providers.tsx:18`.

**Exemplo prático.**

Painel mostra 'resgatar_recompensa: 6,4% de erro em /loja (23 de 360)', correlacionado a saldo insuficiente => melhoria: desabilitar botao e explicar antes do clique.
```ts
const qc = new QueryClient({ mutationCache: new MutationCache({ onError: (e,_v,_c,m) => track('mutation_error',{key:m.options.mutationKey?.join('.')??'anon',code:(e as any).code}) }), defaultOptions: {...} });
```

**Benefícios.** 1 ponto de instrumentacao cobre 347 mutations sem tocar nos 73 arquivos; da 'erro por tela' real ao produto.

**Referência.** TanStack Query - MutationCache callbacks: https://tanstack.com/query/v5/docs/framework/react/reference/MutationCache ; Nielsen heuristica 9: https://www.nngroup.com/articles/ten-usability-heuristics/

**Aceite.** Teste vitest: mutation que rejeita dispara track('mutation_error') 1 vez com key; toasts locais continuam funcionando; mutation sem key vira 'anon' e aparece na lista de pendencias.

<details><summary>Checagem do estado atual</summary>

O núcleo do estado atual confere, lido agora:

1) `src/components/Providers.tsx:18-26` é literalmente `const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 1000 * 60 * 5, gcTime: 1000 * 60 * 30, refetchOnWindowFocus: false, }, }, });` — sem `mutationCache`, sem `queryCache`, sem `onError` global. `grep -rn "MutationCache\|QueryCache" src` = 0 ocorrências.
2) `grep -rn "onError" src/hooks | wc -l` = 129, confere. `src/hooks/useENPS.ts:61-63` confere literal: `onError: (error: Error) => { toast.error(`Erro ao criar pesquisa: ${error.message}`); },`. Mesmo padrão em `src/hooks/useShop.ts:64-66` (`toast.error(error.message || "Erro ao resgatar recompensa")`).
3) `grep -rn mutationKey src` = 0 ocorrências. Nenhuma mutation do repo tem chave hoje.
4) Não está resolvido em outro lugar para mutation, mas EXISTE observabilidade parcial que a proposta ignora:
   - Sentry inicializado em `src/main.tsx:19` (`Sentry.init({ dsn: SENTRY_DSN, ... })`, só quando `VITE_SENTRY_DSN` existe), com `dataCollection: { userInfo: false, cookies: false }` e `ignoreErrors` incluindo "Failed to fetch"/"AbortError".
   - Chamadas de edge function já instrumentadas: `src/lib/requestId.ts` tem `breadcrumb()` (`Sentry.addBreadcrumb({ category: "edge-function", ... })`) e `tagFailure()` (`scope.setTag("edge.function", ...)`, `setTag("edge.error_kind", ...)`, `Sentry.captureMessage(`edge:${fnName}:${info.kind}`)`); 401 já é classificado em `src/lib/edgeErrors.ts:142` (`if (status === 401) {`).
   - Tabela `query_telemetry` existe e é LIDA por `src/pages/AdminTelemetria.tsx:146` (`.from("query_telemetry" as any)`), com campos `operation`, `table_name`, `rpc_name`, `duration_ms`, `severity`, `error_message`. Os únicos escritores são migrations (`supabase/migrations/20260323120633_*.sql` etc.) — lado banco, sem rota e sem chave de mutation. Logo, "erro por tela" de fato não existe.

Números da proposta estão errados e um exemplo já está implementado:
- "347 mutations" é contagem de LINHAS com a palavra `useMutation` (inclui imports/tipos). Call sites reais: `grep -rn "useMutation(" src | wc -l` = 316.
- "sem tocar nos 73 arquivos" subestima o escopo: mutations não vivem só em `src/hooks` — `grep -rln "useMutation(" src | grep -v ^src/hooks/` lista 20+ arquivos, ex. `src/pages/SecurityDashboard.tsx`, `src/components/admin/GoalsManager.tsx`, `src/components/security/SessionsPanel.tsx`.
- `track()` não existe no repo: `grep -rnE "export (const|function) (track|logEvent|trackEvent|captureEvent|analytics)" src` = 0. O "1 ponto de instrumentação" pressupõe um sink que precisa ser criado.
- O exemplo prático já está pronto: `src/components/shop/RewardCard.tsx:26` `const canAfford = userCoins >= reward.price_coins;` e `:172` `disabled={!canAfford || !inStock || isPurchasing}` com rótulo "Locked" em `:184`. Ou seja, "desabilitar botão e explicar antes do clique" na /loja (`src/App.tsx:244`) já existe — o painel não geraria essa melhoria.

Não quebra nada: `@tanstack/react-query` é `^5.108.4` (package.json) e callback global de `MutationCache` não substitui o `onError` local — os 129 toasts continuam. Nenhuma rota (`src/App.tsx`), atalho ou primitivo Radix é tocado. Risco real: `queryClient` é criado em escopo de módulo (`Providers.tsx:18`, fora do componente), então não há hooks ali — a rota tem de vir de `window.location.pathname`, nunca de `useLocation`.

</details>

### 195. Medir abandono de formulario com hook useFormTelemetry nos 18 arquivos com <form>

- **Impacto:** medio · **Esforço:** M · **Checagem:** não checada
- **Onde:** `src/hooks/useUnsavedChanges.ts:1` · abandono de formulario

**Como está hoje**

```
`grep -rln "<form" src --include=*.tsx | wc -l` = 18 arquivos; nenhum emite evento. `useUnsavedChanges` so e usado em src/pages/Mentoria.tsx:796 `useUnsavedChanges(hasUnsavedChanges);`. Formularios criticos: login/2FA Auth.tsx, PulseSurveyWidget (resposta por etapas, PulseSurveyWidget.tsx:32 `submitResponse(...)`), ENPSSurveyWidget (ENPSSurveyWidget.tsx:35 handleSubmit), admin/SurveyCreator, QuestBuilder.
```

**Proposta.** Hook `useFormTelemetry(formId, {dirty})` que emite form_start (primeiro input), form_submit_ok, form_submit_error(campo com erro, nao o valor) e form_abandon (desmontou/pagehide com dirty=true e sem submit). Metricas: abandono = form_abandon/form_start; campo onde mais desiste (ultimo campo tocado, por nome); erro de validacao por campo. NUNCA registrar valor digitado. Ligar nos 5 formularios criticos primeiro (lista: Auth.tsx, PulseSurveyWidget.tsx, ENPSSurveyWidget.tsx, SurveyCreator.tsx, QuestBuilder.tsx) e expandir depois. Borda: formulario em varias etapas (Pulse) mede abandono por etapa (currentQuestionIndex).

**Exemplo prático.**

Pulse de 8 perguntas: 41% abandonam na pergunta 5 (texto livre obrigatorio) => torna opcional; abandono cai para 18% na proxima pesquisa.
```ts
const ft = useFormTelemetry('pulse_survey',{dirty: Object.keys(answers).length>0, step: currentQuestionIndex});
```

**Benefícios.** Mostra onde o colaborador desiste de responder (impacta qualidade dos dados de clima da empresa) e onde o admin desiste de configurar.

**Referência.** NN/g Form design: https://www.nngroup.com/articles/web-form-design/ ; web.dev Sign-in form best practices: https://web.dev/articles/sign-in-form-best-practices

**Aceite.** Teste: digitar sem enviar e desmontar => 1 form_abandon com ultimo_campo; submit ok => form_submit_ok e nenhum abandon; payload nao contem valores (assert em teste).

### 196. Micro-feedback 'esta tela ajudou?' por rota (CES), separado do eNPS

- **Impacto:** medio · **Esforço:** M · **Checagem:** não checada
- **Onde:** `src/components/navigation/PageShell.tsx:48` · feedback qualitativo no produto

**Como está hoje**

```
eNPS existe, mas e sobre a empresa: src/components/ENPSSurveyWidget.tsx:26 `export function ENPSSurveyWidget()` renderizado em dashboard/DashboardRightColumn.tsx:89, grava em `enps_responses` (services/enpsService.ts:87,165); PulseSurveyWidget idem (Surveys.tsx:23, DashboardLeftColumn.tsx:91). Nenhum captura usabilidade da tela: `grep -rniE "nps|csat|ces|ajudou" src` so acha clima/eNPS. ENPSSurveyWidget nao tem opcao 'agora nao' (grep de Dismiss/Agora nao = vazio).
```

**Proposta.** Botao discreto 'Esta tela ajudou?' (polegar ou 1-5) no rodape do PageShell (usado em paginas nivel 2+); ao votar negativo abre campo opcional de ate 280 caracteres e captura automaticamente route_pattern, viewport e release. Frequencia: no maximo 1 prompt ativo por usuario a cada 14 dias e nunca em fluxo transacional (resgate/login); sempre dispensavel e memorizado (sem repetir na mesma rota por 30 dias). Grava em `ux_feedback` (RLS: insert proprio, select admin). Borda: texto livre pode conter dado pessoal -> mostrar 'nao inclua dados pessoais'; nunca exibir autor ao gestor. KPI: CES por rota (% positivo) e volume de comentarios por tela.

**Exemplo prático.**

Em /campanhas/:id 'Nao ajudou' = 34% com comentarios 'nao acho como ver o ranking' => liga ao fluxo de melhoria de navegacao interna da campanha.
```tsx
<ScreenFeedback route={toPattern(pathname)} cooldownDays={14} hideOn={['/loja','/auth']} />
```

**Benefícios.** Da voz ao usuario no ponto exato do atrito, barato e continuo; complementa os numeros de comportamento.

**Referência.** NN/g Measuring perceived usability (SUS/CES): https://www.nngroup.com/articles/measuring-perceived-usability/ ; Material Design 3 - Feedback/snackbars nao intrusivos: https://m3.material.io/components/snackbar/guidelines

**Aceite.** Votar grava 1 linha em ux_feedback com route/viewport; nao reaparece por 14 dias; nao aparece em /loja nem /auth; texto longo e truncado em 280.

### 197. Painel interno 'Saude da navegacao' reutilizando o padrao do AdminTelemetria

- **Impacto:** medio · **Esforço:** M · **Checagem:** não checada
- **Onde:** `src/pages/AdminTelemetria.tsx:1` · painel de KPIs

**Como está hoje**

```
Ja existe padrao pronto: src/pages/AdminTelemetria.tsx (rota App.tsx:290 `/admin/telemetria` com ProtectedRoute admin) com filtros 1h/6h/24h/7d/custom (:36-37), `TelemetryStatsCards`, `TelemetryCharts`, `TopOffendersCard`, exportar PDF/CSV, lendo `query_telemetry` (:146). Nao ha painel de comportamento de navegacao (`grep -rn ux_events src` = vazio).
```

**Proposta.** Nova aba/pagina /admin/saude-navegacao (mesmo shell, mesmos filtros) lendo a view agregada de ux_events (proposta 15): cards com KPIs-alvo e delta vs periodo anterior e vs release anterior: conclusao por fluxo, mediana de tempo ate a acao, taxa de Voltar, 404 por 1000 views, erro de mutation por rota, abandono de formulario, p75 INP/LCP por viewport, SUS do ultimo ciclo. Tabela 'Top 10 rotas problematicas' (score = erro + 404 + Voltar<5s). Filtro por perfil (colaborador/gestor/admin) e viewport. Estados loading/erro/vazio obrigatorios (AGENTS.md). Registrar rota em App.tsx, entrada no AdminTabsList/sidebar e allowlist. Borda: dados insuficientes (n<5) exibem 'dados insuficientes', nao 0%.

**Exemplo prático.**

Dono abre o painel na segunda e ve 'Resgate: conclusao 71% (+6 p.p. vs release anterior), Voltar rapido em /trails/:id 31% (-9 p.p.)', sem pedir relatorio a ninguem.
```tsx
<ProtectedRoute requiredRole="admin"><PageTransition><AdminNavHealth /></PageTransition></ProtectedRoute>
```

**Benefícios.** Torna a melhoria de UX visivel e cobravel por release; dono acompanha sem depender de dev.

**Referência.** NN/g UX metrics e dashboards: https://www.nngroup.com/articles/usability-metrics/ ; Material Design 3 Data visualization: https://m3.material.io/styles/color/data-visualization/overview

**Aceite.** Rota registrada com role admin, entrada no menu admin; mostra os 7 KPIs com dados de teste; estados vazio/loading/erro; consulta nao usa user_id (so view agregada).

### 198. Alertas automaticos de regressao de UX por release (erro, 404, chunk) para o dono

- **Impacto:** medio · **Esforço:** M · **Checagem:** não checada
- **Onde:** `src/pages/AdminTelemetria.tsx:1` · validacao continua pos-deploy

**Como está hoje**

```
Nao existe alerta de UX. O repo ja tem edge function de alertas (`admin-alerts` consta em VITE_DEPLOYED_EDGE_FUNCTIONS, .env.example:28), pg_cron ja usado (migration 20261228120000_cron_jobs_e_leaderboard_cache.sql) e Sentry (alertas nativos) depende do DSN (proposta 1). Deploy da main publica direto no Vercel (AGENTS.md) sem verificacao de UX pos-deploy.
```

**Proposta.** Regras de alerta minimas, em duas camadas: (1) Sentry Alert Rules (sem codigo): taxa de sessao com erro >2% em 30 min apos nova release; novo issue com mais de 5 usuarios em 1h; (2) SQL agendado diario sobre ux_events: 404/1000 views > 1%, chunk_load_failed > 0,5% nas 2 h apos deploy, mutation_error > 3% por rota, abandono de formulario +10 p.p. vs media de 7 dias; resultado dispara admin-alerts (notificacao ao admin). Cada alerta traz link da rota, release e consulta. Borda: evitar fadiga (agrupar 1 alerta/dia por regra, silenciar ate nova release).

**Exemplo prático.**

Terca 14h: deploy; 14h40 chega 'Release a1b2c3d: erro de mutation em /ponto 9% (baseline 1%)'. Dono pede rollback via Vercel antes do expediente da tarde.

**Benefícios.** Pega regressao em minutos em vez de reclamacao no fim da semana; protege colaborador em horario de ponto.

**Referência.** Sentry Alerts: https://docs.sentry.io/product/alerts/ ; Google SRE - Monitoring distributed systems (sintomas ao usuario): https://sre.google/sre-book/monitoring-distributed-systems/

**Aceite.** Alerta de teste disparado em ambiente de homologacao com evento sintetico; documento lista regras, limiares e destinatario; nenhum alerta repetido mais de 1x por dia por regra.

### 199. Definir os 6 fluxos-chave e medir tempo ate a acao e taxa de conclusao com eventos de funil

- **Impacto:** medio · **Esforço:** L · **Checagem:** checado
- **Onde:** `src/services/auditService.ts:3` · tempo ate a acao / conclusao por fluxo

**Como está hoje**

```
Nao existe medicao de funil. src/services/auditService.ts:3-24 declara AuditAction com 'user_login','coins_spent','quest_completed','kudos_given' (existem como tipo; quais sao de fato gravadas: NAO VERIFICADO). Fluxos reais: login/2FA (Auth.tsx), resgate (Shop.tsx:50 `const confirmPurchase`, Dialog :195), ponto (Attendance), kudos (PeerRecognition), modulo de trilha (ModuleViewer), criar missao (QuestBuilder).
```

**Proposta.** Fixar o dicionario de eventos de funil (nome em snake_case, sem PII): flow_start / flow_step / flow_done / flow_error com `flow` em {login, resgate, ponto, kudos, trilha_modulo, missao_criar}. Metricas: conclusao = flow_done/flow_start; tempo ate a acao = mediana de (flow_done.ts - flow_start.ts) por perfil e viewport; erro = flow_error/flow_start. Metas iniciais sugeridas: resgate <= 3 toques/60s, ponto <= 15s, kudos <= 30s (validar no baseline). Pontos de instrumentacao: abrir dialog de resgate (start), confirmPurchase sucesso (done) e onError (error). Borda: fluxo sem fim (usuario sai) = abandono, medido por timeout 30 min no relatorio, nao no cliente. Para conclusao de negocio usar o dado de dominio (resgates concluidos, kudos criados) como fonte de verdade e o evento so para tempo/abandono.

AJUSTE DA REVISAO: 1) Não pendure os eventos em `audit_logs`: crie tabela própria `ux_flow_events` (flow text, step text, phase text, session_id uuid, ts timestamptz, viewport int, role text) com RLS de INSERT própria. Evita `ALTER TYPE public.audit_action ADD VALUE` (DDL de produção com o dono, `20251212235443:2-26`), evita poluir o enum de auditoria e evita o efeito colateral no painel `src/pages/RealTimeAnalytics.tsx` (`:69` conta `logsInHour.length` enquanto as séries vêm de `actionCategories` `:21-29`, e `:50` refaz um fetch de 1000 linhas a cada INSERT). Se insistir em `audit_logs`, é obrigatório filtrar `flow_*` fora desse painel no mesmo PR.

2) Tire o fluxo `login` do escopo de `flow_start` client-side ou aceite medir só o done: a policy de INSERT exige `user_id = auth.uid()` (`20261228140000:763`) e `user_id` é NOT NULL (`20251212235443:29`) — pré-sessão não grava. Se o dono quiser o funil de login, precisa de policy de INSERT para `anon` com `user_id` nulável na tabela nova (decisão dele, é superfície pré-autenticação em repo público).

3) Corrija o estado atual do texto: `coins_spent` (shopService.ts:185), `quest_completed` (questsService.ts:244, trailsService.ts:296), `kudos_given/received` (kudosService.ts:206-207), `quest_created` (questsService.ts:80), `xp_gained/level_up/streak_updated` (profilesService.ts:192/196/245) e o ponto (attendanceService.ts:275, como `profile_update`) JÁ são gravados com `created_at`. Isso significa que conversão e volume por fluxo saem hoje de `audit_logs` + tabelas de domínio sem uma linha de código novo — o que o evento acrescenta é só tempo-até-ação e abandono. Daí o impacto cai de alto para médio: comece pela consulta SQL de conversão sobre o que já existe (custo ~zero) e instrumente tempo só nos 2 fluxos que pagam o programa (resgate e ponto) antes de fazer os 6.

4) Pontos de instrumentação no resgate, corrigidos: start em `handlePurchase` (`src/pages/Shop.tsx:48`), done no `onSuccess` já existente (`:56`), e o `flow_error` precisa de um `onError` que HOJE NÃO EXISTE em `confirmPurchase` (`:50-58` tem só `onSuccess` e `onSettled`). Não use `onOpenChange` (`:195`) como erro/abandono: ele dispara também no fechamento pós-sucesso e no ESC/clique fora do Radix.

5) O `track()` não pode herdar `auditService.log`, que engole o erro em produção (`src/services/auditService.ts:70-78`, `// Silently fail in production`). Um evento perdido vira denominador errado: o `useFlow` precisa contabilizar falha de envio (contador local + 1 warn por sessão) ou a mediana e a taxa saem mentindo.

6) Aceite: além do que está escrito, exija no PR a consulta SQL rodada em produção (só leitura) devolvendo conclusão e mediana para os 2 fluxos iniciais, e a prova de que o painel `RealTimeAnalytics` não mudou de número.

**Exemplo prático.**

Shop.tsx: ao `setSelectedReward(r)` => track('flow_start',{flow:'resgate'}); em confirmPurchase.onSuccess => track('flow_done',{flow:'resgate'}); no painel: 'Resgate: 71% concluem, mediana 48s no celular, 92s no desktop'.
```ts
const f = useFlow('resgate'); // f.start(), f.step('confirmar'), f.done(), f.fail(code)
```

**Benefícios.** Transforma 'a navegacao melhorou?' em numero comparavel por release. Negocio enxerga onde se perde engajamento (resgate e o ciclo que paga o programa).

**Referência.** NN/g Usability metrics (sucesso, tempo, erros): https://www.nngroup.com/articles/usability-metrics/ ; NN/g Success rate: https://www.nngroup.com/articles/success-rate-the-simplest-usability-metric/

**Aceite.** Documento de eventos versionado em docs/; useFlow com teste; os 6 fluxos emitem start/done/error; consulta SQL do funil devolve conclusao e mediana por fluxo para um periodo.

<details><summary>Checagem do estado atual</summary>

O núcleo confere: não há nenhuma medição de funil no repo — `grep -rln "funnel|funil" src docs/agentes` = 0 resultados; não existe serviço/hook de tracking (só `src/hooks/usePerformanceTrack.ts:17` que faz `if (import.meta.env.DEV) console.groupCollapsed(...)`, isto é, log de render só em dev, e `src/services/loggingService.ts:107 export const logger = new LoggingService()` que guarda 100 entradas em memória e nunca envia nada). As referências literais da proposta estão certas: `src/services/auditService.ts:4-26` declara `export type AuditAction = | 'user_signup' | 'user_login' ... | 'coins_spent' ... | 'quest_completed' | 'kudos_given' ...`; `src/pages/Shop.tsx:50 const confirmPurchase = () => {` e `src/pages/Shop.tsx:195 <Dialog open={!!selectedReward} onOpenChange={...}>`.

DUAS CORREÇÕES de fato ao "estado_atual" (que ele mesmo marca NÃO VERIFICADO): (1) três dos quatro eventos citados SÃO gravados hoje — `src/services/shopService.ts:185-194 await auditService.log({ ..., action: "coins_spent", entity_type: "shop_purchase", entity_id: purchase.id ...})`, `src/services/questsService.ts:244 await auditService.logQuestCompleted(...)`, `src/services/kudosService.ts:206-207 await auditService.logKudosGiven/logKudosReceived(...)`, mais `attendanceService.ts:275` (action `profile_update`, entity_type `attendance`) e `trailsService.ts:176` (`quest_assigned`) e `:296` (`quest_completed`). (2) `user_login`/`user_signup` NUNCA são gravados: o grep por `user_login` em `src/` só acha o tipo, os rótulos de UI (`src/components/audit/AuditTable.tsx:13`) e o agrupador `src/pages/RealTimeAnalytics.tsx:22 auth: ["user_signup", "user_login"]` — zero chamada de `auditService.log` com essas actions.

NÃO está resolvido em outro lugar, mas existe infraestrutura adjacente que a proposta ignora: `src/pages/RealTimeAnalytics.tsx` já lê `useRecentAuditLogs(1000)` (`src/hooks/useAudit.ts:35`), assina realtime de INSERT em `audit_logs` (`RealTimeAnalytics.tsx:50`) e monta série horária/diária por categoria (`:61-80`). Ele conta VOLUME por categoria; não há conversão, mediana nem abandono. Logo a coleta+painel existem, o funil não.

TRÊS BLOQUEIOS TÉCNICOS que a proposta não viu (por isso o esforço sobe):
- `audit_logs.action` é ENUM: `supabase/migrations/20251212235443_...sql:2-26 CREATE TYPE public.audit_action AS ENUM ('user_signup', ... 'role_removed');` e `:30 action audit_action NOT NULL`. Reaproveitar `audit_logs` para `flow_start/flow_step/flow_done/flow_error` exige `ALTER TYPE ... ADD VALUE` em produção = DDL com o dono (AGENTS.md), e ADD VALUE não pode ser usado na mesma transação que o insert.
- O funil de LOGIN é impossível pelo caminho proposto: `supabase/migrations/20261228140000_congela_rls_e_grants_producao.sql:763 CREATE POLICY "Authenticated insert audit logs" ON public.audit_logs AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((user_id = auth.uid()));` e `user_id UUID NOT NULL` (`20251212235443:29`). Antes da sessão existir não há `auth.uid()`, então `flow_start` de login não grava — sobra só o `flow_done`, e sem denominador não há taxa de conclusão de login.
- Perda silenciosa: `src/services/auditService.ts:70-78` faz `if (error && import.meta.env.DEV) console.error(...)` e o comentário `// Silently fail in production`. Qualquer evento de funil que falhe desaparece sem rastro — o denominador do funil fica subcontado sem ninguém saber.

QUEBRA O QUE EXISTE (item d): nada de rota, atalho ou acessibilidade do Radix (é instrumentação, não muda DOM nem foco). O que quebra é o painel que já existe: `RealTimeAnalytics.tsx:69 total: logsInHour.length` conta TODOS os logs, enquanto as categorias vêm de `actionCategories` (`:21-29`), que não teria `flow_*` — o stacked chart passa a ter `total` maior que a soma das séries; e o realtime de `:50` dispara `refetch()` de 1000 linhas a cada INSERT, então `flow_start`/`flow_step` em cada abertura de diálogo inunda esse painel. Além disso o ponto de instrumentação sugerido está trocado: o start do resgate é `handlePurchase` (`Shop.tsx:48`), e `confirmPurchase` (`:50`) hoje só tem `onSuccess`/`onSettled` — não existe `onError` para pendurar o `flow_error`; e o `onOpenChange` do Dialog (`:195`) roda também no fechamento pós-sucesso e no ESC/clique fora, então usá-lo como erro/abandono contaria sucesso como abandono.

</details>

### 200. Proteger dado digitado tambem na navegacao interna (useBlocker) e adotar nos formularios longos

- **Impacto:** medio · **Esforço:** L · **Checagem:** checado
- **Onde:** `src/hooks/useUnsavedChanges.ts:12` · abandono de formulario (perda de dado)

**Como está hoje**

```
src/hooks/useUnsavedChanges.ts:12-40 usa so `useBeforeUnload` e `window.addEventListener("beforeunload", handler)`: protege fechar aba/recarregar, mas NAO clique em item do menu/Voltar dentro do SPA (nao usa useBlocker; `grep -rn useBlocker src` = vazio). Adotado em 1 pagina: Mentoria.tsx:796. Gesto de borda (useSwipeNavigation.ts:34-38) e atalhos G+tecla (useKeyboardShortcuts.ts:117) navegam sem checar.
```

**Proposta.** Adicionar `useBlocker(isDirty)` do react-router v6 e abrir um AlertDialog 'Sair sem salvar? [Continuar editando] [Descartar]' quando blocker.state==='blocked'. Requer data router? Em v6 `useBlocker` so funciona com createBrowserRouter; App.tsx usa <BrowserRouter> (:322), entao a opcao viavel e migrar para `createBrowserRouter`+`RouterProvider` (esforco M) ou interceptar via `UNSAFE_NavigationContext` (nao recomendado). Decisao a registrar. Aplicar primeiro a SurveyCreator, QuestBuilder, ShopAdmin (formularios longos de gestor/admin). Borda: nao bloquear quando o submit acabou de salvar (isDirty=false antes do navigate).

AJUSTE DA REVISAO: 1) Corrigir a premissa: o repo está em react-router 7.18.x (`package.json:98`), não v6. A restrição do data router continua (`chunk-6KYCQHYJ.mjs:6543` chama `useDataRouterContext("useBlocker")`), então o diagnóstico sobrevive, mas o texto da proposta precisa citar v7 e `src/App.tsx:319`.

2) Não reescrever as 89 rotas. Escape hatch barato: manter `AnimatedRoutes` inteiro e só trocar o invólucro por `createBrowserRouter([{ path: "*", element: <AppShell /> }])` + `RouterProvider`, com `AppShell` = o conteúdo atual de dentro do `<BrowserRouter>` (`src/App.tsx:320-335`). As `<Routes>` descendentes continuam casando, `AnimatePresence` (`:221`) e os globais (`:323-334`) ficam onde estão, e `useBlocker` passa a existir. Isso é S/M; a migração descrita na proposta é L e quebra a animação de saída.

3) Trocar os alvos. `SurveyCreator` e `ShopAdmin` são formulários em Dialog (`SurveyCreator.tsx:147`, `RewardsManager.tsx:182-184`) — `useBlocker` não os cobre. Para eles a correção é outra e independente do router: `onEscapeKeyDown`/`onInteractOutside` com `event.preventDefault()` + AlertDialog de confirmação (hoje não há nenhuma ocorrência desses handlers em `src/`). Vale separar em duas tarefas: (a) guarda de Dialog (impacto maior, esforço S, zero risco de router); (b) blocker de rota, cujo alvo real hoje é só `QuestBuilder.tsx` — e, de graça, passa a cobrir o gesto de borda (`App.tsx:212`) e o G+tecla (`useKeyboardShortcuts.ts:117`), que vão pelo `navigate`.

4) Na borda do submit: em `QuestBuilder.tsx:72` o `setTimeout(() => navigate("/manager"), 1500)` precisa de `markClean()` (ou `setSaveSuccess` desligando o `isDirty`) antes do `navigate`, senão o próprio sucesso abre o diálogo.

5) O aceite em Playwright só é executável para `QuestBuilder`. Para `SurveyCreator`/`ShopAdmin` o teste é "Esc no Dialog com campo preenchido => confirmação", não "clicar no menu".

6) Oportunidade de diff mínimo no hook: `useUnsavedChanges.ts:16-27` e `:28-40` registram `beforeunload` duas vezes (via `useBeforeUnload` e via `useEffect`). Ao mexer no arquivo, consolidar em um só.

**Exemplo prático.**

Gestor preenche 12 campos da missao em /quest-builder, toca 'Ligas' no menu por engano: aparece o dialogo 'Sair sem salvar?'; 'Continuar editando' preserva tudo (hoje perde silenciosamente).
```tsx
const blocker = useBlocker(({currentLocation,nextLocation}) => isDirty && currentLocation.pathname!==nextLocation.pathname);
```

**Benefícios.** Evita perda de trabalho (maior dor de gestor/admin em tela densa) e fornece o sinal 'abandon' confiavel para a metrica anterior.

**Referência.** WCAG 2.2 SC 3.3.4 Error Prevention: https://www.w3.org/WAI/WCAG22/Understanding/error-prevention-legal-financial-data.html ; React Router useBlocker: https://reactrouter.com/en/main/hooks/use-blocker

**Aceite.** Playwright: preencher QuestBuilder, clicar em outro item do menu => dialogo aparece; 'Continuar' mantem URL e valores; 'Descartar' navega; formulario limpo navega sem dialogo.

<details><summary>Checagem do estado atual</summary>

O campo "estado_atual" confere, mas a "descricao" tem erro técnico de versão e os alvos escolhidos estão errados.

CONFERE:
- `src/hooks/useUnsavedChanges.ts:11` `import { useBeforeUnload } from "react-router-dom";`, `:16` `useBeforeUnload(` e `:37` `window.addEventListener("beforeunload", handler);` — só aba/reload, nada de SPA. (O hook vai de :10 a :41; "12-40" é aproximado.)
- `grep -rn "useBlocker|createBrowserRouter|RouterProvider|UNSAFE_NavigationContext" src/` = vazio.
- Único adotante: `src/pages/Mentoria.tsx:796` `useUnsavedChanges(hasUnsavedChanges);` (+ `src/test/useUnsavedChanges.test.tsx`).
- Gesto e atalho navegam sem checar e estão montados: `src/App.tsx:212` `useSwipeNavigation();` dentro de `ScrollRestorationProvider`, e `src/hooks/useKeyboardShortcuts.ts:117` `shortcut.action();` via `KeyboardShortcutsHelp` (`src/App.tsx:326`).

NÃO CONFERE:
- Versão: `package.json:98` `"react-router-dom": "^7.18.7"`, instalado `react-router-dom` 7.18.6 / `react-router` 7.18.5. Não é v6. A restrição continua valendo, mas por outro motivo: `node_modules/react-router/dist/development/chunk-6KYCQHYJ.mjs:6543` `function useBlocker(shouldBlock) { let { router, basename } = useDataRouterContext("useBlocker" /* UseBlocker */);` — exige data router também no v7.
- Linha do router: `src/App.tsx:319` `<BrowserRouter`, não `:322`.

ALVOS ERRADOS (2 de 3):
- `src/components/admin/SurveyCreator.tsx:147` `<Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>` — o formulário está dentro de um Dialog do Radix.
- `src/pages/ShopAdmin.tsx` tem 56 linhas e só `<Tabs>`; o formulário é `RewardFormDialog` (`src/components/shop-admin/RewardsManager.tsx:182`, `:184 onOpenChange={setDialogOpen}`).
Em Dialog, `useBlocker` nunca dispara: Esc ou clique fora fecham o modal sem mudar de rota. E `grep -rn "onEscapeKeyDown|onInteractOutside|onPointerDownOutside" src/` = vazio — esse vetor de perda está sem guarda e é mais barato de cobrir que a migração do router.
- Só `src/pages/QuestBuilder.tsx` é formulário de página de verdade (118 linhas, 14 `useState`, `:79 <PageShell title="Criar Nova Quest"`). A borda que a proposta levanta é real: `:72` `setTimeout(() => navigate("/manager"), 1500);` seria bloqueado pelo próprio blocker se `isDirty` não for limpo antes.

QUEBRA: migrar para rotas em objeto + `RouterProvider` derruba `src/App.tsx:221-222` `<AnimatePresence mode="wait"><Routes location={location} key={location.pathname}>` (animação de saída) e tira do contexto os 11 globais de `src/App.tsx:323-334` (`TopLoadingBar`, `SkipLinks`, `KeyboardShortcutsHelp`, `CommandPalette`, `TourSpotlight`, `MobileGlobalComponents`) e o `ScrollRestorationProvider` (`:209-213`), que usam hooks de router — teriam de ir para um route element raiz, ou `useNavigate`/`useLocation` lançam. Acessibilidade do Radix: nada quebra (AlertDialog do shadcn já existe e é usado em `RewardsManager.tsx:8-15`).

</details>

---

## Anexo A — backlog fora das 200 etapas

| # | Impacto | Esf | Proposta | Onde |
| --- | --- | --- | --- | --- |
| A1 | baixo | S | Trocar textos soltos 'Carregando...' em telas de admin por skeleton de tabela | `src/components/admin/OrganizationSettings.tsx:117` |
| A2 | baixo | S | Consolidar os 3 avisos de offline e deixar claro o que sera reenviado | `src/components/OfflineIndicator.tsx:19` |
| A3 | baixo | S | Encurtar Sheet/Drawer e padronizar duracoes de overlay | `src/components/ui/sheet.tsx:32` |
| A4 | baixo | S | Reservar dimensoes de imagens e carregar fontes sem bloquear render | `src/index.css:1` |
| A5 | baixo | S | Mapa unico de icones por acao (editar, excluir, voltar, salvar, fechar) | `src/components/admin/GoalsManager.tsx:317` |
| A6 | baixo | S | Texto sobre gradiente (botoes hero/premium, headerGradient): garantir contraste com scrim ou cor de texto por faixa | `src/components/ui/button.tsx:30` |
| A7 | baixo | S | Aba ativa com indicador alem do fundo (tabs com 1,1:1 entre ativa e inativa) | `src/components/ui/tabs.tsx:30` |
| A8 | baixo | S | Sair da conta pede confirmacao quando ha trabalho pendente e confirma o resultado | `src/components/MobileDrawer.tsx:105` |
| A9 | baixo | S | Estado de acao em lote e botoes com rotulo de acao (nao 'SINCRONIZANDO...') em erro/sucesso | `src/components/ConfirmDialog.tsx:70` |
| A10 | baixo | S | Alternativa por botao ao pull-to-refresh (e nao invalidar todas as queries) | `src/components/mobile/PullToRefresh.tsx:23` |
| A11 | baixo | S | NotFound util: h1 com sentido, <main>, foco/titulo e voltar que nao sai do app | `src/pages/NotFound.tsx:30` |
| A12 | baixo | S | Toasts: um sistema so, duracao suficiente e botao fechar | `src/components/Providers.tsx:52` |
| A13 | baixo | S | Nomes de destino consistentes: 'Loja' x 'Marketplace' x 'Loja de Recompensas' | `src/components/navigation/GlobalBreadcrumbs.tsx:61` |
| A14 | baixo | S | Pos-conclusao com proximo passo: sair do QuestBuilder sem redirecionamento cego de 1,5 s | `src/pages/QuestBuilder.tsx:71` |
| A15 | baixo | S | Detectar rage-click e toque morto em elementos de navegacao | `src/components/mobile/MobileBottomNav.tsx:16` |
| A16 | baixo | S | Badge no icone do app e contador no titulo da aba | `src/hooks/useNotifications.ts:55` |
| A17 | baixo | S | Ctrl+K nao deve abrir sobre outro modal aberto | `src/components/GlobalSearch.tsx:58` |
| A18 | baixo | S | Atalhos G+tecla: respeitar papel e corrigir Esc que nao faz nada | `src/hooks/useKeyboardShortcuts.ts:27` |
| A19 | baixo | S | Corrigir toast 'Conexao restaurada' e refetch ao voltar online | `src/hooks/useOnlineStatus.ts:15` |
| A20 | baixo | S | Resultado de busca de quest/trilha respeitar filtros ativos ao navegar e lembrar o escopo | `src/components/GlobalSearch.tsx:61` |
| A21 | baixo | M | Pre-carregar rota ao passar o mouse/tocar e mostrar progresso real na troca de pagina | `src/App.tsx:331` |
| A22 | baixo | M | Container e espacamento de pagina com token unico (PageContainer) | `src/components/navigation/PageShell.tsx:134` |
| A23 | baixo | M | Mesma barra de abas (TabsList) em todas as telas, com rolagem horizontal no celular | `src/components/ui/tabs.tsx:28` |
| A24 | baixo | M | Teste A/B simples e deterministico no cliente (sem backend novo) | `src/hooks/useExperiment.ts (novo):1` |
| A25 | baixo | M | Heatmap e replay: manter first-party e mascarado, sem script de terceiro | `src/main.tsx:25` |

## Anexo B — propostas descartadas na checagem

O revisor conferiu o código e o estado atual descrito não se sustentou (já resolvido em outro lugar, trecho diferente ou impacto inflado). Ficam registradas para não voltarem como proposta nova.

### B1. Eliminar o duplo/triplo 'voltar' no gesto de swipe da tela mobile

`src/hooks/useSwipeBack.ts`

As CITAÇÕES literais conferem, mas a CONCLUSÃO ("um único swipe dispara até 3 navegações") é falsa — hoje dispara exatamente 1.

1) `src/hooks/useSwipeBack.ts:111-112` confere: `onNavigate?.();` / `navigate(-1);` dentro de `if (shouldNavigate)` (L109). Mas esse trecho é INALCANÇÁVEL pelo MobilePageLayout. O hook registra os listeners só no próprio ref interno (`containerRef = useRef<HTMLDivElement>(null)`, L44) e sai cedo se ele não estiver montado — `src/hooks/useSwipeBack.ts:125-126`: `const container = containerRef.current;` / `if (!container || disabled) return;`.

2) `src/components/mobile/MobilePageLayout.tsx:72-75` DESCARTA o `containerRef` do hook: `const { isSwiping, progress } = useSwipeBack({ onNavigate: handleBack, disabled: ... });`. O `ref` usado no DOM (L84 `ref={containerRef}`) é outro, declarado localmente em L60 (`const containerRef = useRef<HTMLDivElement>(null);`). Logo `containerRef.current` do hook é sempre `null` → nenhum listener é registrado → L111-112 nunca executam. Efeito colateral: `isSwiping` é sempre `false` e o indicador de swipe (L88-107) nunca aparece.

3) O único consumidor que amarra o ref é `src/components/mobile/SwipeablePage.tsx:32` + `:43` (`const { containerRef, ... } = useSwipeBack(...)` / `ref={containerRef}`), e ele é CÓDIGO MORTO: `grep -rn "SwipeablePage" src --include=*.tsx` só retorna o próprio arquivo e o barrel `src/components/mobile/index.ts:6`. Nenhuma página importa.

4) Portanto o único dono vivo do gesto é `src/App.tsx:212` `useSwipeNavigation();` (dentro de `ScrollRestorationProvider`, L210-213), que escuta em `window` (`src/hooks/useSwipeNavigation.ts:41-42`) e chama `goBack()` (L35) uma vez. `goBack` em `src/hooks/useNavigationHelpers.ts:20-26`: `if (hasHistory.current && window.history.length > 2) { navigate(-1); } else { navigate(fallbackPath); }` (fallback = "/" por default, L8).

5) Nada do shadcn/Radix resolve isso; não há teste de nenhum dos dois hooks (`grep -rln "useSwipeBack|useSwipeNavigation"` em *.test.*/*.spec.* não retorna nada).

Nota: HEAD real é `b214547`, não `6bde6fc` como o contexto da tarefa afirma. E não existe `src/components/MobilePageLayout.tsx` — só `src/components/mobile/MobilePageLayout.tsx`.

### B2. Trocar a heuristica `history.length > 2` por indice real do router em useSmartBack

`src/hooks/useNavigationHelpers.ts`

As linhas citadas existem literalmente, mas o CENÁRIO que justifica a proposta não acontece hoje por esse caminho, e o cenário real está em outro arquivo.

1) Código confere na forma: `src/hooks/useNavigationHelpers.ts:11` `const hasHistory = useRef(false);`, `:15` `if (location.key !== "default") {`, `:21` `if (hasHistory.current && window.history.length > 2) {`, `:22` `navigate(-1);`, `:24` `navigate(fallbackPath);`, `:28` `return { goBack, canGoBack: hasHistory.current };`.

2) O exemplo prático da proposta ("deep link do WhatsApp → Voltar volta para o WhatsApp") NÃO reproduz em `useSmartBack` em primeira tela: em deep link novo, `window.history.state` não tem `key`, e o router devolve `key: "default"` — `node_modules/react-router/dist/development/chunk-6KYCQHYJ.mjs:144` `globalHistory.state && globalHistory.state.key || "default"`. Logo `:15` não dispara, `hasHistory.current` fica `false` e `:24` já manda para o fallback. O guarda que a proposta quer adicionar já existe de forma parcial e é a própria linha que ela cita.

3) Onde o "Voltar expulsa do app" realmente existe hoje, SEM guarda nenhuma: `src/hooks/useSwipeBack.ts:112` `navigate(-1);` (sem condição; consumido por `src/components/mobile/MobilePageLayout.tsx:72` e `src/components/mobile/SwipeablePage.tsx:32`) e `src/components/mobile/MobilePageLayout.tsx:67` `navigateWithTransition(-1 as any);`. Nenhum dos dois passa por `useSmartBack`.

4) Falha real do `useSmartBack`, mas diferente da descrita: (a) falso-positivo por ref que nunca reseta — `useSwipeNavigation()` é chamado em `src/App.tsx:212`, dentro de `ScrollRestorationProvider` (`src/App.tsx:210`), wrapper persistente que não remonta entre rotas; depois da 1ª navegação `hasHistory.current` fica `true` para sempre e um 2º swipe-back em `idx 0` cai em `navigate(-1)` e sai do app. (b) falso-negativo em aba nova/PWA: com 2 entradas `window.history.length > 2` é falso, então `/trails` → `/trails/1` → Voltar vai para o fallback (`src/components/navigation/PageShell.tsx:96` `fallbackPath={backPath || backFallback}`, default `backFallback = "/"`, `PageShell.tsx:54`) em vez de voltar para `/trails`.

5) Premissa técnica da proposta está correta para esta versão: `react-router-dom` é **7.18.6** (`package.json:98`), não v6, e o `idx` é gravado em `window.history.state` — `chunk-6KYCQHYJ.mjs:222-226` `getHistoryState` com `idx: index` e `:287` `globalHistory.replaceState({ ...globalHistory.state, idx: index }, "")` quando `idx == null`. `src/App.tsx:319` usa `BrowserRouter`, então o `idx` existe em produção.

6) `canGoBack` não tem nenhum consumidor: os 3 call sites (`src/components/navigation/DesktopBackButton.tsx:27`, `src/components/navigation/MobileBackButton.tsx:22`, `src/hooks/useSwipeNavigation.ts:11`) desestruturam só `{ goBack }`. Tornar `canGoBack` reativo hoje não muda rótulo de botão nenhum.

7) Não quebra nada que exista: nenhuma rota é tocada; `src/hooks/useKeyboardShortcuts.ts` não usa `goBack` (grep por `back|-1` só acha o comentário da linha 54); nenhum componente Radix/shadcn está envolvido no hook; não há teste cobrindo o hook hoje (nenhum `*.test.*` cita `useSmartBack`/`useNavigationHelpers`). Risco real é só comportamental: trocar `navigate(fallbackPath)` por `{replace: true}` apaga a entrada do deep link, e aí o botão Voltar DO NAVEGADOR passa a sair do app direto — hoje ele volta para a tela do deep link.

### B3. Impedir fechar o Dialog de resgate durante a compra em andamento

`src/pages/Shop.tsx`

O trecho literal confere, mas o diagnóstico (compra duplicada / usuário sem feedback) já está resolvido em outros 3 pontos.

CONFERE: `src/pages/Shop.tsx:195` é exatamente `<Dialog open={!!selectedReward} onOpenChange={() => { setSelectedReward(null); setFlashSalePrice(undefined); }}>` — ignora o param `open` e o estado de compra; ESC/overlay/X (o `DialogPrimitive.Close` hardcoded em `src/components/ui/dialog.tsx:45`) fecham com a mutação em voo. `confirmPurchase` está em Shop.tsx:50-59 com `setPurchasingRewardId(rewardId)` (:54) e limpeza em `onSettled` (:57).

NÃO CONFERE "pode repetir a compra": o botão do card já é bloqueado durante a mutação — `src/components/shop/RewardCard.tsx:23` `const isPurchasing = purchasingRewardId === reward.id;` e `:172` `disabled={!canAfford || !inStock || isPurchasing}` (rótulo "Processing..." em `:184`). Como `purchasingRewardId` só zera no `onSettled`, fechar o dialog no meio NÃO libera reabertura daquele resgate. O próprio Confirmar já tem `disabled={purchaseMutation.isPending}` (Shop.tsx:259) com texto "SINCRONIZANDO..." (:262). No servidor, o débito é atômico: `src/services/shopService.ts:151` `await (supabase as any).rpc("spend_coins", { p_user_id: userId, p_amount: totalCost })` com saldo validado no banco (:157 "Moedas insuficientes").

NÃO CONFERE "não vê resultado": o feedback não depende do dialog — `src/hooks/useShop.ts:62` `toast.success("🎉 Recompensa resgatada com sucesso!")` e `:65` `toast.error(error.message || "Erro ao resgatar recompensa")` disparam no hook (sonner, global), e Shop.tsx:56 ainda chama `triggerCelebration(rewardRarity)` no sucesso.

Sobra real: o dialog desaparece sem explicação em rede lenta (desconforto), não perda de moeda nem resgate duplo.

FURO DA PROPOSTA: o botão "Abortar" em Shop.tsx:250-256 chama `setSelectedReward(null)` direto, sem passar por `onOpenChange` — guardar só o `onOpenChange` deixa esse caminho aberto.

### B4. Breadcrumb dinamico com nome real da entidade (Trilha, Campanha, Webhook)

`src/components/navigation/GlobalBreadcrumbs.tsx`

O mecanismo existe, mas o exemplo-âncora da proposta é falso e as linhas estão deslocadas.

1) Linhas erradas. O `isId` não está em 166-176: `src/components/navigation/GlobalBreadcrumbs.tsx:194` — `const isId = /^[0-9a-f-]{36}$|^\d+$/.test(segment);` e `:197` — `label: isId ? "Detalhes" : segment,`. O `routeConfig` vai de `:46` a `:101` (não 55-100). O early return é `:209-211` — `if (breadcrumbs.length <= 1) { return null; }`.

2) routeConfig incompleto: confere. `grep -c -E "campanhas|admin/webhooks|leilao|reliability" src/components/navigation/GlobalBreadcrumbs.tsx` = 0, e as rotas existem (`src/App.tsx:306-310` `/campanhas`, `/campanhas/:id`, `/campanhas/:id/ranking-equipes`; `:291-304` `/admin/webhooks*`; `:295` `/admin/reliability`; `:249` `/leilao`). São 88 `<Route path=`, não 89.

3) O exemplo principal está errado por dois motivos. (a) Simulando o código: em `/campanhas/<uuid>/ranking-equipes` nenhum dos 3 segmentos tem config e, no último, `parentPath = "/campanhas/<uuid>"` também não tem (`:189-192`), então nada é empilhado — sobra só o "Dashboard" e `:209` devolve `null`. Não aparece "Dashboard + ranking-equipes". (b) Pior: o componente **nem é montado nessa página**. `GlobalBreadcrumbs` só é renderizado em um lugar — `src/components/navigation/PageShell.tsx:99` — `{!isMobile && !hideBreadcrumbs && <GlobalBreadcrumbs className="mb-3 opacity-70" />}` — e `src/pages/CampaignTeamRanking.tsx`, `SalesCampaignDetail.tsx`, `WebhookSubscriptionDetail.tsx`, `WebhooksAdmin.tsx`, `ReliabilitySLO.tsx` **não importam PageShell** (grep por `PageShell` nesses 5 arquivos = 0; `src/App.tsx` não tem shell global em volta de `AnimatedRoutes`, `:334`). Completar o `routeConfig` para `/campanhas` e `/admin/webhooks` não mudaria **nada** na tela citada.

4) O sintoma real e visível hoje é outro, em páginas que usam PageShell: `/admin/telemetria` (`src/pages/AdminTelemetria.tsx:215` `<PageShell title="Telemetria de Queries" backFallback="/admin">`) cai no ramo `:187-200` com `parentConfig` = `/admin` e exibe o slug cru **"telemetria"**; igual em `/engajamento/opinioes` (`src/pages/OpinionChannel.tsx:154` usa PageShell) → "opinioes". E `/trails/<uuid>` exibe "Detalhes".

5) Já resolvido em parte, em outro lugar: o nome da entidade já aparece como H1 — `src/pages/TrailDetail.tsx:222` `<PageShell title={trail.title} backFallback="/trails">`, `src/pages/SalesCampaignDetail.tsx:119` `<h1 ...>{campaign.name}</h1>`. E subir de nível já é 1 clique, com link tipado, não "Voltar" do browser: `src/pages/CampaignTeamRanking.tsx:184-186` `<Link to={id ? \`/campanhas/${id}\` : "/campanhas"}> <ArrowLeft .../> Voltar para a campanha`, `src/pages/SalesCampaignDetail.tsx:107` `<Link to="/campanhas">`, `src/pages/WebhookSubscriptionDetail.tsx:274` `<Link to="/admin/webhooks">`, mais o `DesktopBackButton` com `useSmartBack(fallbackPath)` (`src/components/navigation/DesktopBackButton.tsx:27`) em toda página PageShell. Contexto de breadcrumb não existe (grep `BreadcrumbContext|useBreadcrumb|setBreadcrumb` em src/ = 0), então o item 2 da proposta é inédito.

6) Nada de Radix a quebrar: `src/components/ui/breadcrumb.tsx:12` é `<nav ref={ref} aria-label="breadcrumb" {...props} />` + `<ol>` puro (`:17`), sem primitive do Radix. Nenhuma rota ou atalho depende do `routeConfig` fora do barrel (`src/components/navigation/index.ts:1` é o único consumidor de `routeConfig`/`useCurrentRoute`).

### B5. Voltar inteligente: usar posicao real do historico e pai logico, nao window.history.length

`src/hooks/useNavigationHelpers.ts`

O trecho citado é literal, mas duas premissas centrais da proposta são falsas hoje.

CONFERE:
- src/hooks/useNavigationHelpers.ts:21 `if (hasHistory.current && window.history.length > 2) {` / :22 `navigate(-1);` / :24 `navigate(fallbackPath);` / :28 `return { goBack, canGoBack: hasHistory.current };`
- Chamadores (linhas reais, não as da proposta): src/components/navigation/MobileBackButton.tsx:22 `const { goBack } = useSmartBack(fallbackPath);`, src/components/navigation/DesktopBackButton.tsx:27 `const { goBack } = useSmartBack(fallbackPath);`, src/hooks/useSwipeNavigation.ts:11 `const { goBack } = useSmartBack();`
- src/pages/NotFound.tsx:72 `onClick={() => window.history.back()}`
- `canGoBack` não tem nenhum consumidor (grep em src/: só a definição em useNavigationHelpers.ts:28) — a crítica "ref não reativa" é inócua.
- `window.history.state.idx` é técnica válida nesta versão: react-router-dom 7.18.6 (package.json:98) com `<BrowserRouter` em src/App.tsx:319, e node_modules/react-router/dist/development/chunk-6KYCQHYJ.mjs:226 `idx: index`, :288 `globalHistory.replaceState({ ...globalHistory.state, idx: index }, "")`, :290-292 `function getIndex() { let state = globalHistory.state || { idx: null }; return state.idx; }`.

NÃO CONFERE:
1. "fallbackPath fixo '/'" é falso no caminho principal: src/components/navigation/PageShell.tsx:96 `<DesktopBackButton fallbackPath={backPath || backFallback} />`, e ~30 páginas já declaram o pai lógico (src/pages/TrailDetail.tsx:222 `backFallback="/trails"`, src/pages/AuditLogs.tsx:72 `backFallback="/admin"`, src/pages/ActionPlans.tsx:171 `backPath="/engajamento/diagnostico"`). O "/" fixo só vale onde ninguém passa prop: src/components/MobileHeader.tsx:54 `<MobileBackButton />` e useSwipeNavigation.ts:11.
2. O "pai lógico do breadcrumb" já existe e é exportado: src/components/navigation/GlobalBreadcrumbs.tsx:42 `parent?: string;`, :62 `"/loja/admin": { ... parent: "/loja" ... }`, :282 `export { routeConfig, groupLabels };`. Nada a inventar — só cobre ~35 dos 89 caminhos (rotas dinâmicas como /trails/:id caem no ramo de :165-203).
3. O exemplo-bandeira está errado e a proposta o regrediria: src/pages/ShopAdmin.tsx:11 `<PageShell title="Administração da Loja" backFallback="/admin">` — a página declara /admin como pai, enquanto routeConfig diz "/loja" (GlobalBreadcrumbs.tsx:62). Preferir routeConfig ao prop joga fora a intenção explícita de ~30 páginas.
4. "voltar ao login" já está resolvido: src/pages/Auth.tsx:106-108 `if (!authLoading && user) { ... navigate(redirect, { replace: true }); }` — quem volta para /auth logado é devolvido com replace.
5. "Se a entrada anterior é /auth ou outra rota pública" é inexequível: a History API não expõe a URL da entrada anterior e não existe pilha própria no repo (grep navigationStack|visitedPaths|historyStack em src/: nada).
6. O snippet não compila em react-router v7: `navigate(canGoBack ? -1 : path, { replace })` — a sobrecarga de delta numérico não aceita options.

O BURACO REAL que a proposta não vê:
- src/components/MobileHeader.tsx:10-16 (`MobileHeaderProps`) não tem prop de fallback, então PageShell.tsx:85 `{isMobile && !hideHeader && <MobileHeader title={title} />}` não repassa `backPath/backFallback`: no mobile, as 60 páginas com PageShell perdem o pai declarado e caem em "/".
- src/components/mobile/MobilePageLayout.tsx:62-69 `if (backPath) { navigateWithTransition(backPath); } else { navigateWithTransition(-1 as any); }` — `navigate(-1)` cego, sem nenhuma guarda, em 16 páginas (Attendance, Checkins, Announcements, Surveys...) e ligado ao swipe em :73-76. Este é o caminho que de fato ejeta do app, não o useSmartBack.

IMPACTO INFLADO: quando `hasHistory.current` é false (deep link / aba nova, `location.key === "default"`, useNavigationHelpers.ts:15), o código atual vai para o fallbackPath — não sai do app. O defeito de `history.length > 2` é o inverso: em aba nova, no primeiro nível (length === 2) ele recusa o voltar real e salta para o fallback, que quase sempre é a mesma página de origem. Nada quebra em acessibilidade (botões são `motion.button` com `aria-label`, MobileBackButton.tsx:39 / DesktopBackButton.tsx:54; nenhum Radix envolvido) nem em atalhos (src/hooks/useKeyboardShortcuts.ts não tem binding de voltar — só Escape, :50 e :89-90).

### B6. Voltar e historico em PWA instalado: barra de contexto e fallback do primeiro acesso

`src/hooks/useNavigationHelpers.ts`

1) O "voltar no mobile" JÁ existe e não depende de nada não lido: `src/components/MobileHeader.tsx:31-36` — `const shouldShowBack = forceShowBackButton || (location.pathname !== "/" && location.pathname !== "/goals" && location.pathname !== "/leagues" && location.pathname !== "/trails");` e `:53-54` — `{shouldShowBack ? (<MobileBackButton />)`. Ou seja, toda rota de nível 2+ no mobile já mostra ChevronLeft (`src/components/navigation/MobileBackButton.tsx:30-42`, `aria-label="Voltar"`).
2) O mecanismo citado está errado: `canGoBack` é código morto — o grep de chamadores só encontra `const { goBack } = useSmartBack(...)` em `DesktopBackButton.tsx:27`, `MobileBackButton.tsx:22` e `useSwipeNavigation.ts:11`; ninguém lê `canGoBack` (`src/hooks/useNavigationHelpers.ts:28` — `return { goBack, canGoBack: hasHistory.current };`). O que decide o fallback é `src/hooks/useNavigationHelpers.ts:21` — `if (hasHistory.current && window.history.length > 2) { navigate(-1); } else { navigate(fallbackPath); }`. Logo o sintoma "cai em '/'" é real, mas por `window.history.length > 2`, não por `canGoBack`.
3) O "pai lógico do breadcrumb" já existe no repo: `src/components/navigation/GlobalBreadcrumbs.tsx:46-90` tem `routeConfig` com `parent` por rota (ex.: `"/loja/admin": { ..., parent: "/loja" }`, `"/planos-acao": { ..., parent: "/engajamento/diagnostico" }`) e `:189-190` já deriva pai de rota dinâmica — `const parentPath = "/" + pathSegments.slice(0, -1).join("/"); const parentConfig = routeConfig[parentPath];`.
4) O exemplo prático da proposta é falso no código de hoje: `src/pages/SalesCampaignDetail.tsx:107-108` — `<Link to="/campanhas" ...><ArrowLeft className="h-4 w-4" /> Voltar</Link>`; essa página já volta para o pai, não para o Dashboard.
5) Premissa de shortcut não se sustenta: `vite.config.ts:23` tem `display: "standalone"`, mas `vite.config.ts:62-82` lista shortcuts só para `/goals`, `/leagues` e `/trails` — exatamente as três rotas em que o voltar é intencionalmente escondido e cujo pai é "/" mesmo. Resta só o deep link de push.
6) Não há beco sem saída: `src/App.tsx:193-201` — `const hideBottomNav = location.pathname === "/auth" || ...` e `{!hideBottomNav && <MobileBottomNav />}`; o bottom nav está presente em toda rota autenticada, e o swipe de borda também chama `goBack` (`src/hooks/useSwipeNavigation.ts:33-36`).
7) Gap real e pequeno: `src/components/navigation/PageShell.tsx:85` — `{isMobile && !hideHeader && <MobileHeader title={title} />}` — não repassa `backPath`/`backFallback`/`hideBackButton`, então no mobile o `MobileBackButton` usa sempre o default `fallbackPath = "/"` (`MobileBackButton.tsx:19`), enquanto no desktop `PageShell.tsx:96` passa `<DesktopBackButton fallbackPath={backPath || backFallback} />`. É divergência desktop/mobile, não ausência de botão.

### B7. Guarda de rota: nao perder o destino quando a sessao expira durante o uso

`src/components/rbac/ProtectedRoute.tsx`

Parte confere, parte não — e a dor principal do título já está resolvida.

CONFERE:
- `src/components/rbac/ProtectedRoute.tsx:64-67`: `if (!user) { const currentPath = window.location.pathname + window.location.search; return <Navigate to={`${redirectTo}?redirect=${encodeURIComponent(currentPath)}`} replace /> }`. Usa mesmo `window.location` para montar o path (o redirect em si é do router, via `<Navigate>`).
- Perda de estado é real: `src/pages/QuestBuilder.tsx:26-41` são 16 `useState` (title, description, steps, tags...) sem nenhuma persistência — `grep "sessionStorage\|localStorage\|useUnsavedChanges"` em QuestBuilder: zero ocorrências. `user` virar null desmonta os filhos.
- `useUnsavedChanges` existe (`src/hooks/useUnsavedChanges.ts:11`, só `beforeunload`) mas é usado em **1 página**: `src/pages/Mentoria.tsx`. Então "formulários com useUnsavedChanges" como gancho de restauração não existe hoje.
- `BroadcastChannel`: zero ocorrências em `src/`.

NÃO CONFERE:
1. "não perder o destino" já está implementado ponta a ponta: `src/pages/Auth.tsx:107-108` — `const redirect = new URLSearchParams(window.location.search).get("redirect") || "/"; navigate(redirect, { replace: true });`. O returnTo funciona; o que falta é só o rascunho.
2. "Não há tela 'sessão expirada'" é falso. O diálogo de re-login **já está escrito**: `src/components/security/ReauthProvider.tsx:33` (`ReauthProvider`), `:56` (`requireReauth(actionName, onSuccess)` com `pendingCallback`), `:69-83` (`signInWithPassword` + passo 2FA), `:142-242` (Radix `<Dialog>` "Confirmação de Segurança"). É exatamente o `<ReauthDialog onSuccess={...} />` do exemplo. Porém é **código morto**: a única referência fora do próprio arquivo é o barrel `src/components/security/index.ts:8`; `grep -rn "Reauth"` em `src/main.tsx` e `src/App.tsx` → nada. Nunca é montado.
3. A mensagem de sessão expirada também já existe na camada de erro: `src/lib/edgeErrors.ts:147` `message: "Sessão expirada. Entre novamente para continuar."` e `src/lib/errorMessages.ts:26` `"JWT expired": "Sua sessão expirou. Faça login novamente."`.
4. Frequência do gatilho é menor que o descrito: `src/integrations/supabase/client.ts:11-16` usa `autoRefreshToken: true` + `persistSession: true`. Com a aba aberta o token se renova sozinho; `user` só cai para null quando `onAuthStateChange` entrega session null (`src/hooks/useAuth.tsx:38-45`) — ou seja refresh token revogado/expirado, logout em outra aba, ou falha de rede prolongada. "40 min montando a quest e a sessão expira" não é o caminho normal.
5. QuestBuilder já tem saída parcial: o próprio save grava `status` rascunho (`src/pages/QuestBuilder.tsx:71` toast "Rascunho Salvo! ... Você pode continuar editando"), com insert direto em `custom_quests`/`quest_steps` (linhas 55 e 64).

Blast radius: `ProtectedRoute` aparece 83 vezes em `src/App.tsx` (~41 rotas, ex.: `:233` `/quest-builder`), então mexer no ramo `!user` atinge todas.

### B8. Trocar o Suspense global por fallback so na area de conteudo

`src/App.tsx`

Os fatos literais conferem, o COMPORTAMENTO descrito não. Confirmado: `src/App.tsx:324` `<Suspense fallback={<PageLoader />}>` envolvendo `<TopLoadingBar />`, `<OfflineIndicator />`, `<CommandPalette />`, `<MobileGlobalComponents />` e `<AnimatedRoutes />` (App.tsx:325-334); é o ÚNICO Suspense do `src/` (grep "Suspense" em src → só App.tsx:15, 324, 335); `PageLoader` é `min-h-screen flex flex-col items-center justify-center bg-background p-6` (App.tsx:116-118) com o texto "Preparando sua experiência 10/10..." (App.tsx:181); 85 `lazy(() => import(` e só `import Index` / `import Auth` eager (App.tsx:125-126).

O que derruba a premissa: `package.json:98` `"react-router-dom": "^7.18.6"` (instalado `react-router` 7.18.5) e `src/App.tsx:322` usa `<BrowserRouter>` SEM a prop `useTransitions`. No bundle do router, `BrowserRouter` faz `if (useTransitions === false) { setStateImpl(newState) } else { React10.startTransition(() => setStateImpl(newState)) }` (node_modules/react-router/dist/development/chunk-6KYCQHYJ.mjs:10532-10538) — ou seja, transição é o default no v7. Em React 19 (`package.json:92` react ^19.3.1), update dentro de `startTransition` em boundary JÁ montado não mostra fallback: React mantém o conteúdo atual até o chunk chegar. Logo, ao tocar "Loja" dentro do app a MobileBottomNav NÃO some e "Preparando sua experiência" NÃO aparece — o critério de aceite da proposta já passa hoje. O `PageLoader` de tela cheia só aparece no mount inicial (F5 / URL direta numa rota lazy), onde não há shell para preservar mesmo.

O problema real no 3G é o oposto do descrito: zero feedback durante a navegação pendente. `useLocation` só atualiza no commit da transição, e `src/components/navigation/TopLoadingBar.tsx:47` dispara o efeito em `[location.pathname, location.key]` com `setTimeout(completeLoading, 300)` fixo e o comentário "a small delay is sufficient to feel snappy" — isto é, a barra só anima DEPOIS que o chunk já carregou. Clique morto, não tela de loader.

Benefício "sidebar continua visível" é falso: a shell mora DENTRO de cada página lazy (`src/components/navigation/PageShell.tsx:48` renderiza `MobileHeader`/`TopLoadingBar`/header, e é importado pelas páginas — `src/pages/Shop.tsx:62`, `src/pages/Index.tsx:102`). Fallback por rota não preserva o que ainda não baixou. O único global é `MobileGlobalComponents` (App.tsx:189-205, `MobileBottomNav` em App.tsx:201) e ele já sobrevive à navegação por causa da transição. E o skeleton do exemplo já existe e já é usado na fase de dados: `SkeletonShopCard` em `src/components/ui/skeleton.tsx:505`, consumido em `src/pages/Shop.tsx:167`.

Quebraria algo? Não: nenhum `lazy(` fora de App.tsx (grep), `LazyWidget` usa IntersectionObserver e não Suspense (`src/components/dashboard/LazyWidget.tsx:29-52`), então nada depende do boundary raiz. Rotas, atalhos e Radix ficam intactos. O custo é churn: 88 linhas `<Route path` em App.tsx para um ganho que só existe no cold load.

### B9. Splash estatico no index.html para eliminar a tela em branco no primeiro load do PWA

`index.html`

O núcleo confere, mas o diagnóstico tem erro de fato e todas as linhas citadas estão deslocadas (inclusive em 6bde6fc; HEAD hoje é b214547).

CONFERE: index.html:94 `    <div id="root"></div>` — vazio, único conteúdo alternativo é o `<noscript>` em index.html:86-93 (`<h1>JavaScript Necessário</h1>`). src/main.tsx:75-79 `createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);` — nada antes do React. src/App.tsx:26-27 `import Index from "./pages/Index";` / `import Auth from "./pages/Auth";` (eager). src/index.css:1 `@import url('https://fonts.googleapis.com/css2?family=Outfit...&display=swap');` — cadeia CSS→googleapis→gstatic existe. Nenhum background em `<html>`/`<body>` no index.html; o fundo só vem do bundle (src/index.css:153-154 `body { @apply bg-background text-foreground antialiased; }`). Nenhum splash/boot existe: `grep -rn "splash\|id=\"boot\"" src/ index.html` = 0 resultados; public/offline.html é fallback do service worker, não boot.

LINHAS ERRADAS: root é 94 (93 é `</noscript>`); noscript é 86-93 (não 84-91); main.tsx 75-79 (não 76-80); App.tsx 26-27 (não 22-23).

ERRO DE FATO (o que derruba o exemplo prático): a proposta trata o PWA instalado em Android como o pior caso, mas vite.config.ts:21-22 já declara `theme_color: "#6366f1"` e `background_color: "#0f172a"`, com `display: "standalone"` (vite.config.ts:23), `name` (18) e ícone `/pwa-512x512.png` `purpose: "any maskable"` (vite.config.ts:40-44). Com nome + ícone 512 + background_color + standalone, o Chrome Android já gera splash nativo — o cenário citado é justamente o MENOS afetado. Sobra o load em aba de navegador.

JÁ RESOLVIDO EM PARTE: preconnect de fontes já existe em index.html:33-34 (`<link rel="preconnect" href="https://fonts.googleapis.com">` e `fonts.gstatic.com crossorigin`), e a URL já tem `display=swap` (src/index.css:1). O que falta é só trocar o `@import` por `<link rel="stylesheet">`.

RISCO TÉCNICO NA PROPOSTA: respeitar `prefers-color-scheme` está errado neste app. src/hooks/useTheme.tsx:17-30 cai em `return "dark"; // Default to dark for gaming theme` (linha 29) quando não há valor salvo — inclusive com sistema em claro, pois o ramo claro não existe. Splash seguindo prefers-color-scheme mostraria fundo claro e o app abriria escuro: flash invertido, pior que hoje. E a chave é `const THEME_STORAGE_KEY = "task-gifts-theme";` (useTheme.tsx:13), não "theme".

NÃO QUEBRA: CSP permite — vercel.json:18 `script-src 'self' 'unsafe-inline'`, `style-src 'self' 'unsafe-inline'`, `img-src 'self' data: blob:`; public/pwa-192x192.png existe. Rotas, atalhos e acessibilidade do Radix ficam intactos (SkipLinks/AccessibilityProvider são montados dentro de App.tsx:10, nada a ver com o boot).

### B10. Atualizacao otimista com rollback visivel (hoje inexistente em todo o app)

`src/hooks/useKudos.ts`

Parte das medições confere, mas as duas premissas que sustentam o impacto são falsas.

CONFERE:
- `grep -rn "onMutate" src` = 0 resultados; `grep -rno "useQuery(" src/hooks | wc -l` = 272. Nenhuma mutação usa `onMutate`.
- src/hooks/useKudos.ts:94-117 (`useGiveKudos`): `onSuccess` só faz `queryClient.invalidateQueries({ queryKey: kudosKeys.all })` (:99) e `onError: () => { toast({ title: "Erro ao enviar reconhecimento", description: "Tente novamente mais tarde.", variant: "destructive" }) }` (:111-117) — toast genérico, sem retry, confirmado.
- src/hooks/useAttendance.ts:55-91 (`useCheckIn`): só `invalidateQueries` em `onSuccess` (:64-66) e `toast.error('Erro ao registrar check-in')` em `onError` (:88). (A proposta cita 51-70; o bloco real é 55-91.)

NÃO CONFERE:
1. "nenhuma mutacao otimista" / título "hoje inexistente em todo o app" é falso. src/hooks/useTypePreferences.ts:29 documenta "UI otimista com rollback deterministico para o valor anterior ao clique" e implementa: `const previous = values[type]?.[channel] ?? ...` (:170) e no `catch` `safeSetValues((v) => ({ ...v, [type]: { ...v[type], [channel]: previous } }))` (:192). O padrão existe (via useState, não via TanStack), inclusive com fila anti-lost-update (`chainRef`, :85).
2. "o botao so muda de estado apos refetch" no check-in é falso. src/pages/Attendance.tsx:94: `disabled={!!todayRecord?.check_in || checkIn.isPending}` ... `{checkIn.isPending ? "Registrando..." : "Check-in"}` — o botão muda no clique, não após refetch.

JÁ RESOLVIDO EM OUTRO LUGAR:
- A dor central do exemplo ("a mensagem digitada nao se perde") já não existe: src/components/PeerRecognition.tsx:59-67 limpa `setMessage("")` e fecha o diálogo **apenas** dentro do `onSuccess` local do `mutate`. Em erro o texto e o destinatário permanecem e o Dialog fica aberto.
- Notificação lida: src/hooks/useNotifications.ts:81-89 já faz patch imediato do cache no evento realtime UPDATE (`setQueryData<Notification[]>(... old.map(...))`), então a lista já atualiza sem esperar refetch quando o realtime está conectado (`setRealtimeEnabled(status === "SUBSCRIBED")`, :118).
- Fila offline com selo "pendente" não tem base nenhuma: `grep -rn "persistQueryClient|onlineManager|networkMode|persister" src` = 0. src/components/OfflineIndicator.tsx:8-33 só mostra banner/toast via `useOnlineStatus`. É subsistema novo, não "borda".

IMPACTO INFLADO: o ganho real sobra apenas na percepção de latência do card do feed de kudos. Botão pendente, preservação do texto e atualização de notificação já estão cobertos.

QUEBRARIA ALGO: nada de rota, atalho ou Radix (mudança é em hook). Mas a proposta, como escrita, pode causar a regressão que diz evitar: se o card entra otimista e o diálogo fecha no clique, o texto digitado some em caso de falha — hoje ele é preservado porque o fechamento depende do `onSuccess` (PeerRecognition.tsx:60-66).

### B11. Trocar window.confirm/confirm por ConfirmDialog em toda acao destrutiva

`src/components/ConfirmDialog.tsx`

Os call sites nativos conferem (li cada um): src/components/admin/AnnouncementPublisher.tsx:88, admin/LeaguesManager.tsx:78 (`if (window.confirm("Tem certeza que deseja excluir esta liga?")) {`), admin/SurveyCreator.tsx:118, admin/FeedbackCycleManager.tsx:81, auth/TwoFactorSetup.tsx:67 (`if (confirm("Tem certeza que deseja desativar a autenticação de dois fatores?")) {`), manager/QuestsList.tsx:54 (`if (confirm("Tem certeza?")) deleteMutation.mutate(q.id);`), webhooks/EditWebhookDialog.tsx:107, campaigns/CampaignImportHistory.tsx:56, campaigns/CampaignTeamsPanel.tsx:206 e 327, pages/WebhookSubscriptionDetail.tsx:189, pages/IncidentMetrics.tsx:451, pages/SalesCampaignDetail.tsx:276. Mas tres fatos da proposta estao errados. (1) O hook que ela quer "criar" ja existe: src/components/ConfirmDialog.tsx:121 `export function useConfirm(options: UseConfirmOptions)` com `const confirm = useCallback(() => { setIsOpen(true); return new Promise<boolean>((resolve) => { setResolver(() => resolve); }); }, [])` (linhas 125-130) e `return { confirm, ConfirmDialog: ConfirmDialogComponent }` (linha 156) — e `grep -rn "useConfirm" src` fora do proprio arquivo retorna 0: codigo morto. (2) "usado so em RolePermissionsManager, DepartmentsManager, DepartmentDialogs, TrailModuleEditor, Duels" e falso: os unicos importadores de @/components/ConfirmDialog sao src/components/trails/TrailModuleEditor.tsx e src/pages/Duels.tsx; RolePermissionsManager.tsx:522 tem `<Dialog open={confirmDialogOpen} onOpenChange={setConfirmDialogOpen}>` proprio e DepartmentDialogs.tsx:88 usa `<AlertDialogAction onClick={onDelete} className="bg-destructive text-destructive-foreground">Excluir</AlertDialogAction>` direto. (3) Inventario incompleto: falta src/components/prediction/PredictionAdminRow.tsx:47 `if (action === "void" && !window.confirm(describeAction("void", view))) return;` — 14 arquivos. Impacto desinflado porque 11 dos 14 textos ja nomeiam o objeto e a consequencia (SurveyCreator.tsx:118 ja tem a frase "As respostas coletadas também serão removidas" que a proposta vende como nova) e porque todas as telas afetadas sao admin/gestor (src/components/admin/*, manager/QuestsList, pages/WebhookSubscriptionDetail, IncidentMetrics, SalesCampaignDetail), nao fluxo de colaborador. Acessibilidade do Radix nao quebra (src/components/ui/alert-dialog.tsx:1-2 usa @radix-ui/react-alert-dialog com Overlay/Content/Cancel), mas o useConfirm atual trava a UI: ConfirmDialog.tsx:144 passa `onOpenChange={setIsOpen}` sem resolver o promise, logo Escape/overlay deixa o `await confirm()` pendente para sempre; e ConfirmDialog.tsx:70-75 (`if (!loading) onOpenChange(false)`) le loading=false no clique, contradizendo "o dialog nao fecha durante a mutation".

### B12. Dashboard: uma zona 'Hoje' com acao principal e secoes secundarias recolhidas

`src/pages/Index.tsx`

Confere em parte, mas tem 4 erros de fato e 1 premissa falsa que derruba o beneficio central.

CONFERE: a pilha existe. `src/pages/Index.tsx:174` `<SeasonalEventBanner />`, `:177` `<OnboardingWidget />`, `:183` `<StatsGrid />`, `:190` `<QuickActions />`, `:195` `<div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 md:gap-8 items-start">`. As 14 linhas citadas em DashboardLeftColumn.tsx batem (LuckyDropTrigger :30, CelebrationsBanner :35, DailyLoginBonus :41, MicroQuestsList :48, PowerUps :51, AutoChallengesWidget :58, DailyQuestsLazy :65, DepartmentMissionsLazy :68, SocialFeed :75, AnnouncementsBoard :81, GoalsWidget :88, PulseSurveyWidget :91, PeerRecognitionLazy :100, TeamChallengesLazy :105).

ERRO 1 — linhas: o h2 sr-only esta em `Index.tsx:182` (`<h2 id="stats-heading" className="sr-only">Estatisticas do usuario</h2>`), nao ~178; o fundo animado esta em `Index.tsx:109-131`, nao ~100-125.

ERRO 2 — "14 cards": sao 15. Falta `DashboardLeftColumn.tsx:113` `<TeamChallengesNew />`. E nao e sequencia vertical: 4 pares ficam lado a lado em `grid md:grid-cols-2` (`:46`, `:63`, `:86`, `:97`), ou seja ~11 linhas no desktop. Pior para a proposta: a coluna direita tem 17 widgets (`DashboardRightColumn.tsx:41-...`, 34 `StaggeredItemRight`), total ~32 — "14 cards" subdimensiona o problema.

ERRO 3 — "mesmo peso / sem h2": o h2 unico e sr-only e verdade dentro do Index.tsx, mas todo widget tem titulo visivel via `CardTitle`, que e `<h3>` (`src/components/ui/card.tsx:80-83` `<h3 ref={ref} className={cn("font-display text-xl font-bold...")}`). O defeito real nao e "falta titulo", e salto de nivel (h1 do header -> h3 sem h2).

ERRO 4 — KPIs e botao primario JA EXISTEM. `src/components/StatsGrid.tsx:300-338` ja entrega exatamente os 4 KPIs pedidos: XP/nivel (`levelIndicator`), `label: "On Fire", value: `${profile?.streak || 0} dias``, `label: "Global Rank", value: rankData?.rank ? `#${rankData.rank}` : "-"`, `label: "Missoes"` com `change: profile?.coins ? `${profile.coins} 🪙``. E `StatsGrid.tsx:404-408` ja renderiza 3 botoes acima da dobra: `{ icon: Target, label: "Nova Quest", ... }, { icon: Users, label: "Desafio", ...}, { icon: Clock, label: "Evento", ...}`. Logo o aceite "1 botao primario acima da dobra em 360x640 e 1440x900" JA PASSA HOJE — e um aceite que nao mede nada.

PREMISSA FALSA (a mais grave) — o "Proximo passo" proposto se apoia em dado mock. `DashboardLeftColumn.tsx:41` renderiza `<DailyLoginBonus />` SEM props. Em `src/components/ui/daily-login-bonus.tsx:40-45` a assinatura e `currentStreak = 4, rewards = defaultRewards, onClaimReward,` e `:27-35` define `const defaultRewards: DailyReward[] = [{ day: 1, xp: 50, coins: 10, claimed: true, available: false }, ... { day: 4, xp: 125, coins: 25, claimed: false, available: true }, ...]`. O `handleClaim` (`:49-58`) faz `setClaimingDay`, `setShowConfetti(true)` e `onClaimReward?.(day)` — que e undefined. Nada persiste. Mesmo padrao em `src/components/ui/power-ups.tsx:34` (`const defaultPowerUps: PowerUp[] = [`) e `src/components/ui/streak-tracker.tsx:24` (`const defaultStreakData: StreakData = {`). Promover "Colete seu bonus diario (+50 moedas) [Coletar]" ao topo e promover um botao decorativo.

JA RESOLVIDO: primitivos de colapso existem — `src/components/ui/collapsible.tsx` e `src/components/ui/accordion.tsx` (nao escrever CollapsibleSection do zero). Lazy load tambem ja existe e ja e usado (`DashboardLeftColumn.tsx:98` e `:103` `<LazyWidget fallbackHeight="200px" variant="card">`), o que reduz o ganho de "menos custo de carregamento".

GAP REAL E SEPARAVEL: `src/hooks/useReducedMotion.ts:9` `export function useReducedMotion(): boolean` existe, mas NAO e usado no fundo. `Index.tsx:112-120` tem `animate={{ x: [0, 50, 0], ... }} transition={{ duration: 20, repeat: Infinity, ease: "linear" }}` sem guarda. O CSS global `src/index.css:1112-1118` so faz `animation-duration: 0.01ms !important; animation-iteration-count: 1 !important; transition-duration: 0.01ms !important;` — framer-motion anima transform inline por JS, nao e atingido. Nao ha `MotionConfig` em src/ (grep vazio). Idem `StaggeredContainer.tsx:1-3`, que importa so `motion`, `cn`, `ReactNode`. Esse e um fix S de verdade, nao parte de um L.

QUEBRARIA: o tour. `src/components/onboarding/tours/dashboardTour.ts:8` tem `triggerOnFirstVisit: true` e passos ancorados em `[data-tour='micro-quests']` (`src/components/ui/micro-quest-card.tsx:289`), `[data-tour='missions']` (`DashboardLeftColumn.tsx:27`), `[data-tour='lucky-drop']` (`src/components/ui/lucky-drop.tsx:266`), `[data-tour='streak-tracker']` e `[data-tour='daily-challenges']` (`DashboardRightColumn.tsx:43` e `:52`). Radix Collapsible desmonta o conteudo fechado, entao `const target = document.querySelector(step.target);` em `src/components/onboarding/TourSpotlight.tsx:36` retorna null e cai no fallback `if (!target) { // Center spotlight if target not found` (`:38-40`): nao crasha, mas esvazia 3-5 passos exatamente para o usuario novo — o caso de borda que a proposta diz cobrir. Acessibilidade: remover o `h2 sr-only` de `Index.tsx:182` quebra o `aria-labelledby="stats-heading"` de `:181`. Rotas e atalhos: nada em src/App.tsx e afetado. (Pre-existente, nao causado pela proposta: o passo com `target: "[data-tour='quests']"` em dashboardTour.ts nao tem ancora em src/ — grep de `data-tour` nao retorna `quests`.)

### B13. Resumo de gasto no lance de leilao antes de comprometer as moedas

`src/components/auction/BidDialog.tsx`

Parte do que a proposta diz faltar já existe, e a parte técnica central está errada.

CONFERE: `const result = await placeBid.mutateAsync({` em src/components/auction/BidDialog.tsx:62, disparado por `disabled={!valid || placeBid.isPending}` (BidDialog.tsx:120); `toast.error("Falha de comunicação. Tente novamente.")` (BidDialog.tsx:78); o diálogo não recebe saldo nenhum — `interface BidDialogProps` só tem `auction, minNextBid, open, onOpenChange` (BidDialog.tsx:18-23). Shop.tsx:231 "Custo Operacional" e Shop.tsx:239 "Saldo Remanescente" (não "Custo", como diz a proposta).

NÃO CONFERE 1 — "o que acontece se for superado" já está escrito, em dois lugares: BidDialog.tsx:91-92 `"Lance às cegas: ninguém vê o valor dos outros. As moedas ficam retidas até o encerramento e são devolvidas se você não vencer."` e AuctionsPage.tsx:41 `subtitle="Lance às cegas: ninguém vê a oferta dos outros. Perdeu? As moedas voltam integralmente."`. A "frase fixa sobre reserva/devolução" pedida na descrição já é o texto atual.

NÃO CONFERE 2 — "em vez de erro do servidor" com "Faltam 120 moedas": o erro do servidor JÁ é exatamente essa frase. BidDialog.tsx:37-39: `if (result.reason === "insufficient_coins") { return \`Saldo insuficiente: faltam ${(result.required ?? 0) - (result.balance ?? 0)} moedas.\`; }`.

NÃO CONFERE 3 — "evita lance duplicado" já está resolvido: BidDialog.tsx:46-47 `// Chave estável por abertura do diálogo: retentativas não retêm moedas duas vezes.` + `useState<string>(() => crypto.randomUUID())`, regenerada só em `open` (BidDialog.tsx:49-54); a RPC trata o replay (migration 20260728103329...sql, bloco place_auction_bid: `IF FOUND AND p_dedupe_key IS NOT NULL AND v_bid.dedupe_key = p_dedupe_key THEN ... 'replayed', true`) e o front já mostra `result.replayed ? \`Lance já registrado: ${result.amount} moedas.\`` (BidDialog.tsx:72-73). Retentar dentro do mesmo diálogo aberto é idempotente por desenho — o "botão Atualizar" não previne nada que já não esteja prevenido.

ERRO TÉCNICO GRAVE na proposta — a caução é INCREMENTAL, não o valor cheio. src/lib/auctionEngine.ts:29-31: `export function escrowDelta(amount: number, current?: EngineBid): number { return amount - (current?.escrow ?? 0); }`, espelhando a RPC (`v_delta := p_amount - COALESCE(v_bid.escrow_coins, 0);` / `IF v_coins < v_delta THEN ... 'required', v_delta`). Logo `balance - parsed` do snippet da proposta e `parsed > balance` para desabilitar o botão estão ambos errados para quem já tem lance no leilão: com caução 300 e saldo 100, o lance de 350 é válido (delta 50) e a regra proposta o bloquearia.

NÃO VERIFICADO: nada sobre leilão em docs/agentes/regras-dominio.md (grep -i "leil|auction" não retornou linha); a regra de verdade é auctionEngine.ts + a RPC.

Resto: não há teste de BidDialog (grep "BidDialog" em src/test/ = vazio); nenhum `aria-invalid`, `aria-describedby` ou `role=` em BidDialog.tsx; o único chamador é AuctionsPage.tsx:73-78, que já calcula `bidsByAuction` (AuctionsPage.tsx:21-25) com o `AuctionBid.escrow_coins` (auctionService.ts:29) — o dado existe, só não desce. `useProfile(user?.id ?? "")` já é usado para saldo em Shop.tsx:29/45 (`profile?.coins ?? 0`).

### B14. Trocar error.message cru por mensagem acionavel via mapa de erros central

`src/hooks/usePositions.ts`

O inventário de sintomas confere, mas a premissa implícita ("não existe mapa central") é FALSA e um dos 4 alvos está errado.

CONFERE (li agora):
- src/hooks/usePositions.ts:30 `toast.error(\`Erro ao criar cargo: ${error.message}\`);` dentro de `onError: (error: Error) =>` (:28); `grep -c error.message src/hooks/usePositions.ts` = 12.
- src/services/positionsService.ts:144 `if (error) throw error;` — o PostgrestError cru sobe até o hook, logo `duplicate key value violates unique constraint "positions_name_key"` chega ao toast.
- src/pages/Auth.tsx:157 `} else toast.error(error.message);` e :185 `toast.error(error.message.includes("User already registered") ? "Este email já está cadastrado" : error.message);`
- src/components/manager/QuestsList.tsx:37 e :45 `onError: (error: Error) => { toast({ title: "Erro", description: error.message, variant: "destructive" }); }`
- src/hooks/useMentorship.ts:124,140,162,179,195,212,228 `toast.error(error.message || "...")`
- src/hooks/usePurchaseGovernance.ts:37 `onError: (error) => toast.error(error.message || "Erro ao analisar o resgate")`
- Magnitude: 106 linhas com `toast.error(` contendo "message" (grep em src); 135 ocorrências de `error.message`. Os "94" não reproduzem exatamente, mas a ordem de grandeza confere.

NÃO CONFERE:
1. O mapa central JÁ EXISTE: src/lib/errorMessages.ts:11-36 `const ERROR_MESSAGES: Record<string,string>` com "Failed to fetch" → "Erro de conexão. Verifique sua internet e tente novamente." (:13), "permission denied" → "Você não tem permissão para esta ação." (:24), "duplicate key" → "Este registro já existe." (:29), "violates foreign key" → "Este item está vinculado a outros registros." (:30); mais `getErrorMessage()` (:41), `showErrorToast(error, context)` (:68) e `errorHandlers.create/update/delete/load` (:91-103) — exatamente a API que a proposta quer criar de novo. O problema real é ADOÇÃO: só 6 arquivos importam o módulo (src/hooks/useDuels.ts:6, src/hooks/useTrails.ts:5, src/components/board/BoardChallengeDialog.tsx:16, src/components/board/BoardStuckPlayersPanel.tsx:11, src/pages/BoardTrailPage.tsx:27, src/pages/BoardTrailAdminPage.tsx:42).
2. useGoals (um dos 4 alvos) NÃO tem o padrão: `grep error.message src/hooks/useGoals.ts` = 0 ocorrências; ele já usa texto fixo — src/hooks/useGoals.ts:32 `toast({ title: "Erro ao criar meta", variant: "destructive" })` e :44 idem para atualizar. Tem o problema inverso (genérico sem causa).
3. Não há teste nenhum para o módulo existente: `find src -name "*errorMessages*"` devolve só src/lib/errorMessages.ts.

Não quebra rota, atalho nem acessibilidade: o escopo é texto de toast (sonner e shadcn use-toast); nada em src/App.tsx, useKeyboardShortcuts.ts ou primitivo Radix é tocado.

### B15. Fechar modulo/quiz no meio com confirmacao de progresso (ESC e botao X)

`src/components/lms/ModuleViewer.tsx`

HEAD real desta árvore é b214547 (não 6bde6fc), medido com `git rev-parse HEAD`.

CONFERE (literal, lido agora):
- src/components/lms/ModuleViewer.tsx:612-617 — `const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") { event.stopPropagation(); onClose(); return; }`
- src/components/lms/ModuleViewer.tsx:749-756 — `<Button variant="ghost" size="icon" onClick={onClose} className="rounded-full hover:bg-destructive/10 hover:text-destructive transition-colors h-12 w-12">` com `<X className="h-6 w-6" />`
- Não há `useUnsavedChanges` em ModuleViewer.tsx (o hook existe em src/hooks/useUnsavedChanges.ts:10 e só protege beforeunload/refresh, não fechamento de modal).

NÃO CONFERE (é o cerne da proposta):
1. "sem checar se há respostas de quiz/etapa em andamento ... hoje tudo se perde" é FALSO. Cada resposta marcada já é persistida:
   - ModuleViewer.tsx:190-195 — `const handleAnswer = (answerIndex: number) => { const newAnswers = [...answers]; newAnswers[currentQuestion] = answerIndex; setAnswers(newAnswers); report(currentQuestion, newAnswers); }`
   - ModuleViewer.tsx:584-596 — `const handleProgress = useCallback((snapshot: ProgressSnapshot) => { saveResume(user?.id, { moduleId: module.id, contentType, position: snapshot.position, answers: snapshot.answers, checked: snapshot.checked, updatedAt: Date.now() }); }, ...)`
   - src/lib/playerResume.ts:34-37 (`resumeKey`, chave `lms:resume:v1:<userId>:<moduleId>`), :92-106 (`loadResume` com try/catch), :29 (`RESUME_TTL_MS = 30 * 24 * 60 * 60 * 1000`), :148-154 (`describeResume` → "Retomar do item X de Y").
2. "Retomar de onde parou ao reabrir" JÁ EXISTE na UI: ModuleViewer.tsx:759-783 — banner `role="status"` com `<Button size="sm" onClick={() => setResumeApplied(true)}>Retomar</Button>` e `Começar do início` (que chama `clearResume`); ModuleViewer.tsx:579-583 define `showResumeBanner`/`startAnswers`/`startChecked`; :682-684 injeta `initialPosition={startPosition} initialAnswers={startAnswers}` no QuizContent; :693-705 idem para flashcard/checklist.
3. A evidência citada na proposta é falsa: "grep em lms/ModuleViewer.tsx só acha onClose/onComplete" — ModuleViewer.tsx:16-24 importa `clearResume, describeResume, loadResume, safeResumePosition, saveResume` de `@/lib/playerResume`.
4. Já existe teste da camada: src/test/playerResume.simulation.test.ts.
5. ConfirmDialog já existe pronto (src/components/ConfirmDialog.tsx:48-86, sobre AlertDialog do Radix) e já é usado no mesmo arquivo chamador (src/components/trails/TrailModuleEditor.tsx:366).

Portanto o que falta é SÓ o diálogo de confirmação no ESC/X — não a persistência nem o "retomar". O dano real hoje: o colaborador que encosta no X sai sem aviso e precisa reabrir o módulo e clicar "Retomar"; nenhuma resposta é perdida.

### B16. Desativar 2FA e promover segredo de webhook: confirmacao com consequencia e protecao extra

`src/components/auth/TwoFactorSetup.tsx`

O lado 2FA confere literalmente: `src/components/auth/TwoFactorSetup.tsx:66-70` → `const handleDisable = () => { if (confirm("Tem certeza que deseja desativar a autenticação de dois fatores?")) { disable(); } }`, chamado pelo botão `variant="destructive"` em `:135-141`. O componente é alcançável em produção (`src/pages/Profile.tsx:232` e `src/pages/SecurityDashboard.tsx:146`).

O lado webhook NÃO confere. O `confirm` existe (`src/components/webhooks/EditWebhookDialog.tsx:107` → `if (!confirm("Promover novo secret? A assinatura antiga deixará de ser aceita.")) return;`), mas a proposta afirma que falta "mostrar o novo segredo com aviso e botão copiar" — isso já existe: `EditWebhookDialog.tsx:262-273` renderiza `<Input readOnly value={newSecretVisible} className="font-mono text-xs h-8" />` com `<Button ...><Copy/></Button>` e `toast.success("Copiado")`, e `startRotation` (`:91-93`) já faz `await navigator.clipboard.writeText(secret)` + `toast.success("Novo secret gerado e copiado — atualize seu endpoint antes de promover.")`. Além disso o texto proposto ("sistemas que usam o segredo atual deixam de ser aceitos agora") contradiz o modelo real: há janela de graça em que OS DOIS secrets valem (`:252-258`: "Rotação em andamento — ambos os secrets são aceitos até ...", header `X-Webhook-Signature-Next`). O que falta de fato é só o rótulo "só aparece uma vez" e a lista de integrações afetadas.

Já resolvido em outro lugar (b): (1) o diálogo com variantes existe pronto — `src/components/ConfirmDialog.tsx:14` `export type ConfirmVariant = "danger" | "warning" | "default"` sobre Radix `AlertDialog`, já usado em `src/components/admin/RolePermissionsManager.tsx`, `src/pages/Duels.tsx` etc.; (2) a reautenticação com senha + código 2FA de 6 dígitos existe inteira em `src/components/security/ReauthProvider.tsx:55` (`requireReauth(actionName, onSuccess)`), `:62-91` (`signInWithPassword`) e `:93-115` (`verifyToken` → "Código 2FA inválido"). Ela está MORTA: a única referência fora do arquivo é o reexport `src/components/security/index.ts:8`; nenhum `<ReauthProvider>` em `src/App.tsx` (providers em `:318-340`: `Providers`, `OnboardingTourProvider`, `ScrollRestorationProvider`) e nenhum `useReauth()` chamado em `src/`.

Impacto inflado (c): sim, no benefício de segurança. `src/services/twoFactorService.ts:175-187` desativa com UPDATE direto do browser (`supabase.from("user_two_factor").update({ is_enabled: false, totp_secret: "", backup_codes: [] }).eq("user_id", userId)`) e a RLS permite isso a qualquer sessão: `supabase/migrations/20261228140000_congela_rls_e_grants_producao.sql:1353` → `CREATE POLICY "Users can update their own 2FA settings" ON public.user_two_factor ... FOR UPDATE TO authenticated USING ((auth.uid() = user_id))`. Com a anon key pública (`VITE_*`), quem tem o celular emprestado desbloqueado faz o mesmo PATCH no REST sem passar pela UI — o gate de 6 dígitos no front não impede sequestro de conta, só erro acidental.

Quebra (d): nenhuma rota, atalho ou acessibilidade do Radix é afetada — `ConfirmDialog` é `AlertDialog` (foco preso, Esc, `AlertDialogCancel`), melhor que o `confirm()` nativo. Dois cuidados reais: (i) no webhook o AlertDialog ficaria aninhado dentro do `Dialog` do `EditWebhookDialog` (`:1-12` importa `Dialog`), empilhando portais/lock de `pointer-events` — testar Esc no diálogo interno; (ii) `ReauthProvider.handlePasswordVerify` usa `signInWithPassword`, que TROCA os tokens da sessão atual — aceitável para reauth, mas invalida o refresh token anterior.

### B17. Confirmar descarte ao fechar dialogos de formulario com dados (Esc, clique fora, Cancelar)

`src/components/ui/dialog.tsx`

As linhas citadas existem (confirmei todas), mas o diagnóstico está invertido em 6 dos 8 casos: esses diálogos NÃO perdem o state ao fechar — eles ficam sempre montados e o state sobrevive ao Esc/clique fora, reaparecendo igual na reabertura.

PERDA REAL (2 de 8):
1. `src/components/war/DepartmentWarConfigDialog.tsx:71-73` — `// Reabrir o diálogo sempre parte de um rascunho limpo.` / `useEffect(() => { if (open) setDraft(emptyWarDraft()); }, [open]);`. Formulário de 484 linhas, reabrir zera. É exatamente o exemplo prático da proposta — esse confere.
2. `src/components/trails/TrailModuleEditor.tsx:310-316` — `onOpenChange={(next) => { if (!next) { setEditing({ mode: "closed" }); setErrors({}); } }}`, e `editing` é a união que carrega o draft (`:57-58`), logo `mode:"closed"` descarta o rascunho. Confere.

SEM PERDA (6 de 8) — reset só acontece no sucesso do submit:
3. `src/components/shop-admin/RewardFormDialog.tsx` — `useState` inicializado uma única vez em `:57-70`, zero `useEffect`, e o componente é renderizado sempre montado em `src/components/shop-admin/RewardsManager.tsx:182-188`. Esc → reabrir mostra o mesmo texto digitado. (Efeito colateral: como não há resync com `editingReward`, editar uma 2ª recompensa mostra dados da 1ª — bug pré-existente separado.)
4. `src/components/prediction/CreateMarketDialog.tsx` — `setTitle("")/setDescription("")/setOptions(...)` só em `:90-93`, dentro do `handleSubmit` após sucesso; sempre montado em `src/pages/PredictionAdminPage.tsx:168`.
5. `src/components/admin/CreateApiKeyDialog.tsx` — `reset()` (`:34-38`) é chamado só no `onSuccess` (`:49-53`). Fechar no Esc preserva nome/descrição/permissões.
6. `src/components/wager/WagerBulkImportDialog.tsx` — `setReport(null); setFileName(null)` só em `:72-74` após import bem-sucedido. O relatório de CSV parseado NÃO some ao fechar; a afirmação da proposta é falsa.
7. `src/components/admin/SurveyCreator.tsx` — `setFormData({...})` só após `createSurvey` em `:78-80`.
8. `src/pages/Checkins.tsx` — `setNewCheckin({ employee_id: "", template_id: "", scheduled_at: "", notes: "" })` só em `handleCreateCheckin:57`.

JÁ RESOLVIDO EM OUTRO LUGAR (a proposta diz "Nenhum usa isDirty" — falso):
- `src/hooks/useUnsavedChanges.ts:10` já existe (`useUnsavedChanges(isDirty, message)` com `useBeforeUnload` + `beforeunload`) e `:45` `useFormDirtyState()` com `markDirty/markClean`; tem teste em `src/test/useUnsavedChanges.test.tsx`. Usado em `src/pages/Mentoria.tsx:796` (`useUnsavedChanges(hasUnsavedChanges)`), com o dirty calculado em `:790-796`. A grep da proposta ("isDirty") não pega esses nomes nem `src/components/wager/WagerMonthlyExposureCard.tsx:23`.
- `src/components/ConfirmDialog.tsx:49` já é um AlertDialog genérico de confirmação com `variant` danger/warning/default, `confirmText/cancelText`, `onConfirm/onCancel` — o `ConfirmDiscardDialog` novo é redundante.
- `src/components/admin/RolePermissionsManager.tsx:521-540` já implementa esse padrão: `<DialogTitle>Alterações não salvas</DialogTitle>` + "Você tem alterações não salvas. Deseja descartá-las e mudar para outra role?" + botão "Descartar e Mudar", com `pendingRoleSwitch` em `:127`. Existe implementação de referência no repo.

RADIX / ACESSIBILIDADE (não quebra nada): `src/components/ui/dialog.tsx:7` `const Dialog = DialogPrimitive.Root` e todos os chamadores passam `open` controlado, então interceptar `onOpenChange` e não baixar o `open` mantém o diálogo aberto — funciona. O botão X é `DialogPrimitive.Close` em `src/components/ui/dialog.tsx:46`, que também roteia por `onOpenChange`, logo um único guard cobre Esc + clique fora + X. O DismissableLayer do Radix já entrega o Esc só à camada do topo, então a borda "Esc dentro do AlertDialog não deve fechar o dialog de baixo" é de graça, não precisa de código. Nenhuma rota de `src/App.tsx` nem atalho é afetado.

ESCALA: há 81 ocorrências de `<Dialog open=` em `src/` — "8 diálogos" é um subconjunto arbitrário, e só 2 deles têm o problema descrito.

### B18. Tratar erro de rede/finalizacao do 2FA no login sem apagar o codigo nem mentir 'Codigo invalido'

`src/pages/Auth.tsx`

Os trechos literais existem (com linhas deslocadas ~10), mas a CADEIA CAUSAL da proposta está errada e o sintoma descrito é inalcançável pelo caminho que ela aponta.

1) Linhas: o signOut+2fa-verify está em `src/pages/Auth.tsx:162-164` (não 152-155): `await supabase.auth.signOut(); setPendingUserId(data.user.id); setView("2fa-verify");`. O `handle2FAVerify` é 199-218, com `const { error } = await signIn(email, password); if (error) { toast.error("Erro ao finalizar login"); return false; }` em 205-206 e o catch em 212-214 (`logger.apiError('2FA verification', err, 'Auth'); return false;`). Senha em state: `src/pages/Auth.tsx:34` `const [password, setPassword] = useState("");` — confere.

2) A premissa "erro de rede → 'Código inválido'" NÃO acontece na verificação do TOTP. `src/services/twoFactorService.ts:137-146`: `const { data, error } = await supabase.from("user_two_factor").select("totp_secret, backup_codes, is_enabled").eq("user_id", userId).single(); if (error || !data?.is_enabled) { return true; // 2FA not enabled, allow access }`. Qualquer erro (rede OU RLS) retorna **true**, não false. E como `Auth.tsx:162` faz signOut ANTES, essa SELECT roda como anon contra políticas `TO authenticated`: `supabase/migrations/20261228140000_congela_rls_e_grants_producao.sql:1354` `CREATE POLICY "Users can view their own 2FA settings" ON public.user_two_factor AS PERMISSIVE FOR SELECT TO authenticated USING ((auth.uid() = user_id));`. Resultado real hoje: o desafio 2FA aceita qualquer código de 6 dígitos (bypass), não acusa "Código inválido" por rede.

3) Único ramo que ainda produz `false` com código correto é o `signIn` falhando (205-206) — e aí o usuário JÁ recebe duas mensagens corretas de rede, não só a mentira: `Auth.tsx:206` `toast.error("Erro ao finalizar login")` e `src/hooks/useAuth.tsx:64` `showMessage(error.message, "error", "Falha na Autenticação");` (renderizado por `src/components/GlobalMessageProvider.tsx:30`). O defeito real é a terceira mensagem contraditória + o campo zerado, não falta de informação.

4) A proposta ignora o segundo ramo que repete a mensagem: `src/components/auth/TwoFactorVerify.tsx:33-46` `onChange={handleCodeComplete}` com auto-submit `setTimeout(... onVerify(value).then((success) => { if (!success) { setError("Código inválido. Tente novamente."); setCode(""); } }), 100)`. O trecho citado como 24-27 é 24-30. Qualquer correção tem de cobrir os dois.

5) Benefício "menos bloqueio por tentativas falsas" é falso: `logFailedAttempt`/`useLoginLockout` só é chamado em `Auth.tsx:152` (`const lr = await logFailedAttempt(error.message);`), dentro de `handleSubmit`; `handle2FAVerify` nunca registra tentativa, logo código 2FA errado não bloqueia conta.

6) Nada quebra do lado de rotas/atalhos/Radix: `TwoFactorVerify` é um `Card` (não Dialog/Radix) com consumidor único via `src/components/auth/AuthFormContent.tsx`; `src/components/security/ReauthProvider.tsx:97-110` tem UI própria (`verifyToken({ userId, token })`) e não usa esse componente. Mas "mover a senha para ref" QUEBRA o input controlado: `src/components/auth/AuthFormContent.tsx:115-116` `value={password} onChange={(e) => { setPassword(e.target.value); ... }}`.

7) Acessibilidade citada (WCAG 3.3.1) já está furada e a proposta não trata: `TwoFactorVerify.tsx:78-80` `{error && (<p className="text-sm text-destructive text-center">{error}</p>)}` — sem `role="alert"`/`aria-live`, ao contrário do padrão usado em `AuthFormContent.tsx:133` (`role="alert"`). Não existe teste de Auth/2FA em `src/test/`.

### B19. Nao fechar nem limpar o formulario de 1:1 antes de a gravacao dar certo, e resetar respostas ao trocar de check-in

`src/pages/Checkins.tsx`

A mecânica confere, a premissa de dano não. Confere: src/pages/Checkins.tsx:62-65 `const handleCompleteCheckin = () => { if (!selectedCheckin) return; completeCheckin({ id: selectedCheckin.id, responses, moodRating }); setSelectedCheckin(null); setResponses({}); setMoodRating(3); };` e src/hooks/useCheckins.ts:69 `completeCheckin: completeCheckinMutation.mutate` (fire-and-forget; erro só vira toast em useCheckins.ts:42-44 `onError: () => { toast({ title: "Erro ao concluir check-in", variant: "destructive" }); }`). Não confere: o estado descrito ("respostas preenchidas que somem", "respostas de um 1:1 podem aparecer em outro") não existe — `setResponses` aparece apenas em Checkins.tsx:46 (declaração) e :65 (reset), nenhum input do diálogo escreve nele, e as perguntas do template nunca são renderizadas no detalhe (só contadas em :123 `{t.questions?.length || 0} perguntas`). Portanto `responses` é sempre `{}`: o fechamento antecipado perde apenas um toque de emoji de humor (:142), não notas. O vazamento entre check-ins existe só para `moodRating` (:47 + :129 `onOpenChange={() => setSelectedCheckin(null)}` sem reset). Impacto rebaixado de alto para baixo porque não há texto em risco; esforço S mantido (duas linhas + expor `isCompleting` em useCheckins.ts, que hoje só devolve `isCreating` em :72).

### B20. Parar de esconder falha de carregamento de rota apos deploy (chunk/import dinamico)

`src/main.tsx`

As linhas citadas existem, mas a premissa operacional ("hoje isso é invisível no Sentry" porque o ignoreErrors engole o erro) é falsa — não há Sentry em produção.

CONFERE (lido agora):
- `src/main.tsx:54` `      "Failed to fetch",` e `:55` `      /Loading chunk \d+ failed/,` (dentro de `ignoreErrors:` iniciado em `:47`). O match de `ignoreErrors` é por substring, então "Failed to fetch dynamically imported module: ..." seria capturado por `:54` — a observação do autor sobre o regex de webpack (`:55`) não casar com o texto do Vite está correta.
- Todas as páginas são lazy: `src/App.tsx:15` `import { lazy, Suspense } from "react";`, `:30` `const Profile = lazy(() => import("./pages/Profile"));` (segue até ~:120).
- `grep -rn "preloadError|dynamically imported|lazyWithRetry" src index.html vite.config.ts` → único hit é `src/main.tsx:55`; não existe handler.
- `vite.config.ts:15` `      registerType: "autoUpdate",`.
- O 404 é real (não HTML 200): `vercel.json:3` `"rewrites": [{ "source": "/((?!assets/).*)", "destination": "/index.html" }]` — `/assets/*` não é reescrito.

NÃO CONFERE (mata itens 2 e 3 da proposta):
- `src/main.tsx:19` `if (SENTRY_DSN) {` e `:15` `const SENTRY_DSN = import.meta.env.VITE_SENTRY_DSN as string | undefined;`. Consultei o Vercel agora (`mcp__Vercel__filter_project_envs`, projeto task-gifts-v2 / team juca1): as 23 variáveis são VITE_DEPLOYED_EDGE_FUNCTIONS, VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, VITE_SUPABASE_PUBLISHABLE_KEY, VITE_BITRIX_WEBHOOK_URL, VITE_APP_NAME, VITE_APP_ENV, VITE_ENABLE_ANALYTICS, VITE_ENABLE_DEBUG + POSTGRES_*/SUPABASE_*/NEXT_PUBLIC_*. **Nenhuma VITE_SENTRY_DSN**, em production nem preview. Logo o `if` é falso em produção: o Sentry nunca inicializa e o `ignoreErrors` de `:47-57` é configuração morta. Remover os dois padrões não muda nada em produção.
- Não existe destino para o evento: `grep -rn "export const track|export function track|function track("` em `src/` → vazio. O único canal é `src/services/loggingService.ts:67-80`, que faz `console.error` + array em memória (`:19` `private logs: LogEntry[] = [];`) e tem o comentário `:79` `// In production, you could send errors to an external service here`. O KPI "chunk_load_failed por 1000 navegações" não tem onde pousar.

PARCIALMENTE RESOLVIDO EM OUTRO LUGAR:
- Não há tela branca: `src/components/GlobalErrorBoundary.tsx:7-44` já renderiza "Ops! Algo deu errado" com "Tentar novamente" (`resetErrorBoundary`) e "Ir para início" (`navigate("/")`). O que falta é mensagem específica, não recuperação.
- O SW mitiga a janela: `vite.config.ts:91` `globPatterns: ["**/*.{js,css,html,ico,png,svg,woff2}"]` + `:90` `maximumFileSizeToCacheInBytes: 4 * 1024 * 1024` precacheiam os chunks da versão em uso, e `registerType: "autoUpdate"` (`:15`) com `injectRegister` default faz o script gerado recarregar a página quando o novo SW assume. O chunk antigo costuma vir do cache do SW, não da rede. A janela de falha real é aba com SW inativo/primeiro acesso, chunk acima de 4 MiB fora do precache, cache limpo, ou navegação antes da ativação — bem menor que "qualquer deploy com aba aberta".
- Não existe aviso de nova versão: `grep -rn "virtual:pwa-register|useRegisterSW|onNeedRefresh"` em `src/` → vazio (só `src/components/PWAInstallPrompt.tsx`, que é instalação, não atualização).

### B21. Regras LGPD para a telemetria: pseudonimo, retencao, RLS e aviso no app

`supabase/migrations (nova, ux_events)`

Duas das tres afirmacoes de estado atual estao desatualizadas, e uma coisa que a proposta quer criar ja existe como padrao da casa.

CONFERE: Sentry restritivo — src/main.tsx:34-36 `dataCollection: {` / `userInfo: false,` / `cookies: false,`; teste src/test/sentryPrivacy.test.ts:7-12 (`expect.objectContaining({ userInfo: false, cookies: false, httpBodies: [] ... })`). E `user_id` em claro: supabase/migrations/20260323120633_269712f4-aec2-4211-877d-cfbab217dd68.sql:14 `user_id UUID,` e src/pages/AdminTelemetria.tsx:37 `user_id: string | null;` (a proposta citou :30, e :37).

NAO CONFERE 1 — "INSERT liberado a authenticated (migration 20260323120633:30-31)": essa policy foi derrubada. supabase/migrations/20260711153125_3080af6a-d23d-4b9b-ba1f-02dba6d44dd4.sql:3-8 `DROP POLICY IF EXISTS "Authenticated users can insert telemetry" ON public.query_telemetry;` / `CREATE POLICY "Users can insert their own telemetry" ... WITH CHECK (user_id IS NULL OR user_id = auth.uid());` e recriada em 20261228140000_congela_rls_e_grants_producao.sql:1208. Ou seja, o item (3) da proposta ("INSERT so do proprio usuario") ja e o estado de hoje na tabela existente.

NAO CONFERE 2 — "nao ha politica de retencao para telemetria": existe e roda diariamente. supabase/migrations/20261228120000_cron_jobs_e_leaderboard_cache.sql:133 `PERFORM cron.schedule('cleanup-query-telemetry', '0 1 * * *', 'DELETE FROM public.query_telemetry WHERE created_at < now() - interval ''30 days''');`. O padrao da casa e 30 dias (webhook_delivery_logs usa 90, linha 142). Pedir 90 dias para `ux_events` e afrouxar o padrao, nao criar um.

JA RESOLVIDO em outro lugar: SELECT so admin (20261228140000:1207 `USING (has_role(auth.uid(), 'admin'::app_role))`), REVOKE de UPDATE/DELETE para authenticated (20260728190509:1, inclui `REVOKE UPDATE ON public.query_telemetry FROM authenticated`), e kill-switch de nome ja declarado: .env.example:18 `VITE_ENABLE_ANALYTICS=true` — sem nenhuma leitura em src/ (docs/estado/06-integracoes.md:123 "Zero ocorrências"), confirmado por grep agora.

IMPACTO INFLADO: `grep -rln "ux_events"` retorna zero em todo o repo — nada emite esses eventos hoje, nem existe a tabela. E a propria telemetria existente nao tem produtor: `query_telemetry` so aparece em leitura (src/pages/AdminTelemetria.tsx:146 e :171, `.from("query_telemetry" as any)`), nenhum INSERT em src/ nem em supabase/functions/. Logo nao ha risco juridico corrente a mitigar: e pre-requisito de um plano que ainda nao existe, com RLS e retencao em grande parte copiaveis de duas migrations ja no repo.

NAO QUEBRA nada existente: nao toca rota (src/App.tsx), atalho (useKeyboardShortcuts) nem a11y do Radix. Mas o aviso "em Perfil" nao tem onde entrar: src/pages/Profile.tsx nao tem secao nem aba de privacidade (grep por `TabsTrigger|Privacidade|privac` em Profile.tsx: zero linhas), e so existe a rota `/profile` (src/App.tsx:231).

### B22. Adicionar projeto mobile ao Playwright (colaborador no celular)

`playwright.config.ts`

Confere: playwright.config.ts:14-19 tem exatamente `projects: [ { name: 'chromium', use: { ...devices['Desktop Chrome'] } } ]` — só desktop. App.tsx:189-197 `function MobileGlobalComponents()` com `hideBottomNav = location.pathname === "/auth" || ... "/forgot-password" || ... "/reset-password"` (193-195) e `if (!isMobile) return null;` (197); montado global em App.tsx:333 `<MobileGlobalComponents />`. useSwipeNavigation está em App.tsx:212 (`ScrollRestorationProvider`, linha 212, não 212 dentro de AnimatedRoutes). Gate do CI confere: .github/workflows/ci.yml:137-138 `- name: E2E Gate (rotas publicas e guardas de auth)` / `run: bun playwright test tests/e2e/smoke.spec.ts tests/auth-flow.spec.ts`.

NÃO confere 1 — "grep viewport/Pixel/iPhone = vazio: nada disso e testado" é falso. tests/e2e/smoke.spec.ts:68-74 já roda DENTRO do gate bloqueante: `test('responsividade mobile no /auth', async ({ page }) => { await page.setViewportSize({ width: 390, height: 844 }); ... expect(box?.width).toBeGreaterThan(200); })`. O grep da proposta é case-sensitive e perdeu `setViewportSize` (V maiúsculo) — eu reproduzi o erro e confirmei com `grep -i`.

NÃO confere 2 — os asserts propostos são inexecutáveis no gate. src/components/rbac/ProtectedRoute.tsx:64-66: `if (!user) { const currentPath = ...; return <Navigate to={`${redirectTo}?redirect=${encodeURIComponent(currentPath)}`} replace />; }` com `redirectTo = "/auth"` (linha 48). Os 4 itens do menu inferior (src/components/mobile/MobileBottomNav.tsx:15-20: "/", /goals, /leagues, /trails) são todos ProtectedRoute (App.tsx:223, 272, 280, 237). Deslogado → tudo cai em /auth → `hideBottomNav` true → MobileBottomNav nunca aparece. O gate não tem credenciais: E2E_EMAIL/E2E_PASSWORD só existem no job não-bloqueante (ci.yml:144-146, `continue-on-error: true`). Logo "bottom nav visivel" e "item 'Trilhas' navega" não rodam onde a proposta diz.

NÃO confere 3 — o assert de 44x44 não pega nada hoje: MobileBottomNav.tsx:194 `"w-[58px] h-[50px] rounded-xl"`, ou seja 58x50 px, já acima de 44. E a referência está errada: WCAG 2.2 SC 2.5.8 exige 24x24 CSS px (AA); 44x44 é SC 2.5.5 Enhanced (AAA)/Apple HIG, e Material é 48dp.

Quebraria algo: sim. `bun playwright test <arquivos>` sem `--project` roda TODOS os projetos, então ci.yml:138 passaria a executar smoke.spec.ts + auth-flow.spec.ts duas vezes (desktop + mobile), com `workers: 1` e `retries: 2` no CI (playwright.config.ts:7-8) — o gate dobra, violando o próprio aceite "<60 s". E tests/auth-flow.spec.ts:18 (`page.locator('h1, h2').filter({ hasText: 'Task Gifts' })`) nunca foi verificado em 412 px. Nada de rota, atalho ou Radix é afetado.

Devices conferidos no @playwright/test ^1.65.1 instalado (package.json:108): `devices['Pixel 7']` = viewport 412x839, isMobile/hasTouch true → passa o breakpoint 768 de src/hooks/use-mobile.tsx:3,15, então a emulação de fato ativa a árvore mobile. `devices['iPhone 14']` existe, defaultBrowserType webkit.

### B23. Playwright autenticado por perfil (storageState) com asserts de Voltar e redirect

`tests/e2e/happy-paths.spec.ts`

CONFERE (lido agora): tests/e2e/happy-paths.spec.ts:79 e :109 têm literalmente `test.skip(!HAS_CREDENTIALS, 'Sem conta de teste dedicada (E2E_EMAIL/E2E_PASSWORD)');`; :18 `test.use({ trace: HAS_CREDENTIALS ? 'off' : 'on-first-retry' });`; testes 2-5 (:91-105) só chamam `assertProtectedRoute` que faz `await page.waitForURL(/\/auth/)` sem olhar o query param. Só 1 conta: .github/workflows/ci.yml:144-145 `E2E_EMAIL: ${{ secrets.E2E_EMAIL }}` / `E2E_PASSWORD`. src/components/rbac/ProtectedRoute.tsx:65-66 `const currentPath = window.location.pathname + window.location.search;` + `<Navigate to={`${redirectTo}?redirect=${encodeURIComponent(currentPath)}`} replace />`. src/pages/Auth.tsx:107-108 `const redirect = new URLSearchParams(window.location.search).get("redirect") || "/";` + `navigate(redirect, { replace: true });` (a proposta cita :107 para o navigate; é :108). `.gitignore` de fato não ignora `playwright/.auth` nem `test-results/` (li o arquivo inteiro). Rotas existem: src/App.tsx:290 `/admin/telemetria` com `requiredRole="admin"`, :237-238 `/trails` e `/trails/:id`.

NÃO CONFERE 1 (o que derruba o estado_atual): "Nenhum teste cobre RBAC visual (ProtectedRoute com requiredRole)" é falso. src/tests/unit/access.test.tsx:49-63 `it('should show access denied if RBAC check fails', ...)` renderiza `<ProtectedRoute requiredRole="admin">` e assere `expect(screen.getByText('Acesso Negado')).toBeInTheDocument();` + conteúdo ausente; :19-32 cobre o caso deslogado. O texto e o botão que a proposta quer verificar no spec (2) estão em ProtectedRoute.tsx:112 `<h1 ...>Acesso Negado</h1>` e :117-122 `<Link to="/">Voltar ao Dashboard</Link>` — já existem e já têm teste.

NÃO CONFERE 2 (borda errada): "IpAccessGuard em Providers.tsx pode bloquear CI". src/components/IpAccessGuard.tsx:29-33 `if (!isFunctionDeployed("verify-ip")) { setIsAllowed(true); ... return; }`, src/lib/edgeAvailability.ts:57-58 `if (allowlist.size === 0) return false;`, e ci.yml:22 `VITE_DEPLOYED_EDGE_FUNCTIONS: ${{ secrets.VITE_DEPLOYED_EDGE_FUNCTIONS || '' }}`. Em PR a allowlist é vazia → o guard libera sem rede; e nos erros ele é fail-open (:47 e :58). Mesmo padrão em Auth.tsx:50-52. Logo não há exceção de IP a documentar. O risco real é 2FA: Auth.tsx:160-164 `const is2FA = await twoFactorService.isTwoFactorEnabled(data.user.id); if (is2FA) { ... setView("2fa-verify") }` — conta de teste com 2FA ligado trava o storageState.

PARCIALMENTE JÁ COBERTO: spec (5) 404 já existe em tests/e2e/smoke.spec.ts:48-53 (`'404 renderiza NotFound'`, anônimo) e os dois botões estão em src/pages/NotFound.tsx:63-76 (`Ir para o Dashboard` / `Voltar`); a variante autenticada agrega quase nada. Spec (3) rolagem: src/hooks/useNavigationHelpers.ts:34-62 `useScrollRestoration` já existe e está montado em src/App.tsx:210-211 e PageShell.tsx:64 — mas é `useRef<Map>` em memória restaurando dentro de um único `requestAnimationFrame` (:56-58), o que é assert frágil em lista carregada por query.

IMPACTO INFLADO: o passo que rodaria essa suíte é ci.yml:140-142 `E2E Nao-Bloqueante (happy paths...)` com `continue-on-error: true` — falha não derruba o check obrigatório `quality`. Como está proposto, os testes não "protegem" nada no merge; torná-los bloqueantes é mexer em workflow, que por AGENTS.md é PR para o dono, não merge do agente.

### B24. Montar busca global e sino de notificacoes no shell de todas as telas

`src/components/navigation/PageShell.tsx`

A contagem de montagens confere, mas a conclusão sobre o atalho não. Confere: GlobalSearch só em src/components/dashboard/DashboardHeader.tsx:200 (`<GlobalSearch />`) e src/components/MobileDrawer.tsx:239 (`<GlobalSearch`); NotificationCenter só em DashboardHeader.tsx:123 e :202; DashboardHeader só em src/pages/Index.tsx:169 (`<DashboardHeader onMenuClick={handleMenuClick} />`) e no barrel src/components/dashboard/index.ts:1; o listener do GlobalSearch existe em src/components/GlobalSearch.tsx:58 (`if (e.key === "k" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); setOpen((o) => !o); }`).

NÃO confere o fato que sustenta a proposta ("o Ctrl+K só existe em '/'"). Existe um segundo componente, global: src/App.tsx:329 `<CommandPalette />`, montado FORA de `<AnimatedRoutes />` (dentro de Suspense, linhas 324-334), e src/components/CommandPalette.tsx:66-74 tem `const down = (e: KeyboardEvent) => { if (e.key === "k" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); setOpen((open) => !open); } }; document.addEventListener("keydown", down);` com deps `[]`. Ou seja, Ctrl+K abre um CommandDialog em QUALQUER rota hoje, inclusive /loja (src/App.tsx:244 `<Route path="/loja" ...>`), e esse palette navega para /quiz (CommandPalette.tsx:116), /loja, /trails, /profile etc. O cenário do "exemplo_pratico" já funciona. Há ainda src/components/ui/command-trigger.tsx (FloatingCommandHint, montado em App.tsx:330) que anuncia globalmente "Pressione Ctrl+K para busca rápida" e dispara o mesmo evento.

Consequência: o critério de aceite da proposta já passa por outro caminho, e o único item que falha hoje ("em /auth não aparece") falha porque o CommandPalette global não tem guarda de pathname — fix de uma linha, não um shell novo.

Também já resolvido em outro lugar: navegação por teclado global existe em src/hooks/useKeyboardShortcuts.ts:28-40 (G+h, G+l para /loja, G+t, G+p...) via src/components/KeyboardShortcutsHelp.tsx montado em App.tsx:328; e no mobile todo PageShell já renderiza src/components/MobileHeader.tsx (PageShell.tsx:85) com menu→MobileDrawer (que contém a busca) e um sino em MobileHeader.tsx:81-92 — porém falso: `onClick={() => navigate("/profile")}` com badge fixa.

Risco que a proposta criaria: montar o topbar no PageShell duplicaria GlobalSearch/NotificationCenter em Index.tsx (usa PageShell e DashboardHeader) e em Profile.tsx (usa PageShell e MobilePageLayout), e o PageShell cobre 60 de 87 páginas de src/pages (16 usam MobilePageLayout), logo não é o ponto único. O conflito de listener já é real hoje em "/": CommandPalette + GlobalSearch abrem dois CommandDialog (dois focus traps Radix) com um único Ctrl+K — e não "se anulam", pois o estado `open` é independente em cada um.

Impacto rebaixado para baixo: o ganho restante é o sino real fora de "/" e a busca de dados (trilhas/quests/pessoas, GlobalSearch.tsx:113-115) fora do dashboard. Esforço S: remover o listener de GlobalSearch.tsx:56-65, guardar o pathname no CommandPalette e colocar o NotificationCenter no header do PageShell (PageShell.tsx:122-127) / em MobileHeader.tsx:81-92.

### B25. Proteger rascunho em modais e formularios (aviso ao fechar com dado digitado)

`src/components/ui/dialog.tsx`

O campo "estado_atual" confere linha por linha, mas a PREMISSA do problema já está resolvida justamente no modal que a proposta usa como exemplo e critério de aceite.

CONFERE (lido agora):
- src/components/ui/dialog.tsx:30-52 — `DialogContent` só repassa `{...props}`: "const DialogContent = React.forwardRef<...>(({ className, children, ...props }, ref) => (" e `<DialogPrimitive.Content ref={ref} className={cn(...)} {...props}>`; o X é `<DialogPrimitive.Close className="absolute right-4 top-4 ...">` (dialog.tsx:45). Grep de `onInteractOutside|onEscapeKeyDown|onPointerDownOutside` em src/ retorna 0 ocorrências — não há guarda em lugar nenhum.
- src/hooks/useUnsavedChanges.ts:10-40 existe com `useBeforeUnload` + listener nativo `window.addEventListener("beforeunload", handler)`, e só é usado em src/pages/Mentoria.tsx:796 (`useUnsavedChanges(hasUnsavedChanges)`) + src/test/useUnsavedChanges.test.tsx. Ele guarda fechar aba/refresh, não Esc em modal — a proposta está certa nisso.
- src/pages/Duels.tsx:84-86 `<Dialog open={dialogOpen} onOpenChange={setDialogOpen}>` … `{user && <CreateDuelDialog userId={user.id} onClose={() => setDialogOpen(false)} />}` sem guarda.
- src/pages/ManagerDashboard.tsx:214 `<Dialog open={kudosOpen} onOpenChange={setKudosOpen}>` com `<Textarea placeholder="Mensagem de reconhecimento..." value={kudosMessage} ...>` (linha 240), sem guarda.
- src/pages/Feedback.tsx:158 e src/pages/Goals.tsx:137 idem, sem guarda.

NÃO CONFERE (mata o exemplo e o aceite):
- src/pages/ManagerDashboard.tsx:139-141 declara `const [kudosMessage, setKudosMessage] = useState("")` no nível da PÁGINA, e só limpa no sucesso do envio (linha 152: `{ onSuccess: () => { setKudosOpen(false); setKudosTarget(""); setKudosBadge(""); setKudosMessage(""); } }`). Fechar com Esc não desmonta a página → o texto NÃO se perde e reabrir o modal já mostra os 400 caracteres. O "exemplo_pratico" ("hoje perde o texto") e o "aceite" ("ao reabrir o texto volta") já passam hoje nesse modal.
- Mesmo padrão em src/pages/Goals.tsx:33 (`const [newGoal, setNewGoal] = useState({ title: "", ... })`, resetado só no submit, linha 43) e src/pages/Feedback.tsx:35/42-43 (`setStrengths("")` roda ao ABRIR, não ao fechar). Ou seja, 3 dos 4 modais citados já preservam o dado.
- Perda real só onde o estado mora DENTRO do DialogContent (desmonta ao fechar): src/components/PeerRecognition.tsx:112 `<DialogContent><GiveKudosForm onSuccess={() => setDialogOpen(false)} /></DialogContent>` com `const [message, setMessage] = useState("")` em PeerRecognition.tsx:32, e src/components/duels/CreateDuelDialog.tsx:14-16 (`selectedOpponent`, `message`, `duration`).

DOIS ERROS TÉCNICOS DUROS na proposta:
1. `useBlocker` não funciona neste app: node_modules/react-router/dist/development/chunk-6KYCQHYJ.mjs:6543-6545 — "function useBlocker(shouldBlock) { let { router, basename } = useDataRouterContext("useBlocker"); let state = useDataRouterState(...)" e useDataRouterContext (mesmo arquivo:6457-6461) faz `invariant(ctx, ...)`. src/App.tsx:2 e :319 usam `<BrowserRouter>` (não data router) → invariant/throw em runtime. react-router-dom instalado é 7.18.6 (node_modules/react-router-dom/package.json), não v6.
2. `useDirtyDialog(form.formState.isDirty)` não tem base: `useForm` aparece só em src/pages/ForgotPassword.tsx:34 e src/pages/ResetPassword.tsx:61 — nenhum dos 4 modais usa react-hook-form; todos usam useState puro.

NÃO QUEBRA (checado): useKeyboardShortcuts.ts:69-77 já sai cedo quando `target.tagName === "INPUT" || target.tagName === "TEXTAREA"`, e o branch de Escape (:90-93) só fecha o overlay de ajuda — sem conflito. ConfirmDialog (src/components/ConfirmDialog.tsx:1-10) é AlertDialog do Radix, logo o confirm aninhado é viável, mas empilha dois modais Radix (focus trap + scroll lock).

RISCO DE BLAST RADIUS: `<Dialog ` aparece em 71 arquivos de src/; mexer no primitivo ui/dialog.tsx:36 muda comportamento de todos, inclusive dialogs com Select/Combobox dentro que dependem do onInteractOutside padrão do Radix. Contra "diff mínimo, zero churn" do AGENTS.md.


## Anexo C — cobertura da auditoria

O que cada designer leu de fato, nas palavras dele. Serve para saber onde o plano é raso.

**Botão Voltar e controle de fluxo** — Li (leitura direta, com linhas): App.tsx (rotas 223-311, ScrollRestorationProvider 210-214, AnimatedRoutes 216-221, BrowserRouter 319), PageShell, DesktopBackButton, MobileBackButton, PageTransition, GlobalBreadcrumbs (routeConfig 46-101 e ramo dinamico), useNavigationHelpers, useSwipeBack, useSwipeNavigation, useViewTransition, useUnsavedChanges, useKeyboardShortcuts, MobileHeader, MobilePageLayout, MobileBottomNav (1-80), NotFound, ProtectedRoute, Auth.tsx (trechos 100-110/160-210), ModuleViewer (a11y, ESC, header), TrailDetail (viewer, completar, 160-215), Shop.tsx (compra e Dialog), QuestBuilder (save/header), Mentoria (useUnsavedChanges), WebhookSubscriptionNew/Detail, SalesCampaignDetail, BurnRate, Runbook, ForgotPassword, SeasonalEventDetail (trechos), AdminPanel (tabs), trechos de GlobalSearch, NotificationCenter, MobileDrawer, ui/dialog e SkipLinks. Nao li por inteiro: Index.tsx, Profile, Leagues, Attendance, ui/drawer, sheet, TrailModuleEditor, accessibility.css, docs/agentes. HEAD medido = b214547 (nao 6bde6fc). NAO VERIFICADO: comportamento real em dispositivo (Android/iOS), pois nao rodei app nem testes; react-router-dom declarado ^7.18.6 em package.json:98, versao instalada nao conferida.

**Histórico de navegação e breadcrumbs** — Li de fato: src/App.tsx (rotas 218-343, ScrollRestorationProvider 210-214, BrowserRouter 328), hooks/useNavigationHelpers.ts e useSwipeNavigation.ts (inteiros), hooks/useUnsavedChanges.ts, navigation/{PageShell,PageTransition,GlobalBreadcrumbs,MobileBackButton,DesktopBackButton}.tsx, rbac/ProtectedRoute.tsx, pages/Auth.tsx (trechos 95-110, 160-230), NotificationCenter.tsx (170-215), GlobalSearch.tsx (60-90), mobile/MobileBottomNav.tsx (1-80), sidebar/SidebarNavGroup.tsx (grep), NotFound.tsx, TrailDetail.tsx (116-216, 520-535), AdminPanel.tsx (76-135), Shop.tsx (30-47, 120-160), AuditLogs.tsx (20-48), Index.tsx:167, SEOHead.tsx:55-70, ActionPlans/IncidentMetrics (useSearchParams), lib/notificationUrl.ts (1-30), index.html. Grep em src para useSearchParams, useBlocker, document.title, SEOHead. NAO li: ModuleViewer.tsx por dentro, Leagues/SocialFeed/Profile em detalhe, MobileHeader, TourSpotlight, CommandPalette. Nada executado em runtime: os comportamentos de corrida (Auth x Navigate) sao inferidos do codigo e marcados como tal.

**Feedback visual de transição e carregamento** — Li de fato: src/App.tsx inteiro (lazy, PageLoader, AnimatedRoutes, Suspense), navigation/{TopLoadingBar,PageTransition,PageShell}.tsx, components/PageTransition.tsx (cabecalho), rbac/ProtectedRoute.tsx, GlobalErrorBoundary.tsx, Providers.tsx, main.tsx, index.html, vite.config.ts (PWA/workbox), ui/{button,skeleton,sonner,dialog,sheet}.tsx (trechos), mobile/PullToRefresh.tsx, OfflineIndicator.tsx, hooks use-mobile.tsx, useNavigationHelpers.ts, useShop.ts, useKudos.ts, useAttendance.ts, pages Shop/Profile/Duels/Index/Attendance (trechos), shop/RewardCard.tsx, index.css e accessibility.css (reduced-motion). Greps globais: onMutate, placeholderData, MotionConfig, useTransition, prefetch (todos com 0 resultados). NAO li: AppSidebar/sidebar/*, MobileDrawer, MobilePageLayout, GlobalSearch, TourSpotlight, Auth.tsx completo, nem rodei nada em runtime; onde a ordem de efeitos e runtime esta marcado NAO VERIFICADO.

**Consistência e padrões de UI** — Li de fato: src/components/navigation/PageShell.tsx (inteiro), ui/{dialog,sheet,toast,sonner,button,empty-state}.tsx, hooks/use-toast.ts (cabecalho), Providers.tsx, MobileHeader.tsx, mobile/MobilePageLayout.tsx, navigation/{MobileBackButton,DesktopBackButton,PageTransition,GlobalBreadcrumbs}.tsx, trechos de AdminPanel/ManagerDashboard/Attendance/Shop/Leagues/Index (cabecalhos e rodapes de dialog), GlobalSearch (quickActions), AppSidebar/MobileDrawer/CommandPalette (labels), NotFound, accessibility.css, index.css (tokens), GoalsManager, UndoToast. Contagens vieram de grep em src/ (linhas, nao ocorrencias reais quando a tag quebra em varias linhas; indicado onde importa). NAO li integralmente: Auth.tsx, ModuleViewer, TourSpotlight, SkipLinks, useKeyboardShortcuts, useSwipeNavigation, NotificationCenter (so aria-label), PullToRefresh; nao rodei app, build nem testes. Dark mode e efeito real dos sons foram inferidos do codigo, NAO VERIFICADOS em runtime.

**Hierarquia visual e contraste** — Li: AGENTS.md; src/index.css (tokens light 75-97 e dark 110-132, foco 176-215); src/styles/accessibility.css inteiro; ui/button.tsx, input.tsx, badge.tsx, progress.tsx, switch.tsx, checkbox.tsx, tabs.tsx, sonner.tsx; navigation/PageShell.tsx (1-140); pages/Index.tsx (38-215); dashboard/DashboardLeftColumn.tsx (greps de composicao); StatsGrid.tsx (QuickActions 396-450); shop/RewardCard.tsx (120-185); DailyQuests.tsx (95-150); NotificationCenter.tsx (80-142); AutoChallengesWidget.tsx; MobileBottomNav.tsx (greps); OfflineIndicator.tsx; hooks/useTheme.tsx; BIChartComponents.tsx; greps de contagem em src/. Calculei razoes WCAG (luminancia relativa) em script Python para todos os tokens citados. NAO li: AppSidebar, MobileDrawer completo, GlobalSearch, TourSpotlight, AdminPanel, ManagerDashboard, Leagues, Profile, Attendance. Nao rodei build, testes nem navegador: nada foi verificado em runtime.

**Feedback de ação, confirmação e reversão** — Li de fato (trechos, nao arquivos inteiros): src/components/ConfirmDialog.tsx, UndoToast.tsx, hooks/useUnsavedChanges.ts, pages/Shop.tsx (44-75, 195, 225-265), services/shopService.ts (125-200), hooks/useShop.ts (52-68), hooks/usePurchaseGovernance.ts, shop-admin/PurchaseGovernanceDialog.tsx, pages/Duels.tsx, PeerRecognition.tsx, hooks/useKudos.ts, auction/BidDialog.tsx, pages/Attendance.tsx, Auth.tsx (toasts), Providers.tsx, NotificationCenter.tsx, MobileDrawer.tsx, lms/ModuleViewer.tsx, App.tsx (BrowserRouter) e ~25 componentes com window.confirm ou delete sem confirmacao (linhas citadas em cada proposta). Nao li a fundo: LuckyWheelPage alem das linhas de toast, trilhas/TrailDetail, wager, edge functions, e o corpo completo de PurchaseHistory. Grep de contagem: 94 toast.error com message cru, 19 arquivos usam use-toast e 149 usam sonner.

**Acessibilidade e inclusão na navegação** — Li (com numeros de linha) src/App.tsx (AnimatedRoutes, SkipLinks, swipe, NotFound), navigation/{PageShell,PageTransition,TopLoadingBar,DesktopBackButton,GlobalBreadcrumbs}, AppSidebar + sidebar/SidebarNavGroup, mobile/{MobileBottomNav,NetworkStatusBar,PullToRefresh,MobileHidingHeader}, MobileDrawer, MobileHeader, hooks (useSwipeNavigation, useNavigationHelpers, useKeyboardShortcuts, useReducedMotion), GlobalSearch, CommandPalette, NotificationCenter, accessibility/{SkipLinks,AccessibilityProvider,FocusTrap} + styles/accessibility.css, ui/{dialog,sheet,progress,button,sonner}, TourSpotlight, OfflineIndicator, KeyboardShortcutsHelp, Providers, DashboardHeader, NotFound, Index (trechos), Shop (dialogo de resgate), Auth (AuthFormContent, TwoFactorVerify). Alem disso fiz greps de contagem em src (importadores, main, SEOHead, text-[10px], MotionConfig). NAO li: Profile, Leagues, TrailDetail/ModuleViewer, Checkins a fundo, nem rodei app/axe; contraste calculado a mao e a hipotese de CSS filter em body ficou fora por nao ter sido verificada em navegador.

**Otimização de fluxos complexos** — Li de verdade: src/pages/QuestBuilder.tsx (trechos 22-80), src/components/manager/QuestCard.tsx:86, QuestsList.tsx, Auth.tsx (32-44, 103-227), TwoFactorVerify.tsx, TwoFactorSetup.tsx (51-215), ReauthProvider.tsx (37-135), Shop.tsx (28-75, 240-266), usePurchaseReward em hooks/useShop.ts, Providers.tsx:18-26, vite.config.ts:86+, OfflineIndicator.tsx, useOnlineStatus.ts, useUnsavedChanges.ts, Mentoria.tsx:780-800, RewardFormDialog.tsx, TrailModuleEditor.tsx (82-160, 300-330), ModuleDraftForm.tsx (grep), SurveyCreator.tsx (34-100), CreateMarketDialog/DepartmentWar/CreateApiKey/WagerBulkImport (trechos), UsersManager.tsx (33-107, 160-270), useAdminUsers.ts:206-240, Checkins.tsx (40-72, 129), Attendance.tsx:94, OnboardingTourContext.tsx, TourSpotlight/TourLauncher (grep), AdminPanel.tsx:81,131, App.tsx:319 e ProtectedRoute.tsx:65. NAO li: MobileBottomNav, GlobalSearch, NotificationCenter, Profile, Leagues, SocialFeed, PeerRecognition, Index, edge functions; nenhuma proposta afirma nada sobre eles. Nao rodei build nem testes. Alvos de 2 propostas (RewardFormDialog reset ao reabrir; mutateAsync dos hooks de check-in) marcados como NAO VERIFICADO onde cabe.

**Instrumentação, KPIs e validação** — Li de fato: src/main.tsx (Sentry.init 14-58), src/App.tsx (AnimatedRoutes 216-296, Providers/Suspense 321-340, MobileGlobalComponents 190-205), src/components/GlobalErrorBoundary.tsx, Providers.tsx (QueryClient 18-26), rbac/ProtectedRoute.tsx, pages/NotFound.tsx, navigation/PageShell.tsx + TopLoadingBar.tsx, hooks/useNavigationHelpers.ts, useSwipeNavigation.ts, useUnsavedChanges.ts, useENPS.ts, ENPSSurveyWidget.tsx, PulseSurveyWidget.tsx, CommandPalette.tsx, useKeyboardShortcuts.ts, accessibility/SkipLinks.tsx, mobile/MobileBottomNav.tsx, pages/AdminTelemetria.tsx, services/auditService.ts, lib/requestId.ts, vercel.json (CSP), vite.config.ts (grep), playwright.config.ts, tests/e2e/smoke.spec.ts, happy-paths.spec.ts, .github/workflows/ci.yml (grep), .env.example, test sentryPrivacy. Rodei um script que cruza links/navigate/path estaticos dos componentes com as 88 rotas de App.tsx: 0 link morto estatico hoje. NAO li: Auth.tsx inteiro, paginas de dominio (Shop, Attendance etc.) alem de grep, nem o valor real de VITE_SENTRY_DSN no Vercel (NAO VERIFICADO). Nao li AppSidebar/MobileDrawer/MobilePageLayout/MobileHidingHeader/GlobalSearch/NotificationCenter/TourSpotlight em detalhe.

**Busca, notificações, modais e multi-aba** — Li de fato: src/components/GlobalSearch.tsx (inteiro), src/components/search/searchUtils.ts, trechos de search/SearchResultsList.tsx, NotificationCenter.tsx (60-215), hooks/useNotifications.ts (40-110), lib/notificationUrl.ts, hooks/useKeyboardShortcuts.ts (inteiro), hooks/useAuth.tsx (30-125), integrations/supabase/client.ts, components/Providers.tsx (18-26), pages/Shop.tsx (30-70, 195-267), OnboardingTourContext.tsx (57-100), OfflineIndicator.tsx + useOnlineStatus.ts, ui/dialog.tsx, public/sw.js, push-sw.js, sw-push.js (notificationclick), services/pushSubscriptionService.ts:44, vite.config.ts (PWA), rbac/ProtectedRoute.tsx:65, rotas de App.tsx por grep, MobileDrawer.tsx:239. Nao li a fundo: MobileBottomNav, MobileHidingHeader, useSwipeNavigation, sheet/drawer, accessibility/*, Auth.tsx (so o trecho do redirect), paginas Checkins/Feedback/Goals/Pdi (so confirmei Dialog por grep). Itens marcados como grep foram provados por busca textual, nao por leitura do arquivo todo.

