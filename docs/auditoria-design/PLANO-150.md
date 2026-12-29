# PLANO DE 150 ETAPAS — refinamento de design do Task Gifts

> Base: commit `b0c7532` (produção em 23/12/2026). 297 achados registrados, 32 repetidos foram fundidos, sobram 265: **150 viram etapas** e 115 ficam no backlog. O padrão citado (tokens e medidas) está em `PADRAO-ALVO.md`; os números e o porquê, em `AUDITORIA.md`.

## Como executar

1. Uma etapa = uma branch = uma PR. Siga a ordem dos números; só pule uma etapa se a linha "Depende de" permitir.
2. As linhas citadas foram conferidas na `main` `08dea1f`. Se o arquivo mudou, localize pelo trecho descrito em Problema e Mudança.
3. Quando o Aceite traz um comando, ele foi rodado em 23/12/2026 e ainda acusa o defeito; depois da mudança tem de dar o resultado escrito. Rode na raiz do repositório. Nas demais etapas o Aceite é uma medida na tela.
4. Antes de abrir a PR, confira a tela em 375, 1366 e 1920 px, nos temas claro e escuro.
5. Ao mergear, troque `[ ]` por `[x]` na linha Status, com o link da PR.

**Estado em 26/12/2026: as 150 etapas estão com `Status: [x]`.** As etapas fechadas nas PRs #1094 a #1118 têm o link no histórico do Git; as restantes foram conferidas em 26/12/2026 rodando a linha **Aceite** de cada uma na `main` e todas já davam o resultado escrito (por exemplo: E022, E026, E054 a E064, E073 a E076 com o comando de aceite retornando 0 linhas; E063 com `titulo` em `tailwind.config.ts` e `src/test/escalaTipografica.test.ts` presente; E060 com `color-scheme: dark` na linha 217 de `src/index.css`). Onde o aceite é medida de tela (375/1366/1920 px), a verificação é a do `tests/e2e/larguras.spec.ts` da E149. Em 27/12/2026 uma releitura mostrou que os aceites de E027, E038, E087, E092 e E133 não davam o resultado escrito: E038 e E092 foram corrigidas no código e o texto do aceite de E027, E087, E092 e E133 foi ajustado.

**Reverificação de 29/12/2026.** As 150 etapas foram rodadas de novo na `main` `eb60502`: só a **E027** ainda não dava o resultado escrito (quadro de incentivos do card de meta com `uppercase` e sem quebra própria), e foi fechada pela PR #1205 — o par XP/moedas agora quebra entre os dois valores e nunca dentro do valor. Com isso as 150 etapas estão fechadas no código, e a lista de contagem deste documento (93 `text-3xl`) mede o código de 26/12; na `main` de 29/12 há 84 `text-3xl`, 22 `text-4xl` e 217 `text-2xl`.

**Papéis de texto antes da E063.** As etapas da onda 1 podem ser feitas antes de os tokens existirem. Enquanto não existirem, use a classe equivalente:

| Papel | Classe até lá |
| --- | --- |
| `text-titulo` | `text-2xl font-bold` |
| `text-secao` | `text-lg font-semibold` |
| `text-bloco` | `text-base font-semibold` |
| `text-corpo` | `text-sm` |
| `text-metrica` | `text-2xl font-bold tabular-nums` |
| `z-nav`, `z-overlay`, `z-toast` | `z-40`, `z-50`, `z-[60]` |

Impacto: A alto, M médio, B baixo. Esforço: P poucos pontos em 1 a 3 arquivos, M vários arquivos ou uma tela inteira, G dezenas de arquivos. Risco: chance de afetar outra tela.

## Índice por onda

| Onda | Etapas | Quantidade |
| --- | --- | --- |
| 1 Quebras de design | E001 a E062 | 62 |
| 2 Fundação | E063 a E076 | 14 |
| 3 Fontes e proporções globais | E077 a E082 | 6 |
| 4 Componentes base | E083 a E092 | 10 |
| 5 Telas das tarefas frequentes | E093 a E111 | 19 |
| 6 Demais telas | E112 a E116 | 5 |
| 7 Estados e retorno | E117 a E125 | 9 |
| 8 Navegação e acessibilidade | E126 a E133 | 8 |
| 9 Responsivo, textos e formatos | E134 a E146 | 13 |
| 10 Blindagem | E147 a E150 | 4 |
| **Total** | | **150** |

Por tipo: Ajuste 34 · Correção 91 · Padronização 25. Vistas na tela: 126; achadas só pelo código e marcadas NÃO VERIFICADO VISUALMENTE: 18; sem efeito direto na tela (fontes, testes, lint, catálogo): 6.

## As 15 primeiras, se só der para fazer 15

Nenhuma delas depende de outra etapa.

| Ordem | Etapa | Por que vem antes |
| --- | --- | --- |
| 1 | E001 Devolver o conteúdo da home para o lado do menu | a home abre vazia no computador |
| 2 | E002 Remover o texto escuro que o selo padrão impõe no tema escuro | os selos de situação somem no tema escuro, que é o padrão |
| 3 | E065 Clarear o laranja quando ele é texto no tema escuro | 595 textos laranja ganham leitura no tema escuro |
| 4 | E066 Clarear o vermelho de erro quando ele é texto no tema escuro | 463 textos de erro ganham leitura no tema escuro |
| 5 | E003 Devolver os textos invisíveis da tela de Metas no tema claro | nome e prêmio da meta invisíveis no tema claro |
| 6 | E004 Tornar visível o texto branco da tela de Conquistas no tema claro | nome e contagem das conquistas invisíveis no tema claro |
| 7 | E005 Tornar visível o saldo de moedas da loja no tema claro | saldo de moedas invisível no tema claro |
| 8 | E006 Mostrar o botão "Jogar Show do milhão" e os marcadores da lista | botão de jogar invisível no tema claro |
| 9 | E007 Mostrar mensagem em Pesquisas quando não há nenhuma pendente | a tela Pesquisas abre em branco |
| 10 | E008 Alinhar à esquerda a barra de abas quando ela não cabe na tela (Painel administrativo) | 6 abas do painel administrativo inalcançáveis |
| 11 | E117 Fazer a confirmação de "Excluir anúncio?" valer antes de apagar | o anúncio é apagado antes de a pessoa confirmar |
| 12 | E009 Devolver a forma do interruptor, da caixa de seleção e do controle deslizante no toque | chaves e caixas de seleção deformadas no celular |
| 13 | E018 Fazer o cabeçalho da home caber em 1366 e em 375 | sino, avatar e Sair fora da tela na home |
| 14 | E028 Reorganizar o card de oferta relâmpago no celular | preço da oferta coberto pelo botão no celular |
| 15 | E012 Devolver o respiro interno do modal: 24px embaixo e 16px entre título e conteúdo | 46 janelas com o botão colado na borda |

## Onda 1 — Quebras de design

### E001 — Devolver o conteúdo da home para o lado do menu

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: No computador a primeira tela da home fica vazia: o menu ocupa 280 px e todo o conteúdo começa em y=768, abaixo da dobra, porque a classe `flex` ficou na casca e não no elemento que contém o menu e o conteúdo.
* Usuário percebe: Ao entrar, a pessoa vê saudação, números e missões na hora, em vez de uma tela em branco.
* Evidência: `src/pages/Index.tsx:96`, `src/pages/Index.tsx:130`, `src/pages/Index.tsx:153`, `src/components/navigation/PageShell.tsx:217` (1 tela, em 1366 e 1920 px; no celular o mesmo `flex` deixa o conteúdo 276 px mais largo que a tela)
* Mudança: tirar `flex` do `className` passado ao `PageShell` e envolver `AppSidebar` + contêiner de conteúdo em `<div className="flex min-h-dvh">`; no contêiner, acrescentar `min-w-0`
* Arquivos: src/pages/Index.tsx
* Aceite: em 1366×768 o topo do contêiner `[data-scroll-container]` fica em y=0 e x=280; em 375 px `document.documentElement.scrollWidth` é 375 e nenhum filho de `#main-content` passa de 375 px
* Impacto: A · Esforço: P · Risco: M
* Depende de: —
* Status: [x] PR #973

### E002 — Remover o texto escuro que o selo padrão impõe no tema escuro

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: O selo padrão traz dark:text-background, que vence a cor passada na tela; no escuro, "Concluída" e "Fácil" medem 1,29:1 e "Pendente" 1,19:1.
* Usuário percebe: No tema escuro, a situação da missão e da tarefa volta a ser lida.
* Evidência: `src/components/ui/badge.tsx:11`, `src/pages/MinhasMissoes.tsx:46`, `src/pages/MinhasTarefas.tsx:61`, `src/pages/Mentoria.tsx:140`, `src/pages/QuizAdmin.tsx:150`, `src/pages/SecurityDigests.tsx:189` (70 selos sem variant e com cor própria em 49 arquivos)
* Mudança: Em badge.tsx, variante default: "bg-primary text-primary-foreground dark:text-background hover:bg-primary/80" → "bg-primary text-primary-foreground hover:bg-primary/80". A cor passada na tela volta a valer e o selo laranja no escuro sobe de 3,31:1 para 5,89:1.
* Arquivos: src/components/ui/badge.tsx
* Aceite: `grep -c 'dark:text-background' src/components/ui/badge.tsx` retorna 0; em /minhas-missoes no tema escuro, "Concluída" com contraste ≥ 4,5:1
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [x] PR #974

### E003 — Devolver os textos invisíveis da tela de Metas no tema claro

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Números dos 4 indicadores, "Centro de operações", título, porcentagem, prazo e prêmio das metas usam `text-white` sobre card branco: contraste de 1:1 a 1,06:1.
* Usuário percebe: No tema claro, o nome da meta, o andamento e o prêmio voltam a aparecer.
* Evidência: `src/pages/Goals.tsx:115`, `src/pages/Goals.tsx:130`, `src/pages/Goals.tsx:51`, `src/components/goals/GoalCard.tsx:115`, `src/components/goals/GoalCard.tsx:137`, `src/components/goals/GoalCard.tsx:159` (todas as ocorrências de branco e slate fixos em Goals.tsx e GoalCard.tsx)
* Mudança: Em Goals.tsx e GoalCard.tsx: `text-white` → `text-foreground` (sobre `bg-primary`, `text-primary-foreground`); `text-white/5` → `text-muted-foreground`; `bg-white/5` → `bg-muted`; `via-white/5` → `via-border`; `border-white/5` e `border-white/10` → `border-border`; `text-slate-*` → `text-muted-foreground`; barra da meta concluída (GoalCard.tsx:146) `bg-success/10` → `bg-success`; `hover:text-white` do botão Finalizar (GoalCard.tsx:264) → `hover:bg-success/20`.
* Arquivos: src/pages/Goals.tsx, src/components/goals/GoalCard.tsx
* Aceite: `rg -oN '(text|bg|border|via|from|to)-(white|slate-[0-9]+)' src/pages/Goals.tsx src/components/goals/GoalCard.tsx | wc -l` retorna 0 (hoje: 44); no tema claro, 1366 px, nome e porcentagem da meta com 4,5:1 ou mais
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [x] PR #974

### E004 — Tornar visível o texto branco da tela de Conquistas no tema claro

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: No tema claro, nomes das conquistas, contadores (12, 100%, 3/3) e recompensas são brancos sobre card branco: contraste 1,0 (o mínimo é 4,5).
* Usuário percebe: A pessoa volta a ler o nome e o valor de cada conquista.
* Evidência: `src/pages/Achievements.tsx:121`, `src/pages/Achievements.tsx:152`, `src/pages/Achievements.tsx:168`, `src/components/achievements/AchievementGrid.tsx:201`, `src/components/achievements/AchievementGrid.tsx:215`, `src/components/BehavioralBadgesWidget.tsx:123` (text-white em 3 arquivos (título, números, nomes e recompensas))
* Mudança: `text-white` → `text-foreground` nos textos; no selo de check sobre primary → `text-primary-foreground`; `border-white/5` e `border-white/10` → `border-border`; `bg-white/5`, `bg-white/[0.02]`, `bg-white/[0.03]` e `bg-black/40` → `bg-muted`; `text-slate-400/500/600` → `text-muted-foreground`.
* Arquivos: src/pages/Achievements.tsx, src/components/achievements/AchievementGrid.tsx, src/components/BehavioralBadgesWidget.tsx
* Aceite: `rg -n 'text-white|text-slate-|(border|bg)-white/' src/pages/Achievements.tsx src/components/achievements/AchievementGrid.tsx src/components/BehavioralBadgesWidget.tsx` retorna 0 linhas; em 1366 claro e escuro todo texto da tela tem contraste de 4,5 ou mais.
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [x] PR #975

### E005 — Tornar visível o saldo de moedas da loja no tema claro

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: O saldo usa branco fixo sobre card cinza claro (contraste 1,22:1) em 72 px e, em 375 px, um saldo de 9 dígitos perde 26 px na borda.
* Usuário percebe: Quem abre a loja lê na hora quantas moedas tem.
* Evidência: `src/pages/Shop.tsx:311`, `src/pages/Shop.tsx:313`, `src/pages/Shop.tsx:316`, `src/pages/Shop.tsx:306` (1 número e 1 rótulo)
* Mudança: Linha 313: `text-5xl md:text-7xl font-black italic tracking-tighter text-on-media drop-shadow-2xl` → `text-2xl font-bold tabular-nums text-foreground` (vira `text-metrica` quando o token existir), trocando o h2 por p. Linha 311: `text-caption md:text-xs font-black uppercase tracking-[0.4em] text-warning-strong/80 mb-2` → `text-caption text-muted-foreground mb-1`. Linha 316: `text-lg md:text-2xl font-black text-warning-strong uppercase tracking-tighter italic` → `text-sm text-muted-foreground`, com o texto "moedas". Linha 306: ícone `w-10 w-10 h-10 … text-on-media animate-pulse` → `h-6 w-6 text-warning-strong`, sem animação.
* Arquivos: src/pages/Shop.tsx
* Aceite: `grep -c 'text-5xl md:text-7xl' src/pages/Shop.tsx` retorna 0; contraste do saldo ≥ 4,5:1 no claro e no escuro; saldo 987.654.321 inteiro em 375 px.
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [x] PR #975

### E006 — Mostrar o botão "Jogar Show do milhão" e os marcadores da lista

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: O botão principal do segundo jogo é texto branco sobre creme (1,21:1 no claro) e os 3 marcadores da lista usam a mesma tinta de 10%.
* Usuário percebe: O botão para começar o jogo aparece nos dois temas.
* Evidência: `src/pages/DailyQuiz.tsx:270`, `src/pages/DailyQuiz.tsx:274`, `src/pages/DailyQuiz.tsx:278`, `src/pages/DailyQuiz.tsx:284`, `src/components/quiz/MillionaireQuiz.tsx:153` (1 botão na entrada, 1 dentro do jogo e 3 marcadores)
* Mudança: Linha 284: `className="w-full gap-2 bg-warning/10 hover:bg-warning/10"` → `variant="warning" className="w-full gap-2"`. Linhas 270, 274 e 278: `bg-warning/10` → `bg-warning`. MillionaireQuiz:153: remover `bg-gradient-to-r from-warning/10 to-warning/10` e usar `variant="warning"`.
* Arquivos: src/pages/DailyQuiz.tsx, src/components/quiz/MillionaireQuiz.tsx
* Aceite: `grep -cE 'hover:bg-warning/10|w-2 h-2 rounded-full bg-warning/10' src/pages/DailyQuiz.tsx` retorna 0; texto do botão com contraste ≥ 4,5:1 nos dois temas.
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [x] PR #975

### E007 — Mostrar mensagem em Pesquisas quando não há nenhuma pendente

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Sem pesquisa pendente o componente devolve vazio (`return null`) e a página fica 100% em branco em 375, 1366 e 1920 px: sem título, texto ou botão.
* Usuário percebe: Quem abre Pesquisas entende que não há nada pendente, em vez de ver uma tela em branco.
* Evidência: `src/components/PulseSurveyWidget.tsx:166`, `src/components/PulseSurveyWidget.tsx:167`, `src/pages/Surveys.tsx:18`, `src/pages/Surveys.tsx:23`
* Mudança: PulseSurveyWidget recebe a propriedade opcional `vazio?: ReactNode` e a linha 167 passa a `return vazio ?? null;` (a Home continua sem mostrar nada). Em Surveys.tsx:18 passar `vazio={<EmptyState icon={ClipboardList} title="Nenhuma pesquisa pendente" description="Quando houver uma nova pesquisa, ela aparece aqui." />}`. Na linha 23, `hideHeader` → `hideHeader={isMobile}` para o título existir no computador (no celular ele já existe).
* Arquivos: src/components/PulseSurveyWidget.tsx, src/pages/Surveys.tsx
* Aceite: `rg -N '^\s*<PulseSurveyWidget />' src/pages/Surveys.tsx | wc -l` retorna 0 (hoje: 1); com zero pesquisas, em 375 e 1366 px aparecem o título "Pesquisas" e a frase de orientação
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [x] PR #975

### E008 — Alinhar à esquerda a barra de abas quando ela não cabe na tela (Painel administrativo)

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Em 1366 e 1920 a barra de 26 abas abre centralizada e começa cortada em “s sistema”: as 6 primeiras abas, inclusive “Visão geral”, que é a ativa (x = -475 em 1920), ficam fora da tela e a rolagem não alcança esse lado.
* Usuário percebe: Quem abre o painel administrativo passa a ver a aba em que está e consegue chegar em Métricas, Economia e Usuários.
* Evidência: `src/components/ui/tabs.tsx:18`, `src/components/admin/AdminTabsList.tsx:40`, `src/test/barraAbasRolagemA23.test.tsx:37` (26 abas; 1 linha no componente base)
* Mudança: tabs.tsx:18: `sm:justify-center` → `sm:[justify-content:safe_center]` (centraliza só quando cabe; quando sobra conteúdo, começa na esquerda). No teste, linha 37: esperar a classe nova no lugar de `sm:justify-center`.
* Arquivos: src/components/ui/tabs.tsx, src/test/barraAbasRolagemA23.test.tsx
* Aceite: `rg -n 'sm:justify-center' src/components/ui/tabs.tsx | wc -l` retorna 0; em 1366 e 1920, /admin abre com “Visão geral” inteira como primeira aba visível.
* Impacto: A · Esforço: P · Risco: M
* Depende de: —
* Status: [x] PR #976

### E009 — Devolver a forma do interruptor, da caixa de seleção e do controle deslizante no toque

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: A regra de toque força 44×44 px em todo button e input; o interruptor de 44×24 vira um círculo de 44×44, e a caixa de 16×16 vira um quadrado de 44×44 em 375 px.
* Usuário percebe: No celular dá para ver de relance se a opção está ligada ou desligada.
* Evidência: `src/styles/accessibility.css:173`, `src/styles/accessibility.css:181`, `src/components/ui/switch.tsx:12`, `src/components/ui/checkbox.tsx:14`, `src/components/ui/slider.tsx:18`, `src/components/ui/radio-group.tsx:23` (62 arquivos usam Switch, Checkbox ou RadioGroupItem)
* Mudança: Dentro do mesmo @media (pointer: coarse), logo após a regra atual, acrescentar: button[role="switch"], button[role="checkbox"], button[role="radio"], span[role="slider"], input[type="checkbox"], input[type="radio"], input[type="range"] { min-height: 0; min-width: 0; } e button[role="switch"], button[role="checkbox"], button[role="radio"] { position: relative; } com ::after { content: ""; position: absolute; inset: -14px; } (no role="switch": inset: -10px 0). O desenho volta ao tamanho do componente e a área de toque continua com 44 px.
* Arquivos: src/styles/accessibility.css
* Aceite: Em 375 px com toque, /admin/webhooks/new: getBoundingClientRect() do interruptor = 44×24 e da caixa de seleção = 16×16 (hoje 44×44 nos dois); toque 10 px acima do interruptor ainda alterna.
* Impacto: A · Esforço: P · Risco: M
* Depende de: —
* Status: [x] PR #977

### E010 — Dar fundo sólido ao aviso global de erro, sucesso e alerta

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: O aviso que aparece no canto inferior direito tem fundo com só 10% de cor: o conteúdo da página atravessa e se mistura com a mensagem; no escuro o texto de erro fica entre 2,55:1 e 2,89:1.
* Usuário percebe: Quando algo dá errado, a mensagem pode ser lida sem embaralhar com o que está atrás.
* Evidência: `src/components/GlobalMessageProvider.tsx:55`, `src/components/GlobalMessageProvider.tsx:64`, `src/components/GlobalMessageProvider.tsx:65`, `src/components/GlobalMessageProvider.tsx:66`, `src/components/GlobalMessageProvider.tsx:67`, `src/components/GlobalMessageProvider.tsx:68` (4 tipos de aviso)
* Mudança: Classe comum ganha "bg-card text-card-foreground"; por tipo fica só a borda e a cor do ícone: error "border-destructive", success "border-success", warning "border-warning", info "border-primary"; "text-destructive", "text-success", "text-warning-strong" e "text-primary" passam da caixa para a div do ícone (linha 71); remover "opacity-90" do texto (linha 79).
* Arquivos: src/components/GlobalMessageProvider.tsx
* Aceite: `rg -n "bg-(destructive|success|warning|primary)/10|opacity-90" src/components/GlobalMessageProvider.tsx | wc -l` retorna 0 (hoje: 5). Com o aviso sobre uma lista, em 1366 px, nada do conteúdo de trás aparece através dele e o texto passa de 4,5:1 nos dois temas.
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [x] PR #978

### E011 — Corrigir texto branco sobre fundo de estado a 10%

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Etiquetas e botões de estado usam bg-destructive/10, bg-warning/10 ou bg-success/10 com text-white; no tema claro o contraste medido em /admin/security-runbook é 1,08:1.
* Usuário percebe: O nível do alerta, a nota escolhida e o selo de promoção podem ser lidos no tema claro.
* Evidência: `src/components/PulseSurveyWidget.tsx:113`, `src/pages/SecurityRunbook.tsx:246`, `src/components/security/SecurityAlertsPanel.tsx:127`, `src/components/security/AlertHeatmap.tsx:50`, `src/components/shop-admin/PromotionsManager.tsx:92`, `src/components/admin/AdminAlertsPanel.tsx:21` (28 linhas)
* Mudança: bg-destructive/10 text-white → bg-destructive/10 text-destructive; bg-warning/10 text-white e bg-warning/10 text-black → bg-warning/10 text-warning-strong; bg-success/10 text-white → bg-success/10 text-success. Só em AlertHeatmap.tsx:50-53, para as faixas voltarem a ser diferentes: >0,75 bg-destructive text-destructive-foreground; >0,5 bg-warning text-warning-foreground; >0,25 bg-warning/40 text-foreground; demais bg-muted text-foreground.
* Arquivos: PulseSurveyWidget, SecurityRunbook, SecurityAlertsPanel, AlertHeatmap, PromotionsManager, AdminAlertsPanel, FlashSalesBanner, micro-interactions, ProfileAchievements, HardestQuestionsRanking, ModuleViewer, RewardCard, OnboardingModal, SwipeableCard, SidebarUserStats
* Aceite: `grep -rnE 'bg-(success|warning|destructive)/10[^"]* text-(white|black)\b' src --include=*.tsx | grep -v GoalCard | wc -l` retorna 0
* Impacto: A · Esforço: M · Risco: B
* Depende de: —
* Status: [x] PR #979

### E012 — Devolver o respiro interno do modal: 24px embaixo e 16px entre título e conteúdo

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: O corpo do Dialog só tem `px-6 pt-6`: medi 0px entre título e primeiro campo e 1px entre o último botão e a borda de baixo em "Criar nova meta"; 60 dos 100 cabeçalhos e 46 dos 99 modais dependem disso.
* Usuário percebe: O título e o botão final das janelas ganham espaço e nada parece cortado.
* Evidência: `src/components/ui/dialog.tsx:82`, `src/components/ui/dialog.tsx:96`, `src/components/ui/dialog.tsx:116`, `src/components/GoalsWidget.tsx:123`, `src/pages/Feedback.tsx:161`, `src/pages/Pdi.tsx:221` (99 modais em 82 arquivos; 60 cabeçalhos sem espaço; 46 modais sem rodapé)
* Mudança: Em ui/dialog.tsx: corpo `px-6 pt-6` → `px-6 pb-6 pt-6 has-[[data-dialog-footer]]:pb-0`; FocusTrap recebe `className="space-y-4"`; DialogFooter ganha `data-dialog-footer` e perde `sm:space-x-2` (fica só `gap-2`).
* Arquivos: src/components/ui/dialog.tsx
* Aceite: `rg -c 'overscroll-contain px-6 pt-6"' src/components/ui/dialog.tsx` retorna 0 (hoje 1). Em 1366 e 375 px, no modal "Criar nova meta" da Home: 16px ou mais entre título e campo e 24px entre botão e borda (hoje 0 e 1).
* Impacto: A · Esforço: P · Risco: M
* Depende de: —
* Status: [x] PR #980

### E013 — Dar respiro e variante destrutiva à caixa de confirmação

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: O rodapé do AlertDialog não tem margem superior: 24 das 25 caixas ficam com 0px entre a explicação e os botões; e 10 botões de excluir pintam o vermelho à mão, 6 deles virando laranja (`hover:bg-primary/90`) ao passar o mouse.
* Usuário percebe: A pergunta fica separada dos botões, e o botão que apaga aparece em vermelho.
* Evidência: `src/components/ui/alert-dialog.tsx:78`, `src/components/ui/alert-dialog.tsx:102`, `src/components/ConfirmDialog.tsx:96`, `src/components/shop-admin/RewardsManager.tsx:241`, `src/components/shop-admin/PromotionsManager.tsx:213`, `src/components/admin/users/UserDialogs.tsx:166` (25 caixas em 21 arquivos; 10 vermelhos à mão em 8 arquivos) · **NÃO VERIFICADO VISUALMENTE** (achado pelo código)
* Mudança: AlertDialogFooter: `flex flex-col-reverse sm:flex-row sm:justify-end sm:space-x-2` → `mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end`; AlertDialogContent: remover `overflow-hidden` (já tem `overflow-y-auto`); AlertDialogAction aceita `variant` e usa `buttonVariants({ variant })`; nas 10 telas, `className="bg-destructive ..."` → `variant="destructive"`; ConfirmDialog: remover `gap-2 sm:gap-0`.
* Arquivos: ui/alert-dialog.tsx, ConfirmDialog.tsx e os 8 arquivos com a classe à mão
* Aceite: `rg -PU --count-matches --no-filename '<AlertDialogAction\b(?:[^<>]|=>)*?className="[^"]*bg-destructive' -g '!**/ui/**' -g '!*.test.tsx' -g '!*.stories.tsx' src/components src/pages | awk '{s+=$1} END{print s+0}'` retorna 0 (hoje 10). Em 1366 px a distância entre a descrição e os botões é 24px (hoje 0).
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [x] PR #981

### E014 — Criar controle de recuo no Dialog e corrigir os 5 modais que pedem p-0 ou p-8 sem efeito

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: O `p-0` vai para a moldura, mas o recuo de 24px está no corpo: no AI Coach (600px de altura) o cabeçalho rola para fora da tela e a caixa de mensagem fica recuada; em Metas o recuo soma 56px.
* Usuário percebe: O título do AI Coach continua visível durante a conversa.
* Evidência: `src/components/AICoachDialog.tsx:270`, `src/components/onboarding/OnboardingModal.tsx:141`, `src/pages/Shop.tsx:442`, `src/components/ui/command.tsx:29`, `src/pages/Goals.tsx:141` (5 modais)
* Mudança: Em DialogContent criar `bodyClassName` (aplicado ao corpo com cn) e `trapClassName` (FocusTrap). AI Coach: `bodyClassName="flex flex-col overflow-hidden p-0"`, `trapClassName="flex min-h-0 flex-1 flex-col"`. Onboarding, Shop e CommandDialog: `bodyClassName="p-0"`. Goals: remover `p-8`.
* Arquivos: ui/dialog.tsx, ui/command.tsx, AICoachDialog.tsx, onboarding/OnboardingModal.tsx, pages/Shop.tsx, pages/Goals.tsx
* Aceite: `rg -N --no-filename '^\s*(<DialogContent )?className="[^"]*(max-w-|overflow-hidden )[^"]*\bp-[08]\b' src/components/AICoachDialog.tsx src/components/onboarding/OnboardingModal.tsx src/pages/Shop.tsx src/components/ui/command.tsx src/pages/Goals.tsx | wc -l` retorna 0 (hoje 5). Com 20 mensagens no AI Coach em 1366 e 375 px, o título "AI coach" continua visível no topo e só a lista rola.
* Impacto: A · Esforço: M · Risco: M
* Depende de: —
* Status: [x] PR #982

### E015 — Fazer a pergunta "Sair e retomar depois?" aparecer na frente da aula

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: O visualizador de módulo usa z-[100] e a confirmação "Sair e retomar depois?" abre em z-50: em 1366 e em 375 px medi que uma camada z-50 presa ao body fica atrás do visualizador.
* Usuário percebe: Quem sai no meio de um quiz vê a pergunta de confirmação na hora.
* Evidência: `src/components/lms/ModuleViewer.tsx:820`, `src/components/lms/ModuleViewer.tsx:997`, `src/components/ui/alert-dialog.tsx:41` (1 visualizador em tela cheia com 1 confirmação dentro) · **NÃO VERIFICADO VISUALMENTE** (achado pelo código)
* Mudança: No contêiner role="dialog" trocar `z-[100]` por `z-nav` (40); a confirmação continua em z-overlay (50). Se o token z-nav ainda não existir, usar `z-40`.
* Arquivos: src/components/lms/ModuleViewer.tsx
* Aceite: `rg -c 'fixed inset-0 z-\[100\]' src/components/lms/ModuleViewer.tsx` retorna 0 (hoje 1). Em /trails/:id?modulo=ID de um quiz com ao menos 1 resposta, clicar em Voltar mostra a pergunta inteira na frente, em 1366 e 375 px.
* Impacto: A · Esforço: P · Risco: M
* Depende de: —
* Status: [x] PR #982

### E016 — Impedir que o subtítulo estoure o cabeçalho no celular

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Em 375 px o bloco do título não pode encolher e o subtítulo passa da borda da tela em até 383 px.
* Usuário percebe: O texto de apoio do topo aparece inteiro ou termina com reticências, sem ser cortado no meio.
* Evidência: `src/components/navigation/PageShell.tsx:152`, `src/components/navigation/PageShell.tsx:156`, `src/components/navigation/PageShell.tsx:194` (31 telas com o bloco do título cortado em 375 px na medição)
* Mudança: `flex flex-col` → `flex min-w-0 flex-1 flex-col`; pai `min-w-0` → `min-w-0 w-full`; subtítulo no celular `truncate` → `line-clamp-2`
* Arquivos: src/components/navigation/PageShell.tsx
* Aceite: em 375 px, nas rotas /pdi, /chefao, /roleta e /missoes/admin, a borda direita de `header p` é menor ou igual a 375
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [x] PR #983

### E017 — Impedir que a área de rolagem corte o conteúdo na direita

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: O conteúdo da área de rolagem cresce além dela: em Comunicados, 374 px dentro de 277 px no celular (906 px com texto longo) e 906 px dentro de 782 px em 1366; selo Novo, texto e última reação somem.
* Usuário percebe: O comunicado e a lista da liga aparecem inteiros, sem pedaço cortado na lateral.
* Evidência: `src/components/ui/scroll-area.tsx:11`, `src/components/AnnouncementsBoard.tsx:213`, `src/components/AnnouncementsBoard.tsx:93`, `src/components/LeagueCard.tsx:311`, `src/components/SocialFeed.tsx:94` (componente base usado em 34 arquivos)
* Mudança: No Viewport, `h-full w-full rounded-[inherit]` → `h-full w-full rounded-[inherit] [&>div]:!block` (o Radix injeta display:table). Em AnnouncementsBoard.tsx:93, `flex items-center gap-2 mt-3` → `flex flex-wrap items-center gap-2 mt-3`.
* Arquivos: src/components/ui/scroll-area.tsx, src/components/AnnouncementsBoard.tsx
* Aceite: `rg -n 'Viewport className="h-full w-full rounded-\[inherit\]"' src/components/ui/scroll-area.tsx` retorna 0 linhas; em 375 e 1366 com texto longo, scrollWidth da área é igual ao clientWidth (hoje 906 contra 277 e 782); conferir que rolagens horizontais existentes continuam rolando.
* Impacto: A · Esforço: P · Risco: M
* Depende de: —
* Status: [x] PR #983

### E018 — Fazer o cabeçalho da home caber em 1366 e em 375

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Em 1366 o nome quebra em 3 linhas de 36 px e a barra passa 174 px da tela, escondendo status, avatar e menu Sair; em 375 o selo de combo (217 px) empurra o sino e o avatar para fora (até 568 px).
* Usuário percebe: Sino, avatar e menu do usuário voltam a ficar ao alcance em qualquer tela.
* Evidência: `src/components/dashboard/DashboardHeader.tsx:177`, `src/components/dashboard/DashboardHeader.tsx:202`, `src/components/dashboard/DashboardHeader.tsx:204`, `src/components/dashboard/DashboardHeader.tsx:218`, `src/components/dashboard/DashboardHeader.tsx:143`, `src/components/ComboIndicator.tsx:104`
* Mudança: Desktop: título `text-2xl md:text-4xl font-black tracking-tighter flex items-center gap-4 italic` → `text-2xl font-bold truncate`, bloco esquerdo com `min-w-0 flex-1`, barra direita com `shrink-0`, e bloco Status `hidden lg:flex` → `hidden 2xl:flex`. Celular: bloco esquerdo com `min-w-0`, direito com `shrink-0`; no combo compacto, esconder os rótulos Multiplier e Actions abaixo de `md` (`hidden md:flex`), deixando ícone e valor.
* Arquivos: src/components/dashboard/DashboardHeader.tsx, src/components/ComboIndicator.tsx
* Aceite: `rg -n 'md:text-4xl font-black tracking-tighter' src/components/dashboard/DashboardHeader.tsx` retorna 0 linhas; em 1366 com o menu aberto e em 375, o avatar termina antes da borda da tela e o nome ocupa 1 linha.
* Impacto: A · Esforço: M · Risco: B
* Depende de: —
* Status: [x] PR #984

### E019 — Tornar legível a faixa de evento da home no tema claro

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: No tema claro a faixa vira um bloco cinza: o prazo 19h restantes tem contraste 1,18 (invisível), Evento ativo 1,96 e JOIN 2,09; em 375 o título some e a faixa ocupa 258 px.
* Usuário percebe: A pessoa vê qual evento está valendo e quanto tempo falta.
* Evidência: `src/components/SeasonalEventBanner.tsx:36`, `src/components/SeasonalEventBanner.tsx:74`, `src/components/SeasonalEventBanner.tsx:92`, `src/components/SeasonalEventBanner.tsx:95`, `src/components/SeasonalEventBanner.tsx:112`, `src/components/SeasonalEventBanner.tsx:124` (5 textos abaixo do mínimo)
* Mudança: Card `bg-black/40 rounded-3xl shadow-[0_20px_50px...] border-none` → `bg-card border border-border rounded-lg shadow-sm`; prazo `bg-black/40 text-primary` → `bg-muted text-foreground`; emoji `text-6xl` → `text-2xl`; título `text-2xl font-black italic uppercase` → `text-lg font-semibold truncate`; linha do título com `flex-wrap` e selo com `shrink-0`; remover `opacity-40`, `animate-bounce` e a camada de linhas.
* Arquivos: src/components/SeasonalEventBanner.tsx
* Aceite: `rg -n 'bg-black/40|text-6xl|opacity-40|animate-bounce' src/components/SeasonalEventBanner.tsx` retorna 0 linhas; em 375 o título aparece e a faixa tem no máximo 160 px; contraste de 4,5 ou mais nos dois temas.
* Impacto: A · Esforço: M · Risco: B
* Depende de: —
* Status: [x]

### E020 — Corrigir o ranking por departamento sobreposto na home

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Em 1366 a coluna tem 313 px: o nome da pessoa some, a barra de 96 px cobre o XP em todas as 10 linhas, a aba Mensal sai do card e o pódio invade a 10ª linha.
* Usuário percebe: A pessoa lê quem está em cada posição e consegue trocar para o mês.
* Evidência: `src/components/DepartmentRankings.tsx:106`, `src/components/DepartmentRankings.tsx:123`, `src/components/DepartmentRankings.tsx:144`, `src/components/DepartmentRankings.tsx:261`, `src/components/DepartmentRankings.tsx:263`, `src/components/DepartmentRankings.tsx:334` (10 linhas)
* Mudança: Linha: `flex items-center gap-4` → `flex items-center gap-3`; avatar `h-12 w-12` → `h-10 w-10 shrink-0`; mover a barra de `w-24` ao lado para baixo do nome com `w-full mt-2`; XP e pontos com `whitespace-nowrap`; selo Top com `shrink-0`. Filtros: `flex items-center gap-2` → `flex w-full flex-wrap items-center gap-2`; select `w-full sm:w-[180px]` → `min-w-0 flex-1`. Pódio: `h-32` → `min-h-44`.
* Arquivos: src/components/DepartmentRankings.tsx
* Aceite: `rg -n 'className="w-24"|sm:w-\[180px\]|gap-4 h-32' src/components/DepartmentRankings.tsx` retorna 0 linhas; em 1366 e 375 nome, XP e pontos aparecem sem sobreposição nas 10 linhas e as duas abas cabem no card.
* Impacto: A · Esforço: M · Risco: B
* Depende de: —
* Status: [x] PR #985

### E021 — Corrigir o ranking da equipe sobreposto na home

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Em 1366 (coluna de 313 px) o selo LVL fica por cima do nome, a palavra OPERATIVE cobre a sequência nas 7 linhas e o selo REALTIME é cortado na borda.
* Usuário percebe: O ranking pode ser lido de relance, sem texto por cima de texto.
* Evidência: `src/components/LiveLeaderboard.tsx:164`, `src/components/LiveLeaderboard.tsx:180`, `src/components/LiveLeaderboard.tsx:259`, `src/components/LiveLeaderboard.tsx:280`, `src/components/LiveLeaderboard.tsx:284`, `src/components/LiveLeaderboard.tsx:285` (7 linhas)
* Mudança: Remover o texto fixo `Operative` da linha 285; selo de nível com `shrink-0 whitespace-nowrap`; nome com `min-w-0 truncate` em linha própria e selo na linha de baixo; cabeçalho `flex items-center justify-between` → `flex flex-wrap items-center justify-between gap-2`; lista `bg-black/10 divide-white/5` → `bg-card divide-border`; pílula `bg-black/40` → `bg-muted`.
* Arquivos: src/components/LiveLeaderboard.tsx
* Aceite: `rg -n '>Operative<|bg-black/10|px-2 py-0.5 rounded-full bg-black/40' src/components/LiveLeaderboard.tsx` retorna 0 linhas; em 1366 e 375 nenhuma linha tem texto sobreposto e nada passa da borda do card.
* Impacto: A · Esforço: M · Risco: B
* Depende de: —
* Status: [x] PR #985

### E022 — Fazer o card da liga caber na coluna da home

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Em 1366 o selo +72% YIELD e a fila de ligas passam da borda do card (coluna de 313 px), o nome da divisão ocupa 3 linhas e a lista vira um bloco cinza no tema claro; a frase do rodapé tem contraste 1,82.
* Usuário percebe: A pessoa vê a liga, a posição e o bônus sem corte.
* Evidência: `src/components/LeagueCard.tsx:174`, `src/components/LeagueCard.tsx:189`, `src/components/LeagueCard.tsx:206`, `src/components/LeagueCard.tsx:215`, `src/components/LeagueCard.tsx:300`, `src/components/LeagueCard.tsx:357`
* Mudança: Cabeçalho `flex items-center justify-between mb-6` → `flex flex-wrap items-start justify-between gap-3 mb-4`; título `text-2xl font-black tracking-tighter uppercase italic` → `text-lg font-semibold`; fila de ligas com `gap-2 overflow-x-auto` e itens `shrink-0`; lista `bg-black/20 rounded-[2.5rem]` → `bg-muted rounded-lg`; números `text-3xl font-black italic` → `text-2xl font-bold tabular-nums`; remover o rodapé das linhas 356 a 360.
* Arquivos: src/components/LeagueCard.tsx
* Aceite: `rg -n 'text-primary/40|rounded-\[2.5rem\] p-3 border|text-2xl font-black tracking-tighter uppercase italic' src/components/LeagueCard.tsx` retorna 0 linhas; em 1366 com 12 ligas nada passa da borda direita do card e o rodapé em inglês não existe.
* Impacto: A · Esforço: M · Risco: B
* Depende de: —
* Status: [x]

### E023 — Corrigir os quatro cards de números da home

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Nos 4 cards o enfeite animado de 44 px fica cortado no canto e cobre o selo (LVL 7, 860 moedas); em 375, 123.456.789 em 36 px é cortado e os cards da mesma linha ficam com alturas diferentes.
* Usuário percebe: XP, sequência, posição e missões aparecem inteiros e alinhados.
* Evidência: `src/components/StatsGrid.tsx:151`, `src/components/StatsGrid.tsx:156`, `src/components/StatsGrid.tsx:166`, `src/components/StatsGrid.tsx:223`, `src/components/StatsGrid.tsx:354`, `src/components/effects/AnimatedLevelIndicator.tsx:34` (4 cards; 3 enfeites sobre selo)
* Mudança: Remover do StatCard os indicadores animados que cobrem o selo (linhas 151 a 168; o selo já mostra o dado); valor `text-4xl font-black tracking-tighter leading-none` → `text-xl md:text-2xl font-bold tabular-nums truncate` com `min-w-0`; item e Card com `h-full min-w-0`; caixa de ícone `w-12 h-12` → `w-10 h-10`; selo com `shrink-0 whitespace-nowrap`; tirar a seta das linhas 227 a 233, pois o card não abre nada.
* Arquivos: src/components/StatsGrid.tsx
* Aceite: `rg -n 'text-4xl font-black|<Animated(Level|Fire|Coins)Indicator' src/components/StatsGrid.tsx` retorna 0 linhas; em 375 com 123.456.789 o valor não passa do card, os 2 cards de cada linha têm a mesma altura e nenhum selo é coberto.
* Impacto: A · Esforço: M · Risco: B
* Depende de: —
* Status: [x]

### E024 — Ajustar os blocos em dupla da home (missões e metas)

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Em 375 o card Metas passa da tela e corta o botão Nova meta; em 1366 os nomes das missões são cortados (Campanha de N…) e, sem pesquisa ativa, metade da linha de Metas fica vazia (316 px).
* Usuário percebe: Os nomes das missões aparecem e não sobra buraco ao lado das metas.
* Evidência: `src/components/dashboard/DashboardLeftColumn.tsx:59`, `src/components/dashboard/DashboardLeftColumn.tsx:82`, `src/components/GoalsWidget.tsx:110`, `src/components/GoalsWidget.tsx:222`, `src/components/DailyQuests.tsx:182`, `src/components/DepartmentMissions.tsx:63` (8 nomes cortados em 1366)
* Mudança: Grids das linhas 59 e 82: `grid md:grid-cols-2` → `grid grid-cols-1 md:grid-cols-2 [&>*]:min-w-0`; na 82 somar `md:[&>:only-child]:col-span-2`. Título das missões em linha própria (`line-clamp-2`, sem truncate) e recompensa na linha de baixo com `whitespace-nowrap`. Cabeçalho de Metas com `flex-wrap gap-2` e título Metas e OKRs.
* Arquivos: src/components/dashboard/DashboardLeftColumn.tsx, src/components/GoalsWidget.tsx, src/components/DailyQuests.tsx, src/components/DepartmentMissions.tsx
* Aceite: `rg -n 'className="grid md:grid-cols-2|Metas & oKRs' src/components/dashboard/DashboardLeftColumn.tsx src/components/GoalsWidget.tsx` retorna 0 linhas; em 375 nenhum card passa da tela; em 1366 o nome Campanha de Natal aparece inteiro e Metas ocupa a linha toda quando está só.
* Impacto: A · Esforço: M · Risco: B
* Depende de: —
* Status: [x]

### E025 — Corrigir o botão espremido do bloco de avatar no celular

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Em 375 o botão Customizar arsenal encolhe para 86 px e o texto termina 39 px fora da pílula laranja (365 contra 326 px), branco sobre fundo claro.
* Usuário percebe: O botão fica legível e fácil de tocar no celular.
* Evidência: `src/components/ProfileAvatarSection.tsx:100`, `src/components/ProfileAvatarSection.tsx:105`, `src/components/ProfileAvatarSection.tsx:115`, `src/components/ProfileAvatarSection.tsx:119`, `src/components/ProfileAvatarSection.tsx:122` (1 botão, visível em todos os cenários de 375)
* Mudança: Linha `flex items-center justify-between mb-8` → `flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-6`; trocar o motion.button pelo `Button` do sistema com `w-full sm:w-auto shrink-0 whitespace-nowrap`; texto → Personalizar avatar.
* Arquivos: src/components/ProfileAvatarSection.tsx
* Aceite: `rg -n 'Customizar arsenal|px-6 py-3 rounded-2xl bg-primary' src/components/ProfileAvatarSection.tsx` retorna 0 linhas; em 375 o texto fica inteiro dentro do botão, em 1 linha.
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E026 — Tornar legível a janela "Nova meta" no tema claro

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: No tema claro o título da janela é branco sobre branco (30 px invisíveis), os campos não têm borda e os rótulos falam em "Título da Operação" e "Briefing técnico".
* Usuário percebe: Quem cria uma meta entende a janela e enxerga onde digitar.
* Evidência: `src/pages/Goals.tsx:141`, `src/pages/Goals.tsx:143`, `src/pages/Goals.tsx:144`, `src/pages/Goals.tsx:148` (1 janela com 5 campos)
* Mudança: título → `text-secao` sem `text-white`, "Nova meta"; subtítulo removido; rótulos "Título", "Descrição", "Alcance", "Prioridade", "Prazo" em `text-corpo`; campos sem `bg-white/5 border-white/10 h-12`; botão "Salvar meta" `h-10`
* Arquivos: src/pages/Goals.tsx
* Aceite: em 1366 px, tema claro, contraste do título da janela ≥ 4,5:1 e `grep -c "AUTORIZAR DIRETRIZ" src/pages/Goals.tsx` retorna 0
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E027 — Conter o prêmio e o nome inteiro dentro do card de meta

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: O prêmio "+15000 XP | +15000 TOKENS" sai do quadro (11 px cortados em 375 px, 62 px com número grande) e o nome da meta é cortado em "CAMPANHA DE N…" porque divide a linha com o selo de prioridade.
* Usuário percebe: O nome da meta e o prêmio aparecem inteiros.
* Evidência: `src/components/goals/GoalCard.tsx:105`, `src/components/goals/GoalCard.tsx:115`, `src/components/goals/GoalCard.tsx:153`, `src/components/goals/GoalCard.tsx:167`
* Mudança: GoalCard.tsx:115: `truncate` → `line-clamp-2 break-words` com `title={goal.title}`; mover o selo de prioridade para a linha da situação (:107), deixando o título com a largura toda; :153 `grid grid-cols-2 gap-4` → `grid grid-cols-1 gap-3 xl:grid-cols-2`; a coluna de texto do prêmio recebe `min-w-0` e a linha do valor `flex-wrap`; números com `toLocaleString("pt-BR")`.
* Arquivos: src/components/goals/GoalCard.tsx
* Aceite: `rg -N 'tracking-tighter truncate' src/components/goals/GoalCard.tsx | wc -l` retorna 0 e `rg -N 'grid grid-cols-1 gap-3 xl:grid-cols-2' src/components/goals/GoalCard.tsx | wc -l` retorna 1 (o quadro do prêmio); em 375 e 1366 px nenhum texto do prêmio ultrapassa a borda do quadro. O `grid grid-cols-2 gap-4` que continua no arquivo é o dos campos Meta e Unidade do formulário de novo resultado, fora do escopo desta etapa
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E028 — Reorganizar o card de oferta relâmpago no celular

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Em 375 px o botão cobre preço, desconto e economia, o nome do prêmio encolhe até 1 letra e "Economize" é cortado em 23 px.
* Usuário percebe: No celular dá para ler o nome e o preço da oferta.
* Evidência: `src/components/FlashSalesBanner.tsx:107`, `src/components/FlashSalesBanner.tsx:126`, `src/components/FlashSalesBanner.tsx:141`, `src/components/FlashSalesBanner.tsx:183` (todos os cards de oferta em 375 px)
* Mudança: Linha 107: `flex gap-4` → `flex flex-wrap gap-4`. Linha 125: `flex items-center gap-2 mb-1` → `flex flex-wrap items-center gap-2 mb-1`. Linha 126: `font-bold truncate` → `text-base font-semibold line-clamp-2 break-words`. Linhas 141 e 142: acrescentar `flex-wrap` (gap-x-3 gap-y-1). Linha 183: `shrink-0 flex items-center` → `w-full`, com `w-full` também no Button. Passar originalPrice, discountedPrice e savings por `formatNumber`.
* Arquivos: src/components/FlashSalesBanner.tsx
* Aceite: `grep -c 'shrink-0 flex items-center"' src/components/FlashSalesBanner.tsx` retorna 0; em 375 px nenhum texto do card fica atrás do botão e o nome aparece em até 2 linhas.
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E029 — Dar contraste aos selos de desconto, estoque e raridade da loja

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: O selo de desconto tem 1,34:1 no claro (45 textos), "3 UNID." é branco sobre branco (1:1 no claro, 1,95:1 no escuro) e o selo "Lendário" quase some.
* Usuário percebe: Desconto, estoque e raridade podem ser lidos em todos os cards.
* Evidência: `src/components/FlashSalesBanner.tsx:128`, `src/components/FlashSalesBanner.tsx:151`, `src/components/FlashSalesBanner.tsx:187`, `src/components/shop/RewardCard.tsx:74`, `src/components/shop/RewardCard.tsx:93`, `src/services/shopService.ts:282` (45 textos no selo de desconto e 12 selos de estoque no claro, 24 no escuro)
* Mudança: FlashSalesBanner:151 `<Badge className="bg-destructive/10 text-white">` → `<Badge variant="danger">`. FlashSalesBanner:187 remover o className de degradê `/10` do botão (fica a variante padrão). FlashSalesBanner:128 usar `<Badge variant="warning">` quando a raridade for legendary e manter `${rarityConfig.color} text-white` nas demais. RewardCard:74 `bg-on-media/70 … text-on-media` → `bg-background text-foreground` e texto "3 unid.". RewardCard:93 `bg-warning/10 text-black` → `bg-warning text-warning-foreground`. RewardCard:84 tirar a animação de opacidade do "Estoque crítico" (manter `uppercase`, que o teste escalaTipografica conta).
* Arquivos: src/components/FlashSalesBanner.tsx, src/components/shop/RewardCard.tsx
* Aceite: `grep -hcE 'bg-destructive/10 text-white|bg-on-media/70|bg-warning/10 text-black' src/components/FlashSalesBanner.tsx src/components/shop/RewardCard.tsx | paste -sd+ | bc` retorna 0; os selos têm contraste ≥ 4,5:1 nos dois temas.
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E030 — Impedir que quiz e pergunta do dia passem da largura do celular

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Sem coluna definida no celular, o quiz estoura 53 px com dado normal (582 px com texto longo) e a pergunta do dia perde 593 px com texto longo.
* Usuário percebe: Pergunta, pontos e botão de aposta cabem inteiros no celular.
* Evidência: `src/pages/DailyQuiz.tsx:176`, `src/pages/DailyQuiz.tsx:180`, `src/pages/DailyQuiz.tsx:138`, `src/pages/DailyWagerPage.tsx:100`, `src/pages/DailyWagerPage.tsx:101` (5 grades em 2 telas)
* Mudança: DailyQuiz 138 e 176: `grid lg:grid-cols-3 gap-6` → `grid grid-cols-1 lg:grid-cols-3 gap-6`. DailyQuiz 139 e 180: `lg:col-span-2 grid md:grid-cols-2 gap-6` → `min-w-0 lg:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-6`. DailyWagerPage 100: `grid gap-6 lg:grid-cols-3` → `grid grid-cols-1 gap-6 lg:grid-cols-3`; linhas 101 e 265: acrescentar `min-w-0`; linha 139 (pergunta) e 168 (opção): acrescentar `break-words`.
* Arquivos: src/pages/DailyQuiz.tsx, src/pages/DailyWagerPage.tsx
* Aceite: `grep -hcE 'grid lg:grid-cols-3|"grid gap-6 lg:grid-cols-3' src/pages/DailyQuiz.tsx src/pages/DailyWagerPage.tsx | paste -sd+ | bc` retorna 0; em 375 px a página não tem rolagem lateral com dado normal nem extremo.
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E031 — Separar os rótulos dos prêmios na roleta

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Os nomes de até 18 letras em 11 px são escritos atravessados na fatia (cerca de 52 px de arco), invadem as vizinhas e viram riscos com 120 prêmios.
* Usuário percebe: Dá para ler quais prêmios estão na roleta.
* Evidência: `src/components/luckywheel/LuckyWheel.tsx:49`, `src/components/luckywheel/LuckyWheel.tsx:100`, `src/components/luckywheel/LuckyWheel.tsx:104`, `src/components/luckywheel/LuckyWheel.tsx:107` (12 rótulos com dado normal)
* Mudança: Com `meio = start + sliceAngle / 2`: escrever o rótulo ao longo do raio, `rotate(${meio <= 180 ? meio - 90 : meio + 90} …)`; raio do rótulo `RADIUS * 0.62` → `RADIUS * 0.6`; `fontSize="11"` → `"12"`; corte de 18 → 14 letras. Com mais de 24 prêmios não desenhar rótulos e listar os nomes em `text-caption` abaixo da roda. Manter `width="100%"`, `aspect-square` e o viewBox (travados em roletaResponsivaESeo.test.ts).
* Arquivos: src/components/luckywheel/LuckyWheel.tsx
* Aceite: `grep -c 'rotate(${start + sliceAngle / 2}' src/components/luckywheel/LuckyWheel.tsx` retorna 0; com 12 prêmios nenhum rótulo cruza a linha da fatia, em 375 e 1366 px.
* Impacto: A · Esforço: M · Risco: M
* Depende de: —
* Status: [x]

### E032 — Escrever "Raspe aqui" na superfície da raspadinha

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: A máscara cinza cobre 100% do card de 176 px, inclusive a instrução "Raspe para revelar seu prêmio…", e as 6 cartas parecem blocos de carregamento.
* Usuário percebe: A pessoa entende que são cartas para raspar.
* Evidência: `src/components/scratchcard/ScratchSurface.tsx:39`, `src/components/scratchcard/ScratchSurface.tsx:44`, `src/components/scratchcard/ScratchSurface.tsx:130`, `src/pages/ScratchCardPage.tsx:126` (todas as cartas disponíveis)
* Mudança: Em `paintMask`, depois do `fillRect` da linha 44, desenhar no canvas o texto "Raspe aqui" centralizado: `ctx.font = "600 16px <fonte do corpo>"`, `textAlign = "center"`, `textBaseline = "middle"`, `fillStyle = "hsl(220 30% 15%)"`. O texto sai junto com a raspagem. Manter o gradiente e o aria-label.
* Arquivos: src/components/scratchcard/ScratchSurface.tsx
* Aceite: `grep -c 'fillText' src/components/scratchcard/ScratchSurface.tsx | grep -c '^0$'` retorna 0; em 375, 1366 e no escuro cada carta não raspada mostra "Raspe aqui" com contraste ≥ 4,5:1.
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E033 — Tornar legível a carta Épica do álbum

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Raridade e código da carta Épica são brancos sobre lilás claro (invisíveis no claro); nas outras, `opacity-70/80` derruba o texto para 2,13 a 3,83:1.
* Usuário percebe: As cartas mais raras mostram raridade e código.
* Evidência: `src/components/cards/CardTile.tsx:9`, `src/components/cards/CardTile.tsx:34`, `src/components/cards/CardTile.tsx:36`, `src/components/cards/CardTile.tsx:56` (todas as cartas Épicas; código e raridade em todas)
* Mudança: Linha 9: `text-accent-foreground` → `text-foreground`. Linha 34: remover `uppercase tracking-wider opacity-70` e usar `min-w-0 truncate text-caption text-muted-foreground`. Linha 36: acrescentar `shrink-0` ao selo de quantidade. Linha 56: remover `uppercase tracking-wide opacity-80` e usar `text-caption font-medium text-foreground`.
* Arquivos: src/components/cards/CardTile.tsx
* Aceite: `grep -cE 'opacity-(70|80)|text-accent-foreground' src/components/cards/CardTile.tsx` retorna 0; código e raridade com contraste ≥ 4,5:1 nas 4 raridades, nos dois temas.
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E034 — Conter as palavras nas casas do bingo no celular

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Em 375 px cada casa tem cerca de 70 px e palavras como "Responda" e "treinamento" invadem a vizinha; a casa central repete "Livre" e o selo encosta no visto.
* Usuário percebe: Cada desafio da cartela fica dentro da própria casa.
* Evidência: `src/pages/BingoPage.tsx:272`, `src/pages/BingoPage.tsx:289`, `src/pages/BingoPage.tsx:294`, `src/pages/BingoPage.tsx:299` (25 casas)
* Mudança: Linha 289: `min-h-[86px] … p-2` → `min-w-0 min-h-[86px] … p-1.5 sm:p-2`. Linha 294: acrescentar `hyphens-auto break-words [overflow-wrap:anywhere] line-clamp-4` (a página já tem lang="pt-BR"). Linhas 298-299: na casa livre não renderizar o Badge, só o ícone Check. Envolver a tela em PageContainer largura leitura para a casa não passar de cerca de 145 px (hoje 380 px em 1920).
* Arquivos: src/pages/BingoPage.tsx
* Aceite: `grep -c 'text-caption">Livre</Badge>' src/pages/BingoPage.tsx` retorna 0; em 375 px nenhum texto passa da borda da casa, com dado normal e extremo.
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E035 — Impedir que textos longos dos duelos saiam do card e corrigir o contraste

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Nome longo empurra o oponente para fora (52 a 102 px em 1366, 376 a 426 px em 375); no escuro "Aceitar" tem 1,77:1 e, no claro, a inicial do avatar tem 2,54:1.
* Usuário percebe: O adversário aparece no card e o botão de aceitar pode ser lido.
* Evidência: `src/components/duels/DuelCard.tsx:83`, `src/components/duels/DuelCard.tsx:95`, `src/components/duels/DuelCard.tsx:96`, `src/components/duels/DuelCard.tsx:116`, `src/components/duels/DuelCard.tsx:120` (12 avatares no claro e 4 botões no escuro)
* Mudança: Linhas 83 e 95: `flex-1 text-center` → `min-w-0 flex-1 text-center`. Linha 116: tirar `italic` e acrescentar `break-words line-clamp-3`. Linhas 84 e 96: `bg-gradient-to-br from-… to-secondary … text-xl font-bold` → `bg-muted text-foreground … text-base font-semibold`. Linha 120: `className="flex-1 bg-success hover:bg-success/90"` → `variant="success" className="flex-1"`.
* Arquivos: src/components/duels/DuelCard.tsx
* Aceite: `grep -cE '"flex-1 text-center"|flex-1 bg-success|from-accent to-secondary' src/components/duels/DuelCard.tsx` retorna 0; com nome de 60 letras os dois lados ficam inteiros em 375 e 1366 px; "Aceitar" ≥ 4,5:1 no escuro.
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E036 — Corrigir cortes e sobreposição no detalhe do evento

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Em 375 px o selo de situação cobre o nome do desafio e o texto fica com cerca de 120 px; com texto longo, "60/120 desafios" some 42 px em 1366; item coletado cai para 2,26:1.
* Usuário percebe: O desafio inteiro e o que já foi coletado aparecem no celular.
* Evidência: `src/pages/SeasonalEventDetail.tsx:149`, `src/pages/SeasonalEventDetail.tsx:150`, `src/pages/SeasonalEventDetail.tsx:244`, `src/pages/SeasonalEventDetail.tsx:252`, `src/pages/SeasonalEventDetail.tsx:261`, `src/pages/SeasonalEventDetail.tsx:311` (todos os desafios em 375 px)
* Mudança: Linha 149: `flex-1` → `min-w-0 flex-1`. Linhas 150 e 261: acrescentar `flex-wrap` e `break-words` nos títulos; no Badge da linha 152, `shrink-0 whitespace-nowrap`. Linha 252: `flex items-start gap-4` → `flex flex-wrap items-start gap-3 sm:flex-nowrap sm:gap-4`. Linha 311: `flex-shrink-0` → `w-full sm:w-auto sm:shrink-0`. Linha 244: `opacity-60` → `bg-muted/40`.
* Arquivos: src/pages/SeasonalEventDetail.tsx
* Aceite: `grep -c 'isClaimed && "opacity-60"' src/pages/SeasonalEventDetail.tsx` retorna 0; em 375 px nenhum selo cobre texto e com título longo a página não corta nada em 1366 px.
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E037 — Organizar o conteúdo das casas do tabuleiro

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Com dado normal, "250 moedas / 250 XP / +2 casas" invade a casa vizinha em 375 px e quebra em 3 colunas em 1366; a casa atual tem 2,24 a 2,80:1 no escuro.
* Usuário percebe: Dá para ver o prêmio de cada casa e onde a pessoa está.
* Evidência: `src/components/board/BoardPath.tsx:11`, `src/components/board/BoardPath.tsx:61`, `src/components/board/BoardPath.tsx:68`, `src/components/board/BoardPath.tsx:70`, `src/components/board/BoardPath.tsx:71` (todas as casas)
* Mudança: Linha 71: `flex items-center gap-2 text-caption opacity-80` → `flex flex-wrap gap-x-2 text-caption text-muted-foreground`, com `whitespace-nowrap` em cada span. Linha 68: tirar `opacity-70` e usar `text-muted-foreground`. Linha 70: acrescentar `break-words text-foreground`. Linha 61: acrescentar `min-w-0`. Linha 11: `text-accent-foreground` → `text-foreground`.
* Arquivos: src/components/board/BoardPath.tsx
* Aceite: `grep -cE 'opacity-(70|80)|text-accent-foreground' src/components/board/BoardPath.tsx` retorna 0; em 375 px nenhum prêmio passa da borda da casa; textos ≥ 4,5:1 nos dois temas.
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E038 — Impedir que o detalhe da trilha saia da tela no celular

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Em 375 px, com conteúdo normal, a grade passa 59 px da tela: porcentagem, contador de pendentes e XP dos módulos ficam cortados (708 px com texto longo; em 1366 px os módulos passam por cima da coluna lateral).
* Usuário percebe: No celular a pessoa vê o próprio progresso e quanto vale cada módulo.
* Evidência: `src/pages/TrailDetail.tsx:313`, `src/pages/TrailDetail.tsx:315`, `src/pages/TrailDetail.tsx:457`, `src/pages/TrailDetail.tsx:414`, `src/pages/TrailDetail.tsx:428`
* Mudança: :313 `grid lg:grid-cols-12 gap-10` → `grid grid-cols-1 gap-6 lg:grid-cols-12`; :315 e :457 acrescentar `min-w-0`; :428 `grid gap-4` → `grid grid-cols-1 gap-4`; :414 `flex items-center justify-between` → `flex flex-wrap items-center justify-between gap-2` e o selo "Próximo" com `max-w-full` e texto interno em `<span className="truncate">`; títulos e descrições de módulo com `break-words`.
* Arquivos: src/pages/TrailDetail.tsx
* Aceite: `rg -N 'className="(grid lg:grid-cols-12 gap-10|lg:col-span-[48] space-y-8|grid gap-4)"' src/pages/TrailDetail.tsx | wc -l` retorna 0 (hoje: 5); em 375 px, `document.documentElement.scrollWidth` = 375 e nenhum número do card cortado
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E039 — Mostrar o placar e a escada de divisões inteiros no celular em Ligas

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Em 375 px a lista do placar passa 24 px do quadro (o XP de cada pessoa some e o nome é cortado sem reticências) e os ícones das divisões se sobrepõem e saem 3 px do cartão, porque a área de rolagem não limita a largura e a fileira não tem rolagem.
* Usuário percebe: No celular aparecem os pontos de cada colega.
* Evidência: `src/components/LeagueCard.tsx:311`, `src/components/LeagueCard.tsx:324`, `src/components/LeagueCard.tsx:339`, `src/components/LeagueCard.tsx:215`, `src/components/LeagueCard.tsx:223`, `src/components/LeagueCard.tsx:174`
* Mudança: :311 `h-[280px] px-3` → `h-[420px] px-1 [&>[data-radix-scroll-area-viewport]>div]:!block`; :324 `gap-4 p-4` → `gap-3 p-2`; :339 `flex-1 truncate` → `min-w-0 flex-1 truncate` com `title`; :342 coluna do XP com `shrink-0`; :215 fileira das divisões `justify-between px-4 py-6` → `gap-3 overflow-x-auto px-4 py-3`; :222 e :223 `shrink-0`; :174 cabeçalho → `flex flex-wrap items-start justify-between gap-3` com o bloco do nome `min-w-0`. O componente também aparece na Home: vale para as duas telas.
* Arquivos: src/components/LeagueCard.tsx
* Aceite: `rg -N 'ScrollArea className="h-\[280px\] px-3"|items-center justify-between px-4 py-6 relative' src/components/LeagueCard.tsx | wc -l` retorna 0 (hoje: 3); em 375 px o XP de cada linha aparece inteiro e nenhum ícone de divisão encosta em outro
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E040 — Corrigir textos apagados e selo invisível em Ligas no tema claro

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: O placar é um bloco cinza (`bg-black/20`) com "XP" a 1,68:1, posição a 2,01:1 e a própria pontuação a 2,67:1; o selo "+72%" é branco sobre verde a 10%.
* Usuário percebe: O placar volta a parecer ativo e os números ficam legíveis.
* Evidência: `src/components/LeagueCard.tsx:300`, `src/components/LeagueCard.tsx:346`, `src/components/LeagueCard.tsx:357`, `src/pages/Leagues.tsx:179`, `src/pages/Leagues.tsx:185`, `src/pages/Leagues.tsx:125`
* Mudança: `bg-black/20` → `bg-muted/40` (LeagueCard.tsx:124 e :300; Leagues.tsx:185 e :191); LeagueCard.tsx:346 remover `opacity-50`; :357 `text-primary/40` sai junto com o rodapé decorativo (:356-360); Leagues.tsx:125 `text-primary/60` e :179 `text-primary/70` → `text-muted-foreground`; `bg-white/5` → `bg-card`; `border-white/5`, `border-white/10` e `ring-white/10` → `border-border`/`ring-border`.
* Arquivos: src/components/LeagueCard.tsx, src/pages/Leagues.tsx
* Aceite: `rg -oN 'bg-black/20|text-primary/(40|60|70)|text-muted-foreground opacity-50|(bg|border|ring)-white/[0-9]+' src/components/LeagueCard.tsx src/pages/Leagues.tsx | wc -l` retorna 0 (hoje: 21); no claro, posição, nome e XP do placar com 4,5:1 ou mais
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E041 — Acomodar a barra de filtros de Trilhas sem cobrir o mapa de carreira

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Abas, seletor de 220 px e dois botões dividem uma linha sem quebra: em 1366 e em 1920 px o botão "Gerar trilha com IA" sai da barra e fica cortado atrás do cartão "Mapa de carreira".
* Usuário percebe: O gestor lê e clica no botão de criar trilha sem dificuldade.
* Evidência: `src/pages/LearningTrails.tsx:154`, `src/pages/LearningTrails.tsx:158`, `src/pages/LearningTrails.tsx:205`
* Mudança: :158 `flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4` → `flex flex-wrap items-center gap-3`; :205 `grid gap-6 sm:grid-cols-2` → `grid grid-cols-1 gap-4 sm:grid-cols-2` com `min-w-0` nos filhos (no celular, texto longo hoje estoura 515 px).
* Arquivos: src/pages/LearningTrails.tsx
* Aceite: `rg -N 'flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4|className="grid gap-6 sm:grid-cols-2"' src/pages/LearningTrails.tsx | wc -l` retorna 0 (hoje: 2); em 1366 e 1920 px nenhum botão ultrapassa a borda da barra
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E042 — Recolocar na tela a seta do calendário e os números da sequência do ponto no celular

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Em 375 px a seta "próximo mês" fica 40 px fora do cartão; os três números da sequência (36 px) se sobrepõem quando passam de 4 dígitos.
* Usuário percebe: No celular dá para avançar e voltar o mês.
* Evidência: `src/components/AttendanceCalendar.tsx:171`, `src/components/AttendanceCalendar.tsx:180`, `src/pages/Attendance.tsx:155`, `src/pages/Attendance.tsx:156`
* Mudança: AttendanceCalendar.tsx:171 `flex items-center justify-between` → `flex flex-wrap items-center justify-between gap-2`; :180 `min-w-[140px]` → `min-w-[120px]`; Attendance.tsx:156-158 `text-4xl` → `text-metrica` com `tabular-nums` e `min-w-0`; :155 `gap-4` → `gap-2`.
* Arquivos: src/components/AttendanceCalendar.tsx, src/pages/Attendance.tsx
* Aceite: `rg -oN 'min-w-\[140px\]|text-4xl' src/components/AttendanceCalendar.tsx src/pages/Attendance.tsx | wc -l` retorna 0 (hoje: 4); em 375 px a seta "Próximo mês" aparece inteira e é clicável
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E043 — Conter textos longos em Minhas missões, PDI, Mentoria, Clima e Feedback

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Com texto longo, o card de missão estoura 645 px em 375 e cria 338 px de rolagem lateral em 1366; o modelo de PDI estoura 586 px em 375 e cria 237 px de rolagem lateral em 1366; em Mentoria são 214 px em 1366 e o nome da pessoa é cortado em 289 px no celular; em Clima e Feedback a descrição sai do card.
* Usuário percebe: Descrição comprida quebra linha dentro do cartão e a página não rola para o lado.
* Evidência: `src/pages/MinhasMissoes.tsx:34`, `src/pages/MinhasMissoes.tsx:38`, `src/pages/Pdi.tsx:309`, `src/pages/Mentoria.tsx:110`, `src/pages/ClimateSurveys.tsx:64`, `src/pages/Feedback.tsx:115` (5 telas (também Pdi.tsx:313 e Mentoria.tsx:280))
* Mudança: MinhasMissoes.tsx:34 `flex items-start gap-3` → `flex min-w-0 flex-1 items-start gap-3`; :38 `space-y-1` → `min-w-0 flex-1 space-y-1 break-words`; texto de cada etapa com `min-w-0 break-words`; Pdi.tsx:309 `<div>` → `<div className="min-w-0 flex-1 break-words">`; :313 selo com `shrink-0`; :319 selo de ação com `max-w-full break-words`; Mentoria.tsx:110 `flex items-center gap-3` → `flex min-w-0 items-center gap-3` e o bloco pai (:157) `min-w-0`; :280, ClimateSurveys.tsx:64 e Feedback.tsx:115 acrescentar `break-words`.
* Arquivos: src/pages/MinhasMissoes.tsx, src/pages/Pdi.tsx, src/pages/Mentoria.tsx, src/pages/ClimateSurveys.tsx, src/pages/Feedback.tsx
* Aceite: `rg -N '^          <div className="flex items-start gap-3">|<p className="text-sm text-muted-foreground">\{mission.description\}|<CardDescription>\{survey.description\}|mt-1">\{cycle.description\}|<Badge variant="secondary">\{template.category\}' src/pages/MinhasMissoes.tsx src/pages/Pdi.tsx src/pages/Mentoria.tsx src/pages/ClimateSurveys.tsx src/pages/Feedback.tsx | wc -l` retorna 0 (hoje: 5); com conteúdo extremo, sem rolagem lateral em 375 e 1366 px nas 5 telas
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E044 — Fazer gráficos e números de Estatísticas caberem no card

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Dois gráficos têm largura presa em 455 px: ocupam 40% do card de 1150 px em 1366 e passam da borda em 375 (455 contra 277 px); 123.456.789 passa 31 px do card.
* Usuário percebe: O gráfico usa o espaço todo no computador e não some pela lateral no celular.
* Evidência: `src/pages/PersonalStats.tsx:185`, `src/components/stats/PersonalStatsCharts.tsx:107`, `src/components/ui/chart.tsx:49`, `src/pages/PersonalStats.tsx:171`, `src/components/ComboHistory.tsx:132` (2 gráficos sem w-full; 3 números que passam do card em 375)
* Mudança: Nos dois ChartContainer, `className="h-64"` → `className="aspect-auto h-64 w-full"`. No valor dos cards, `text-2xl font-bold` → `text-xl md:text-2xl font-bold tabular-nums truncate` com `title` do valor completo e `min-w-0` no item do grid. XP bônus: `+{totalBonusXp}` → `+{formatNumber(totalBonusXp)}` com `truncate`.
* Arquivos: src/pages/PersonalStats.tsx, src/components/stats/PersonalStatsCharts.tsx, src/components/ComboHistory.tsx
* Aceite: `rg -n 'className="h-64">$' src/pages/PersonalStats.tsx src/components/stats/PersonalStatsCharts.tsx | rg ChartContainer` retorna 0 linhas; em 1366 o gráfico mede a largura interna do card (cerca de 1102 px) e em 375 nada passa da borda, inclusive com 123.456.789.
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E045 — Corrigir os textos com código \u00e3 que aparecem crus na criação de missão

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Duas frases da tela mostram o código em vez da letra: "Quest n\u00e3o encontrada" e "Retomar o que voc\u00ea digitou?".
* Usuário percebe: A pessoa lê uma frase normal em vez de um código no meio da palavra.
* Evidência: `src/pages/QuestBuilder.tsx:394`, `src/pages/QuestBuilder.tsx:470` (2 textos em JSX puro (os que estão entre aspas funcionam)) · **NÃO VERIFICADO VISUALMENTE** (achado pelo código)
* Mudança: "Quest n\u00e3o encontrada" → "Missão não encontrada"; "Retomar o que voc\u00ea digitou?" → "Retomar o que você digitou?" (escrever a letra direta no JSX).
* Arquivos: src/pages/QuestBuilder.tsx
* Aceite: `rg -n 'Quest n\\u00e3o encontrada<|que voc\\u00ea digitou' src/pages/QuestBuilder.tsx` deve sair vazio (hoje devolve 2 linhas)
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E046 — Recuperar as letras perdidas no leitor de módulo da trilha

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: O leitor de módulo mostra "?" no lugar da letra acentuada em 10 linhas: "M?dulo conclu?do", "Pr?ximo:", "Fechar m?dulo".
* Usuário percebe: Quem conclui um módulo lê a mensagem certa, sem palavras quebradas.
* Evidência: `src/components/lms/ModuleViewer.tsx:846`, `src/components/lms/ModuleViewer.tsx:857`, `src/components/lms/ModuleViewer.tsx:901`, `src/components/lms/ModuleViewer.tsx:905`, `src/components/lms/ModuleViewer.tsx:911`, `src/components/lms/ModuleViewer.tsx:1001` (10 linhas no arquivo)
* Mudança: "M?dulo conclu?do" → "Módulo concluído"; "Pr?ximo:" → "Próximo:"; " ? nota 80%" → " · nota 80%"; "Fechar m?dulo e voltar a trilha" → "Fechar módulo e voltar à trilha"; "j? marcadas… m?dulo… dispon?vel… voc?" → "já marcadas… módulo… disponível… você"; "Voltar a trilha" → "Voltar à trilha"; "XP bonus" → "XP bônus".
* Arquivos: src/components/lms/ModuleViewer.tsx
* Aceite: `rg -n 'm\?dulo|M\?dulo|conclu\?do|Pr\?ximo|\? nota|j\? marcadas|dispon\?vel|Voltar a trilha|voltar a trilha|XP bonus' src/components/lms/ModuleViewer.tsx` deve sair vazio (hoje devolve 10 linhas)
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E047 — Corrigir o recibo do resgate na Loja

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Logo após gastar moedas o recibo mostra "? protocolo", "Aguardando aprovacao" e "Proximo passo… voce acompanha", e o histórico pode mostrar "RECOMPENSA_NÃO_IDENTIFICADA".
* Usuário percebe: A pessoa entende o que comprou e o que acontece depois, sem texto quebrado.
* Evidência: `src/pages/Shop.tsx:455`, `src/pages/Shop.tsx:463`, `src/pages/Shop.tsx:475`, `src/components/shop/PurchaseHistory.tsx:128` (4 textos) · **NÃO VERIFICADO VISUALMENTE** (achado pelo código)
* Mudança: "{nome} ? protocolo" → "{nome} · código"; "Aguardando aprovacao" → "Aguardando aprovação"; "Proximo passo: a equipe de RH avalia o pedido e voce acompanha" → "Próximo passo: a equipe de RH avalia o pedido e você acompanha"; "RECOMPENSA_NÃO_IDENTIFICADA" → "Recompensa sem nome". Atualizar o texto esperado em src/test/resgateComprovante.test.tsx:72. Na linha 453, `text-3xl font-black uppercase italic tracking-tighter` → `text-secao`.
* Arquivos: src/pages/Shop.tsx, src/components/shop/PurchaseHistory.tsx, src/test/resgateComprovante.test.tsx
* Aceite: `rg -n '\? protocolo|Aguardando aprovacao|Proximo passo|RECOMPENSA_N' src/pages/Shop.tsx src/components/shop/PurchaseHistory.tsx` deve sair vazio (hoje devolve 4 linhas)
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E048 — Dar coluna mínima às grades que estouram a tela no celular

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Em 375 px os cartões passam da borda e são cortados: 136 px em /admin, 26 px (532 px com nome longo) em /competencias/admin, 15 px (480 px) em /analytics e 593 px com nome longo em /clima/admin; em /competencias/admin somem os botões editar e excluir.
* Usuário percebe: No celular, os cartões cabem na tela e os botões de editar e excluir voltam a aparecer.
* Evidência: `src/pages/AdminPanel.tsx:247`, `src/pages/CompetenciasAdmin.tsx:264`, `src/pages/RealTimeAnalytics.tsx:141`, `src/pages/ClimateSurveyAdmin.tsx:135` (4 grades em 4 telas)
* Mudança: Acrescentar `grid-cols-1` antes do primeiro ponto de quebra: `grid md:grid-cols-2 lg:grid-cols-3 gap-3` → `grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3`; `grid gap-3 md:grid-cols-2` → `grid grid-cols-1 gap-3 md:grid-cols-2`; `grid lg:grid-cols-2 gap-6` → `grid grid-cols-1 lg:grid-cols-2 gap-6`; `grid gap-6 lg:grid-cols-[…]` → `grid grid-cols-1 gap-6 lg:grid-cols-[…]`.
* Arquivos: src/pages/AdminPanel.tsx, src/pages/CompetenciasAdmin.tsx, src/pages/RealTimeAnalytics.tsx, src/pages/ClimateSurveyAdmin.tsx
* Aceite: `rg -n 'className="grid (md:grid-cols-2 lg:grid-cols-3 gap-3|gap-3 md:grid-cols-2|lg:grid-cols-2 gap-6|gap-6 lg:grid-cols-\[minmax)' src/pages/AdminPanel.tsx src/pages/CompetenciasAdmin.tsx src/pages/RealTimeAnalytics.tsx src/pages/ClimateSurveyAdmin.tsx | wc -l` retorna 0; em 375 px, com nome de 80 letras, nenhum cartão dessas telas passa da borda.
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E049 — Limitar a lista de nomes do alerta “Atenção necessária” no painel do gestor

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: O alerta mostra todas as pessoas em risco como selos: com 115 nomes a caixa cresce milhares de pixels e tira os indicadores e as abas da tela; em 375 px, com só 7 nomes, já ocupa 355 px porque o botão rouba a largura.
* Usuário percebe: O gestor vê o aviso, os primeiros nomes e os números da equipe sem rolar uma parede de nomes.
* Evidência: `src/components/manager/ManagerComponents.tsx:114`, `src/components/manager/ManagerComponents.tsx:119`, `src/components/manager/ManagerComponents.tsx:121`, `src/pages/ManagerDashboard.tsx:216`
* Mudança: Linha 119: `atRiskMembers.map(…)` → `atRiskMembers.slice(0, 5).map(…)` com `className="max-w-[12rem] truncate"` e `title={member.name}`, mais um selo `+N pessoas` quando houver mais de 5 (a lista completa já abre em “Ver detalhes”). Linha 114: `flex items-start gap-3` → `flex flex-wrap items-start gap-3`; linha 116: `flex-1` → `min-w-0 flex-1 basis-56`; botão: `w-full sm:w-auto`.
* Arquivos: src/components/manager/ManagerComponents.tsx
* Aceite: `rg -n '\{atRiskMembers\.map\(member => <Badge' src/components/manager/ManagerComponents.tsx | wc -l` retorna 0; com 115 pessoas em risco o alerta tem no máximo 160 px em 1366 e 260 px em 375.
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E050 — Mostrar as abas escondidas do painel do gestor no celular

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Em 375 px só 2 das 10 abas aparecem: a barra quebra em várias linhas, mas tem 40 px de altura fixa, então as outras 8 ficam escondidas embaixo sem nenhum sinal de que existem.
* Usuário percebe: No celular, o gestor vê que há mais abas e chega em Equipe, Sucessão e Senhas arrastando para o lado.
* Evidência: `src/pages/ManagerDashboard.tsx:224`, `src/components/ui/tabs.tsx:18` (10 abas, 2 visíveis)
* Mudança: `<TabsList className="bg-muted/50 flex-wrap">` → `<TabsList className="bg-muted/50">`: volta a rolar de lado como nas outras telas, com a aba seguinte aparecendo cortada na borda.
* Arquivos: src/pages/ManagerDashboard.tsx
* Aceite: `rg -n 'TabsList className="[^"]*flex-wrap' src/pages/ManagerDashboard.tsx | wc -l` retorna 0; em 375 px as 10 abas ficam numa linha só e são alcançadas com rolagem horizontal.
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E051 — Corrigir os selos de ação apagados nos logs de auditoria

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Selos como “Atualização de Perfil” têm texto branco sobre azul bem claro e quase somem no tema claro; o mesmo par de cores vale para 5 tipos de ação (perfil, quest atualizada, departamento atualizado e os dois de kudos).
* Usuário percebe: Quem audita consegue ler qual ação foi feita em todas as linhas.
* Evidência: `src/components/audit/AuditTable.tsx:33`, `src/components/audit/AuditTable.tsx:39`, `src/components/audit/AuditTable.tsx:43`, `src/components/audit/AuditTable.tsx:44`, `src/components/audit/AuditTable.tsx:48` (5 ocorrências no arquivo)
* Mudança: `bg-secondary/20 text-secondary-foreground border-secondary/30` → `bg-secondary/10 text-foreground border-secondary/30`; `bg-accent/20 text-accent-foreground border-accent/30` → `bg-accent/10 text-foreground border-accent/30`.
* Arquivos: src/components/audit/AuditTable.tsx
* Aceite: `rg -n 'bg-(secondary|accent)/20 text-(secondary|accent)-foreground' src/components/audit/AuditTable.tsx | wc -l` retorna 0; todos os selos da coluna Ação com contraste ≥ 4,5:1 nos dois temas.
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E052 — Corrigir o cabeçalho e as abas do dashboard executivo no celular

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Em 375 px a data do cabeçalho é cortada na borda direita (“23, 09”), o título quebra em 2 linhas espremido pelos botões e as 4 abas mostram só ícones ($, pessoas, pulso, livro), sem nome nem para leitor de tela.
* Usuário percebe: No celular, a diretoria lê o título e a hora da atualização e sabe o que cada aba abre.
* Evidência: `src/pages/ExecutiveDashboard.tsx:91`, `src/pages/ExecutiveDashboard.tsx:95`, `src/pages/ExecutiveDashboard.tsx:103`, `src/pages/ExecutiveDashboard.tsx:119`, `src/pages/ExecutiveDashboard.tsx:122` (4 abas só com ícone)
* Mudança: Linha 91: `flex items-center justify-between` → `flex flex-wrap items-center justify-between gap-3`; h1 `text-2xl font-bold` → `text-xl font-bold sm:text-2xl`; selo da data: acrescentar `shrink-0 whitespace-nowrap`; linhas 119-122: `<span className="hidden sm:inline">Nome</span>` → `Nome` (a barra já rola de lado). “Visão C-Level” → “Visão da diretoria”.
* Arquivos: src/pages/ExecutiveDashboard.tsx
* Aceite: `rg -n 'hidden sm:inline|className="flex items-center justify-between"' src/pages/ExecutiveDashboard.tsx | wc -l` retorna 0; em 375 px a data aparece inteira e as abas têm nome visível.
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E053 — Alargar os seletores de período e soltar o botão Exportar nos painéis

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: O seletor de período corta o próprio valor (“Últimos 6…”, “Últimos 30…”) em 1366 e 1920, porque tem 140–144 px com ícone; no BI, em 375 px, o texto “Exportar” vaza para fora do botão.
* Usuário percebe: O gestor lê o período que está vendo e o botão Exportar aparece inteiro.
* Evidência: `src/pages/BIDashboard.tsx:168`, `src/pages/BIDashboard.tsx:170`, `src/pages/BIDashboard.tsx:180`, `src/pages/EngagementReports.tsx:135`, `src/components/analytics/FlowFunnelCard.tsx:57` (3 seletores)
* Mudança: BIDashboard: `w-full sm:w-[140px]` → `min-w-0 flex-1 sm:w-48 sm:flex-none` e `shrink-0` nos dois botões ao lado; EngagementReports: `w-36` → `w-48`, e linha 133 `flex items-center gap-3` → `flex flex-wrap items-center gap-3`; FlowFunnelCard: `w-[140px]` → `w-44 shrink-0`, com `flex-wrap` no CardHeader da linha 46.
* Arquivos: src/pages/BIDashboard.tsx, src/pages/EngagementReports.tsx, src/components/analytics/FlowFunnelCard.tsx
* Aceite: `rg -n 'SelectTrigger className="(w-36|w-\[140px\]|w-full sm:w-\[140px\])"' src/pages/BIDashboard.tsx src/pages/EngagementReports.tsx src/components/analytics/FlowFunnelCard.tsx | wc -l` retorna 0; “Últimos 12 meses” e “Últimos 30 dias” aparecem inteiros em 375, 1366 e 1920.
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E054 — Corrigir contadores e cabeçalho da Central de segurança

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Com lista vazia a aba mostra “Dispositivos0”, porque o zero é impresso como texto; com 120 itens o número vaza do círculo de 20 px; em 375 px o texto “Atualizar” encosta na borda do botão e o título quebra em 2 linhas.
* Usuário percebe: As abas mostram a quantidade certa, sem um zero grudado no nome, e o cabeçalho cabe no celular.
* Evidência: `src/pages/SecurityDashboard.tsx:105`, `src/pages/SecurityDashboard.tsx:107`, `src/pages/SecurityDashboard.tsx:118`, `src/pages/SecurityDashboard.tsx:120`, `src/components/security/SecurityOverviewTab.tsx:114` (2 zeros soltos; 2 selos)
* Mudança: Linha 118: `{devices?.length && <Badge…>}` → `{devices?.length ? <Badge…> : null}`; SecurityOverviewTab:114: `{stats?.unresolved_alerts && stats.unresolved_alerts > 0 && (` → `{(stats?.unresolved_alerts ?? 0) > 0 && (`; selos das linhas 118 e 120: `p-0` → `px-1.5 py-0`; linha 105: acrescentar `flex-wrap gap-3`; h1 `text-3xl font-bold` → `text-xl font-bold sm:text-2xl`, ícone `w-8 h-8` → `h-6 w-6 shrink-0`.
* Arquivos: src/pages/SecurityDashboard.tsx, src/components/security/SecurityOverviewTab.tsx
* Aceite: `rg -n 'devices\?\.length && |stats\?\.unresolved_alerts && stats' src/pages/SecurityDashboard.tsx src/components/security/SecurityOverviewTab.tsx | wc -l` retorna 0; sem dispositivos a aba mostra só “Dispositivos”; com 120, o número fica dentro do selo.
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E055 — Tornar legíveis os textos apagados, a pesquisa escolhida e as medalhas do ranking

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Texto com opacity-60, opacity-70, opacity-75, opacity-80 ou text-primary/40 mede de 1,82:1 a 3,24:1 no claro (trilha bloqueada 2,59; desafio resgatado 2,26; respondentes do clima 2,62; rodapé da liga 1,82). A pesquisa selecionada em /clima/admin mede 1,07:1 nas datas (roxo cheio com texto escuro) e a medalha do 3º lugar das equipes, 1,08:1.
* Usuário percebe: A explicação do bloqueio, a pesquisa escolhida e a posição no pódio ficam nítidas.
* Evidência: `src/components/engagement/diagnostics/PillarHeatmap.tsx:37`, `src/components/engagement/diagnostics/PillarHeatmap.tsx:39`, `src/pages/SeasonalEventDetail.tsx:244`, `src/components/trails/TrailCard.tsx:38`, `src/pages/ClimateSurveyAdmin.tsx:144`, `src/pages/CampaignTeamsDashboard.tsx:42` (14 pontos em 9 arquivos)
* Mudança: PillarHeatmap:37 "opacity-80" → "text-foreground"; :39 "opacity-75" → "text-muted-foreground"; ScoreBadge:24 "font-normal opacity-80" → "font-normal"; SeasonalEventDetail:244 "opacity-60" → "bg-muted/40"; TrailCard:38 "opacity-60 grayscale-[30%]" → "bg-muted/40" (o ícone da linha 43 continua apagado); LeagueCard:357 "text-primary/40" → "text-muted-foreground"; profile/ProfileAchievements:56 remover "opacity-70". ClimateSurveyAdmin:143 hover:bg-accent → hover:bg-muted; :144 "border-primary bg-accent" → "border-primary bg-primary/10". CampaignTeamsDashboard:40-42 e CampaignTeamRanking:32-34: PODIUM[0] → "bg-medal-ouro text-warning-foreground" e PODIUM[2] → "bg-warning/15 text-warning-strong" (PODIUM[1] não muda).
* Arquivos: PillarHeatmap, ScoreBadge, TrailCard, LeagueCard, ProfileAchievements (src/components); src/pages/SeasonalEventDetail.tsx, ClimateSurveyAdmin.tsx, CampaignTeamsDashboard.tsx, CampaignTeamRanking.tsx
* Aceite: `grep -nE 'opacity-(60 grayscale|70|75|80)|"opacity-60"|text-primary/40' src/components/engagement/diagnostics/PillarHeatmap.tsx src/components/engagement/diagnostics/ScoreBadge.tsx src/components/trails/TrailCard.tsx src/components/LeagueCard.tsx src/components/profile/ProfileAchievements.tsx src/pages/SeasonalEventDetail.tsx | wc -l` retorna 0 e `grep -nE 'bg-accent|text-medal-ouro-claro' src/pages/ClimateSurveyAdmin.tsx src/pages/CampaignTeamsDashboard.tsx src/pages/CampaignTeamRanking.tsx | wc -l` retorna 0
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E056 — Trazer de volta para a tela os botões Duplicar e Excluir das recompensas no celular

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Em 375 px a linha de cada recompensa passa 115 px da largura da tela (143 px com nome longo): Duplicar e Excluir ficam fora da área visível e sem rolagem.
* Usuário percebe: Quem administra a loja pelo celular volta a conseguir duplicar e excluir uma recompensa.
* Evidência: `src/components/shop-admin/RewardsManager.tsx:115`, `src/components/shop-admin/RewardsManager.tsx:135`, `src/components/shop-admin/RewardsManager.tsx:136`, `src/components/shop-admin/RewardsManager.tsx:151`, `src/components/shop-admin/RewardsManager.tsx:179` (12 linhas da lista, todas cortadas; mesma estrutura em PromotionsManager.tsx:134-166 (lida só no código))
* Mudança: Em RewardsManager e PromotionsManager: lista "grid gap-3" → "grid grid-cols-1 gap-3"; linha "flex items-center justify-between" → "flex flex-wrap items-center justify-between gap-3"; bloco da esquerda "flex items-center gap-3" → "flex min-w-0 flex-1 basis-60 items-center gap-3"; a div do texto ganha "min-w-0"; "flex items-center gap-2" do nome → "flex flex-wrap items-center gap-2" com "line-clamp-2" no nome; ações "flex items-center gap-2" → "ml-auto flex shrink-0 items-center gap-1". No cabeçalho das duas abas, "flex justify-between items-center" → "flex flex-wrap items-center justify-between gap-3".
* Arquivos: src/components/shop-admin/RewardsManager.tsx, src/components/shop-admin/PromotionsManager.tsx
* Aceite: `rg -n "\"flex items-center justify-between\"|\"flex justify-between items-center\"|\"grid gap-3\"" src/components/shop-admin/RewardsManager.tsx src/components/shop-admin/PromotionsManager.tsx | wc -l` retorna 0 (hoje: 6). Em 375 px os três botões aparecem inteiros em todas as linhas, inclusive com nome de 100 caracteres.
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E057 — Deixar legíveis os selos de estado do quiz, dos pedidos e das promoções

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: No tema escuro, "Fácil/Médio/Difícil" ficam com contraste 1,29:1 (visto em 12 linhas); no claro, "Pendente", "Entregue", "Cancelado", "Ativa" e "Expirada" da loja são texto branco sobre fundo quase branco, de 1,07:1 a 1,18:1 (calculado pelo código).
* Usuário percebe: Dá para ler a dificuldade da pergunta e saber se o pedido está pendente, entregue ou cancelado.
* Evidência: `src/pages/QuizAdmin.tsx:39`, `src/pages/QuizAdmin.tsx:150`, `src/components/shop-admin/PurchasesManager.tsx:41`, `src/components/shop-admin/PurchasesManager.tsx:153`, `src/components/shop-admin/PromotionsManager.tsx:92` (3 selos no quiz, 4 estados de pedido e 4 de promoção; o selo padrão ("Ativa", "Aberto") também fica em 3,3:1 no escuro)
* Mudança: QuizAdmin: trocar o campo color por variant easy→"success", medium→"warning", hard→"danger" e usar &lt;Badge variant={diffConfig?.variant ?? "neutral"}>. PurchasesManager: color → variant pending→"warning", approved→"info", delivered→"success", cancelled→"danger"; &lt;Badge variant={config.variant}> sem "text-white". PromotionsManager: Inativa→"neutral", Agendada→"info", Expirada→"danger", Ativa→"success"; &lt;Badge variant={status.variant}>.
* Arquivos: src/pages/QuizAdmin.tsx, src/components/shop-admin/PurchasesManager.tsx, src/components/shop-admin/PromotionsManager.tsx
* Aceite: `rg -n "text-white|color: 'bg-(success|warning|destructive)/10" src/pages/QuizAdmin.tsx src/components/shop-admin/PurchasesManager.tsx src/components/shop-admin/PromotionsManager.tsx | wc -l` retorna 0 (hoje: 7). Os selos passam de 4,5:1 nos dois temas em 1366 px (os de tom claro dependem também do token de texto já registrado no item 3).
* Impacto: A · Esforço: P · Risco: B
* Depende de: E002
* Status: [x]

### E058 — Fazer o cartão de missão caber no celular

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Em 375 px o cartão da missão passa 58 px da tela (564 px com título longo) e corta os botões de desligar, editar e excluir.
* Usuário percebe: O gestor consegue editar, desligar e excluir qualquer missão pelo celular.
* Evidência: `src/pages/MissoesDepartamentoAdmin.tsx:353`, `src/pages/MissoesDepartamentoAdmin.tsx:355`, `src/pages/MissoesDepartamentoAdmin.tsx:356`, `src/pages/MissoesDepartamentoAdmin.tsx:360`, `src/pages/MissoesDepartamentoAdmin.tsx:378` (1 estrutura, repetida em todas as missões)
* Mudança: "grid gap-3 md:grid-cols-2" → "grid grid-cols-1 gap-3 md:grid-cols-2"; Card ganha "min-w-0"; "flex items-start gap-3 p-4" → "flex flex-wrap items-start gap-3 p-4 sm:flex-nowrap"; bloco de texto "min-w-0 flex-1 space-y-1.5" → "min-w-0 flex-1 basis-48 space-y-1.5"; título "truncate" → "line-clamp-2"; ações "flex shrink-0 items-center gap-1" → "ml-auto flex shrink-0 items-center gap-1".
* Arquivos: src/pages/MissoesDepartamentoAdmin.tsx
* Aceite: `rg -n "\"grid gap-3 md:grid-cols-2\"|\"flex items-start gap-3 p-4\"" src/pages/MissoesDepartamentoAdmin.tsx | wc -l` retorna 0 (hoje: 2). Em 375 px, com título de 100 caracteres, a borda direita do cartão fica dentro da tela e os três botões aparecem inteiros.
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E059 — Dar largura ao texto das linhas de perguntas do quiz e de atributos no celular

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Em 375 px as ações ocupam a mesma linha do texto: sobram cerca de 60 px para o enunciado da pergunta e para o nome do atributo ("Camp…"), o selo "Obrigatório" fica embaixo da seta e o botão "Nova pergunta" sai da tela.
* Usuário percebe: No celular dá para ler qual pergunta ou atributo está sendo editado e criar uma pergunta nova.
* Evidência: `src/pages/QuizAdmin.tsx:123`, `src/pages/QuizAdmin.tsx:148`, `src/pages/QuizAdmin.tsx:150`, `src/pages/QuizAdmin.tsx:151`, `src/components/admin/DemographicAttributesManager.tsx:321`, `src/components/admin/DemographicAttributesManager.tsx:322` (12 linhas em cada tela)
* Mudança: QuizAdmin: botões do topo "flex gap-2" → "flex flex-wrap gap-2"; linha "flex items-start gap-4" → "flex flex-wrap items-start gap-3 sm:flex-nowrap sm:gap-4"; texto "flex-1 min-w-0" → "min-w-0 flex-1 basis-[calc(100%-4rem)] sm:basis-0"; ações "flex items-center gap-2" → "ml-auto flex shrink-0 items-center gap-1". DemographicAttributesManager: texto "min-w-0 flex-1" → "min-w-0 basis-full sm:flex-1 sm:basis-0"; ações "flex items-center gap-1" → "ml-auto flex shrink-0 items-center gap-1".
* Arquivos: src/pages/QuizAdmin.tsx, src/components/admin/DemographicAttributesManager.tsx
* Aceite: `rg -n "<div className=\"flex gap-2\">|\"flex items-start gap-4\"|<div className=\"min-w-0 flex-1\">" src/pages/QuizAdmin.tsx src/components/admin/DemographicAttributesManager.tsx | wc -l` retorna 0 (hoje: 3). Em 375 px o texto ocupa ao menos 230 px, nenhum selo encosta em botão e "Nova pergunta" aparece inteira.
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E060 — Deixar visível o ícone de calendário dos campos de data no tema escuro

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: O site não informa ao navegador que está no escuro (0 declarações de color-scheme no CSS), então o ícone de calendário dos campos de data sai preto sobre fundo quase preto.
* Usuário percebe: No tema escuro dá para ver onde tocar para escolher a data.
* Evidência: `src/index.css:106`, `src/index.css:185`, `src/components/auction/AuctionAdminForm.tsx:187`, `src/components/auction/AuctionAdminForm.tsx:196`, `src/pages/WagerQuestionAdminPage.tsx:408` (0 declarações de color-scheme em src/)
* Mudança: Em src/index.css: no bloco ":root" (linha 106) acrescentar "color-scheme: light;" e no bloco ".dark" (linha 185) acrescentar "color-scheme: dark;".
* Arquivos: src/index.css
* Aceite: `rg --files-without-match 'color-scheme: dark' src/index.css | wc -l` retorna 0 (hoje: 1). Em 375 e 1366 px, no escuro, o ícone do calendário aparece claro em "Início", "Término" e "Data".
* Impacto: M · Esforço: P · Risco: M
* Depende de: —
* Status: [x]

### E061 — Tornar legível a mensagem de resposta de cada entrega no detalhe da assinatura

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: A mensagem de erro/resposta da entrega é escrita em branco sobre fundo rosa claro, com contraste de 1,15:1 no tema claro (12 ocorrências na captura), e com texto longo passa da borda do card em 375 px.
* Usuário percebe: Quem investiga uma falha de integração consegue ler o motivo do erro.
* Evidência: `src/pages/WebhookSubscriptionDetail.tsx:506`, `src/pages/WebhookSubscriptionDetail.tsx:452`, `src/pages/WebhookSubscriptionDetail.tsx:461` (1 linha de código, 12 textos na tela)
* Mudança: Na linha 506: `text-xs mt-2 text-destructive-foreground/90` → `text-xs mt-2 text-foreground break-words`. O vermelho continua no ícone, na borda e no fundo do card.
* Arquivos: src/pages/WebhookSubscriptionDetail.tsx
* Aceite: `rg -n 'text-destructive-foreground/90' src/pages/WebhookSubscriptionDetail.tsx` retorna 0 (hoje 1); contraste da mensagem ≥ 4,5:1 nos temas claro e escuro; em 375 px nenhuma mensagem passa da borda do card.
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E062 — Deixar o cabeçalho das telas técnicas quebrar linha no celular

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: Em 375 px a fila de botões do cabeçalho não quebra e sai da tela: some "Nova assinatura" em integrações, 4 dos 5 atalhos do runbook, "Error budget 30d" em confiabilidade e Atualizar/CSV/Metas SLA em incidentes; onde o Voltar fica ao lado do título, os dois viram colunas de 3 linhas.
* Usuário percebe: No celular, todos os botões do topo ficam visíveis e o título volta a caber.
* Evidência: `src/pages/WebhooksAdmin.tsx:173`, `src/pages/SecurityRunbook.tsx:362`, `src/pages/ReliabilitySLO.tsx:115`, `src/pages/IncidentMetrics.tsx:173`, `src/pages/AdminTelemetria.tsx:236`, `src/pages/SecurityDigests.tsx:100` (5 filas de botões e 4 telas com Voltar ao lado do título)
* Mudança: Fila de botões: `flex items-center gap-2` (ou `flex gap-2`) → `flex flex-wrap items-center gap-2` em WebhooksAdmin:183, SecurityRunbook:362, ReliabilitySLO:115, IncidentMetrics:173, AdminTelemetria:236. WebhooksAdmin:173 `flex items-center justify-between gap-3` → `flex flex-wrap items-center justify-between gap-4`, e o quadrado do ícone (175) ganha `shrink-0`. Voltar acima do título: o contêiner `flex items-center gap-3` → `flex flex-col items-start gap-1` em WebhooksExecutive:69, SecurityDigests:100, ReliabilitySLO:103 e ErrorBudget:189. Em WebhooksAdmin, o cabeçalho do card da tabela (276) e o grupo do filtro (278) também ganham `flex-wrap`. Ao mexer em WebhooksAdmin, SecurityRunbook e WebhooksExecutive, trocar o `container mx-auto` da raiz por `PageContainer` largura padrao.
* Arquivos: src/pages/WebhooksAdmin.tsx, src/pages/WebhooksExecutive.tsx, src/pages/SecurityRunbook.tsx, src/pages/SecurityDigests.tsx, src/pages/ReliabilitySLO.tsx, src/pages/ErrorBudget.tsx, src/pages/IncidentMetrics.tsx, src/pages/AdminTelemetria.tsx
* Aceite: Em 375 px, nas 8 telas, todo botão do cabeçalho termina antes de x = 359 e o Voltar ocupa uma linha só. `rg -n 'className="flex gap-2"' src/pages/SecurityRunbook.tsx` retorna 0 (hoje 1).
* Impacto: M · Esforço: M · Risco: B
* Depende de: —
* Status: [x]

## Onda 2 — Fundação

### E063 — Criar os 8 papéis de texto como token

* Onda: 2 Fundação
* Tipo: Padronização
* Problema: Os tamanhos são escolhidos à mão em cada tela: 14 classes de tamanho em 3.843 usos e só `text-caption` tem nome de papel.
* Usuário percebe: Títulos, textos e números passam a ter sempre o mesmo tamanho em todas as telas.
* Evidência: `tailwind.config.ts:252`, `src/lib/utils.ts:11` (3.843 usos em 494 arquivos; 14 tamanhos) · não se aplica conferência na tela
* Mudança: acrescentar em `fontSize`: `titulo` 1.5rem/2rem 700, `secao` 1.125rem/1.5rem 600, `bloco` 1rem/1.5rem 600, `corpo` 0.875rem/1.25rem, `metrica` 1.75rem/2rem 700, `leitura` 1rem/1.625rem, `vitrine` 2.25rem/2.5rem 700 (seção 2 do PADRÃO) e registrar os 7 nomes em `extendTailwindMerge`
* Arquivos: tailwind.config.ts, src/lib/utils.ts, src/test/escalaTipografica.test.ts
* Aceite: `bunx vitest run src/test/escalaTipografica.test.ts` verde com asserção dos 8 papéis e de que `cn("text-corpo text-primary")` mantém as duas classes
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E064 — Alinhar os títulos sem classe (h1, h2, h3) à escala

* Onda: 2 Fundação
* Tipo: Ajuste
* Problema: Título sem classe própria cresce com a tela: `h1` vai a 36 px, `h2` a 30 px e `h3` a 24 px no computador.
* Usuário percebe: Título de seção deixa de competir com o título da página.
* Evidência: `src/index.css:283`, `src/index.css:284`, `src/index.css:285` (3 regras globais)
* Mudança: `h1` → `text-titulo`; `h2` → `text-secao`; `h3` → `text-bloco`, sem prefixo `md:`
* Arquivos: src/index.css
* Aceite: `grep -nE '^ *h[123] .*md:text' src/index.css` retorna 0 linhas
* Impacto: A · Esforço: P · Risco: M
* Depende de: E063
* Status: [x]

### E065 — Clarear o laranja quando ele é texto no tema escuro

* Onda: 2 Fundação
* Tipo: Correção
* Problema: No tema escuro, que é o padrão, texto em `text-primary` tem contraste de 3,09:1 no card; o mínimo é 4,5:1.
* Usuário percebe: Links, números e destaques em laranja ficam legíveis no tema escuro.
* Evidência: `src/index.css:194`, `tailwind.config.ts:30` (595 usos de `text-primary`; 83 das 92 telas têm texto de baixo contraste em 1366 px no escuro)
* Mudança: criar `--primary-text` (claro 24 95% 34%, escuro 24 90% 53%) e, em `tailwind.config.ts`, `textColor.primary.DEFAULT` = `hsl(var(--primary-text))`, mantendo `bg-primary` e `border-primary` como estão
* Arquivos: src/index.css, tailwind.config.ts
* Aceite: teste de contraste por token (padrão de `src/test/altoContrastePorTokens.test.ts`): `--primary-text` sobre `--card` e `--muted` ≥ 4,5 nos dois temas
* Impacto: A · Esforço: P · Risco: M
* Depende de: —
* Status: [x]

### E066 — Clarear o vermelho de erro quando ele é texto no tema escuro

* Onda: 2 Fundação
* Tipo: Correção
* Problema: No tema escuro, mensagem de erro em `text-destructive` tem contraste de 2,81:1 no card.
* Usuário percebe: Mensagens de erro e alertas podem ser lidos sem esforço no tema escuro.
* Evidência: `src/index.css:210`, `tailwind.config.ts:47` (463 usos de `text-destructive`)
* Mudança: criar `--destructive-text` (claro 0 70% 45%, escuro 0 85% 68%) e apontar `textColor.destructive.DEFAULT` para ele
* Arquivos: src/index.css, tailwind.config.ts
* Aceite: teste de contraste: `--destructive-text` sobre `--card` e `--muted` ≥ 4,5 nos dois temas
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E067 — Clarear o azul secundário quando ele é texto no tema escuro

* Onda: 2 Fundação
* Tipo: Correção
* Problema: Texto em `text-secondary` tem 3,98:1 no card escuro.
* Usuário percebe: Selos e textos informativos em azul ficam legíveis no escuro.
* Evidência: `src/index.css:196`, `tailwind.config.ts:34`
* Mudança: criar `--secondary-text` (claro 215 90% 42%, escuro 210 100% 60%) e apontar `textColor.secondary.DEFAULT` para ele
* Arquivos: src/index.css, tailwind.config.ts
* Aceite: teste de contraste: `--secondary-text` sobre `--card` e `--muted` ≥ 4,5 nos dois temas
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E068 — Escurecer o verde de sucesso no tema claro

* Onda: 2 Fundação
* Tipo: Ajuste
* Problema: Verde de sucesso sobre o próprio fundo suave dá 4,25:1 no tema claro (e 3,92:1 sobre `muted`).
* Usuário percebe: "Concluído", "Pontual" e valores positivos ficam mais fáceis de ler.
* Evidência: `src/index.css:120` (328 usos de `text-success`)
* Mudança: `--success: 150 70% 30%` → `150 70% 27%`
* Arquivos: src/index.css
* Aceite: teste de contraste: `--success` sobre `--card`, `--muted` e `success/10` ≥ 4,5 no tema claro
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E069 — Declarar as cores de XP, moedas e sequência

* Onda: 2 Fundação
* Tipo: Correção
* Problema: `--xp`, `--coins` e `--streak` são usados e nunca foram declarados: a barra de XP do menu não tem cor nenhuma (fundo computado: `none`).
* Usuário percebe: A barra de progresso de nível volta a aparecer e moedas e sequência ganham cor.
* Evidência: `tailwind.config.ts:71`, `tailwind.config.ts:75`, `tailwind.config.ts:79`, `src/index.css:823`, `src/components/sidebar/SidebarUserStats.tsx:135`, `src/components/RewardsShop.tsx:108` (34 usos (xp 14, coins 9, streak 11))
* Mudança: declarar `--xp`, `--coins`, `--streak` e os respectivos `-foreground` nos dois temas, com os valores da seção 3 do PADRÃO
* Arquivos: src/index.css
* Aceite: em `/`, `getComputedStyle(document.querySelector(".xp-bar")).backgroundImage` é diferente de `none`
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E070 — Declarar as cores de prata e bronze do ranking

* Onda: 2 Fundação
* Tipo: Correção
* Problema: `--silver` e `--bronze` são usados no pódio e nunca foram declarados, então 2º e 3º lugares ficam sem cor.
* Usuário percebe: O pódio mostra ouro, prata e bronze de verdade.
* Evidência: `tailwind.config.ts:101`, `tailwind.config.ts:105`, `src/index.css:873`, `src/index.css:880`, `src/components/KudosRanking.tsx:116`, `src/components/KudosRanking.tsx:118` (14 usos em 3 arquivos) · **NÃO VERIFICADO VISUALMENTE** (achado pelo código)
* Mudança: declarar `--silver`, `--silver-foreground`, `--bronze`, `--bronze-foreground` nos dois temas (seção 3 do PADRÃO)
* Arquivos: src/index.css
* Aceite: `for v in silver silver-foreground bronze bronze-foreground; do grep -q "^ *--$v:" src/index.css || echo $v; done | wc -l` retorna 0
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E071 — Declarar as cores do menu lateral e do cartão elevado

* Onda: 2 Fundação
* Tipo: Correção
* Problema: `bg-sidebar`, `border-sidebar-border` e similares não existem na configuração e `--elevated` não tem valor: o menu está sem fundo e deixa o que está atrás aparecer.
* Usuário percebe: O menu lateral ganha fundo sólido e leitura limpa.
* Evidência: `src/components/AppSidebar.tsx:35`, `tailwind.config.ts:66`, `src/components/ui/card.tsx:20` (20 usos em 5 arquivos do menu + 1 no Card)
* Mudança: acrescentar `sidebar` (DEFAULT, border, foreground, accent, accent-foreground) em `colors` apontando para `--card`, `--border`, `--foreground`, `--muted`; declarar `--elevated` e `--elevated-hover`; trocar `bg-sidebar/70 backdrop-blur-2xl` por `bg-sidebar`
* Arquivos: tailwind.config.ts, src/index.css, src/components/AppSidebar.tsx
* Aceite: em `/`, `getComputedStyle(document.querySelector("#main-nav")).backgroundColor` tem opacidade 1
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E072 — Criar a cor semântica de informação

* Onda: 2 Fundação
* Tipo: Correção
* Problema: `text-info`, `bg-info` e `border-info` são usados e não existem; o azul cru `blue-500` faz esse papel no resto do sistema.
* Usuário percebe: Avisos informativos passam a ter sempre a mesma cor azul.
* Evidência: `src/components/audit/AuditTable.tsx:32`, `src/components/analytics/AnalyticsStatsCards.tsx:22`, `src/pages/AuditLogs.tsx:162` (13 usos em 3 arquivos sem efeito)
* Mudança: criar `info` em `colors` (DEFAULT = `--secondary`, foreground = `--secondary-foreground`) e `textColor.info` = `--secondary-text`
* Arquivos: tailwind.config.ts
* Aceite: em /audit o selo "user_login" tem cor de fundo diferente de transparente
* Impacto: M · Esforço: P · Risco: B
* Depende de: E067
* Status: [x]

### E073 — Criar a largura "larga" e a margem lateral padrão da página

* Onda: 2 Fundação
* Tipo: Padronização
* Problema: `PageContainer` tem 2 larguras e nenhuma margem lateral; 82 das 92 páginas não o usam e escrevem a própria largura.
* Usuário percebe: O conteúdo fica alinhado com o título em todas as telas, sem encostar na borda do monitor.
* Evidência: `src/lib/larguraDaPagina.ts:5`, `src/components/navigation/PageContainer.tsx:19` (10 de 92 arquivos de página usam `PageContainer`; 16 telas encostam nas duas bordas em 1920 px)
* Mudança: acrescentar `larga: "max-w-screen-2xl"` e, no componente, `px-4 md:px-6 xl:px-8`; tirar `px-6 md:px-12` do cabeçalho do `PageShell`
* Arquivos: src/lib/larguraDaPagina.ts, src/components/navigation/PageContainer.tsx, src/components/navigation/PageShell.tsx
* Aceite: em 1366 px o título e o primeiro card de /leilao começam no mesmo x
* Impacto: A · Esforço: P · Risco: M
* Depende de: —
* Status: [x]

### E074 — Reduzir os cantos arredondados a 4 medidas

* Onda: 2 Fundação
* Tipo: Padronização
* Problema: Os cantos vão de 9,6 a 40 px em 25 variações, com frações como 11,6 e 21,6 px.
* Usuário percebe: Cards, botões e campos passam a ter o mesmo desenho de canto em todas as telas.
* Evidência: `tailwind.config.ts:127`, `src/index.css:155` (1.721 usos, 25 variações; 62% já nos degraus sm/md/lg/full)
* Mudança: `sm` 8 px, `md` 12 px, `lg` 16 px; `xl`, `2xl` e `3xl` viram apelidos de 16 px nesta etapa para não exigir troca em massa
* Arquivos: tailwind.config.ts
* Aceite: o CSS gerado por `bun run build` traz `border-radius` só de 8, 12, 16 px e 9999px para as classes `rounded-*` nomeadas
* Impacto: M · Esforço: P · Risco: M
* Depende de: —
* Status: [x]

### E075 — Reduzir as sombras a 3 níveis

* Onda: 2 Fundação
* Tipo: Padronização
* Problema: Há 71 sombras distintas; só 44% dos usos estão em `sm`, `md`, `lg` ou `none`.
* Usuário percebe: As telas ficam mais limpas e fica claro o que está na frente do quê.
* Evidência: `tailwind.config.ts:135`, `src/components/ui/card.tsx:31`, `src/components/NotificationCenter.tsx:451` (374 usos; 89 de `xl/2xl/3xl/inner`)
* Mudança: `shadow-xl`, `shadow-2xl`, `shadow-3xl` → `shadow-lg` em modal e menu flutuante, `shadow-sm` em card; `shadow-inner` sai
* Arquivos: padrão de busca `shadow-(xl|2xl|3xl|inner)` em src/
* Aceite: `grep -rnoE '\bshadow-(xl|2xl|3xl|inner)\b' src --include=*.tsx | wc -l` retorna 0
* Impacto: M · Esforço: M · Risco: B
* Depende de: —
* Status: [x]

### E076 — Dar nome às camadas de sobreposição

* Onda: 2 Fundação
* Tipo: Padronização
* Problema: As camadas vão de 0 a 9999 em 13 valores, e aviso, tour, faixa de conexão e modal disputam a frente.
* Usuário percebe: Avisos e janelas nunca mais aparecem atrás de outro elemento.
* Evidência: `src/components/ui/toast.tsx:17`, `src/components/lms/ModuleViewer.tsx:820`, `src/components/mobile/NetworkStatusBar.tsx:44`, `src/components/onboarding/TourSpotlight.tsx:195`, `src/components/navigation/TopLoadingBar.tsx:78`, `src/components/AtualizacaoDoApp.tsx:133` (176 usos; 22 fora da escala)
* Mudança: criar `zIndex` em `tailwind.config.ts` (raised 10, sticky 20, nav 40, overlay 50, toast 60, skip 70) e trocar `z-[60]`, `z-[95]`, `z-[100]`, `z-[9998]`, `z-[9999]` e `zIndex: 9999`: modal → `z-overlay`; avisos, faixas e barra de carregamento → `z-toast`; atalhos de teclado e tour → `z-skip`. O visualizador de aula vai para `z-nav`, para a confirmação de saída abrir na frente
* Arquivos: tailwind.config.ts e os arquivos com `z-[`
* Aceite: `grep -rnE 'z-\[[0-9]+\]|zIndex: 9999' src --include=*.tsx | wc -l` retorna 0
* Impacto: M · Esforço: M · Risco: M
* Depende de: —
* Status: [x]

## Onda 3 — Fontes e proporções globais

### E077 — Reduzir a altura do cabeçalho das páginas

* Onda: 3 Fontes e proporções globais
* Tipo: Ajuste
* Problema: O cabeçalho ocupa de 174 a 226 px (título de 30 px, subtítulo de 18 px) e mais 64 px de faixa vazia acima: em 1366×768 o conteúdo só começa em y=278.
* Usuário percebe: Aparece quase um terço a mais de conteúdo útil sem rolar.
* Evidência: `src/components/navigation/PageShell.tsx:118`, `src/components/navigation/PageShell.tsx:135`, `src/components/navigation/PageShell.tsx:144`, `src/components/navigation/PageShell.tsx:183`, `src/components/navigation/PageShell.tsx:197` (46 rotas com cabeçalho de 174 px ou mais; 60 das 92 com título de 30 px)
* Mudança: seta sentinela `h-16` → `h-px`; `pt-8 pb-8` → `py-4`; `mb-8` → `mb-6`; título `text-3xl` → `text-titulo`; subtítulo `mt-3 text-lg leading-relaxed` → `mt-1 text-corpo`; ícone `p-3 rounded-2xl` → `p-2 rounded-md`; `shadow-xl` sai
* Arquivos: src/components/navigation/PageShell.tsx e src/test/cabecalhoStickyFoco.test.ts
* Aceite: em 1366×768, em /loja e /manager, `#main-content` começa em y menor ou igual a 130
* Impacto: A · Esforço: M · Risco: M
* Depende de: E063
* Status: [x]

### E078 — Dar margem lateral às telas que encostam nas bordas

* Onda: 3 Fontes e proporções globais
* Tipo: Ajuste
* Problema: 16 telas de trabalho começam no pixel 0 e terminam no último pixel da janela em 1920 px, sem margem nem largura máxima.
* Usuário percebe: O conteúdo fica centralizado e com a mesma margem em todas as telas, inclusive no monitor grande.
* Evidência: `src/pages/MinhasMissoes.tsx:191`, `src/pages/MinhasTarefas.tsx:222`, `src/pages/MissoesDepartamentoAdmin.tsx:146`, `src/pages/ActionPlans.tsx:195`, `src/pages/TournamentsPage.tsx:116`, `src/pages/PredictionMarketsPage.tsx:107` (16 rotas: /missoes/admin, /admin, /engajamento/diagnostico, /guerra-departamentos, /engajamento/nr1, /minhas-missoes, /minhas-tarefas, /previsoes, /raspadinha, /relampago, /chefao, /engajamento/opinioes, /planos-acao, /previsoes/admin, /torneios, /competencias/admin)
* Mudança: envolver o conteúdo do `PageShell` em `<PageContainer>`: `largura="larga"` em /admin e /engajamento/diagnostico, `largura="padrao"` nas demais; tirar o `px-*` próprio que sobrar. Tela que já foi envolvida por outra etapa fica como está.
* Arquivos: as páginas das 16 rotas (caminho → arquivo em src/App.tsx)
* Aceite: em 1920 px, nas 16 rotas, o primeiro card começa em x maior que 24 e termina antes de x = 1896
* Impacto: A · Esforço: M · Risco: B
* Depende de: E073
* Status: [x]

### E079 — Trocar o peso ultra-negrito por negrito

* Onda: 3 Fontes e proporções globais
* Tipo: Ajuste
* Problema: `font-black` (900) aparece 331 vezes em 42 arquivos, inclusive em rótulo de 12 px.
* Usuário percebe: Os textos deixam de gritar todos ao mesmo tempo e o que importa volta a se destacar.
* Evidência: `src/components/LeagueCard.tsx:147`, `src/pages/Shop.tsx:313`, `src/components/goals/GoalCard.tsx:111`, `src/components/NotificationCenter.tsx:131` (331 usos em 42 arquivos; 18% dos usos de peso)
* Mudança: `font-black` → `font-bold` em título e número; → `font-semibold` com `text-caption`, `text-xs` ou `text-sm`
* Arquivos: padrão de busca `font-black` em src/
* Aceite: `grep -rn 'font-black' src --include=*.tsx --exclude-dir=stories --exclude-dir=test | wc -l` retorna 0
* Impacto: A · Esforço: M · Risco: B
* Depende de: —
* Status: [x]

### E080 — Reduzir o espaçamento exagerado entre letras

* Onda: 3 Fontes e proporções globais
* Tipo: Ajuste
* Problema: 199 textos usam espaçamento de 0,1 a 0,4 em; em rótulo de 12 px isso alarga a palavra em até 40% e quebra linha no celular.
* Usuário percebe: Rótulos curtos cabem em uma linha e são lidos de uma vez.
* Evidência: `src/pages/Goals.tsx:52`, `src/pages/Shop.tsx:311`, `src/components/goals/GoalCard.tsx:111` (199 usos em 37 arquivos (`widest` 127, arbitrários 72))
* Mudança: `tracking-widest` e `tracking-[…em]` → `tracking-wide`; `tracking-tighter` (56) sai
* Arquivos: padrões `tracking-widest`, `tracking-\[`, `tracking-tighter` em src/
* Aceite: `grep -rnoE 'tracking-(widest|tighter|\[)' src --include=*.tsx | wc -l` retorna 0
* Impacto: M · Esforço: M · Risco: B
* Depende de: —
* Status: [x]

### E081 — Carregar só os pesos de fonte usados

* Onda: 3 Fontes e proporções globais
* Tipo: Ajuste
* Problema: São carregados 13 arquivos de fonte (6 pesos de Outfit, 5 de Plus Jakarta e 2 itálicos); o padrão usa 6.
* Usuário percebe: O texto aparece mais cedo, principalmente no celular.
* Evidência: `index.html:48`, `index.html:50` (13 variações pedidas; `font-extrabold` tem 0 usos) · não se aplica conferência na tela
* Mudança: `Outfit:wght@600;700` e `Plus+Jakarta+Sans:wght@400;500;600;700`, nos dois `link`
* Arquivos: index.html
* Aceite: `grep -c "ital,wght" index.html` retorna 0 e a aba de rede mostra no máximo 6 fontes
* Impacto: M · Esforço: P · Risco: B
* Depende de: E079
* Status: [x]

### E082 — Colocar as ações do cabeçalho na linha do título no celular

* Onda: 3 Fontes e proporções globais
* Tipo: Ajuste
* Problema: No celular o botão "Copiar link" ocupa sozinho uma faixa de cerca de 60 px entre o topo e o conteúdo.
* Usuário percebe: O conteúdo sobe e a tela do celular aproveita melhor o espaço.
* Evidência: `src/components/navigation/PageShell.tsx:149`, `src/components/navigation/PageShell.tsx:206` (todas as rotas com cabeçalho, em 375 px)
* Mudança: no celular, `flex-col` → `flex-row items-start gap-2`; ações com `self-start`; `py-4 mb-4` → `py-2 mb-2`
* Arquivos: src/components/navigation/PageShell.tsx
* Aceite: em 375 px, em /pdi, a altura de `header` do `PageShell` é menor ou igual a 60 px
* Impacto: M · Esforço: P · Risco: B
* Depende de: E016
* Status: [x]

## Onda 4 — Componentes base

### E083 — Padronizar a altura dos botões em 40 e 32 px

* Onda: 4 Componentes base
* Tipo: Padronização
* Problema: O botão tem 8 tamanhos e todos são forçados a no mínimo 44 px, inclusive o `sm`; ao lado de um campo de 40 px, os dois ficam desalinhados.
* Usuário percebe: Botões e campos na mesma linha ficam da mesma altura e as tabelas ficam mais compactas.
* Evidência: `src/components/ui/button.tsx:31`, `src/components/ui/button.tsx:32`, `src/components/ui/button.tsx:33`, `src/components/ui/button.tsx:34` (1.101 dos 1.778 botões medidos têm 44 px; há 22 alturas diferentes)
* Mudança: `default` h-10 px-4; `sm` h-8 px-3; `lg` e `xl` h-12 px-6; `icon` 40, `icon-sm` e `icon-xs` 32; alvo de 44 px só com `pointer-coarse` (`@media (pointer: coarse)`)
* Arquivos: src/components/ui/button.tsx
* Aceite: em 1366 px `Button` padrão mede 40 px e `sm` 32 px; emulando toque, ambos têm 44 px ou mais
* Impacto: A · Esforço: M · Risco: M
* Depende de: —
* Status: [x]

### E084 — Reduzir o título padrão dos cards a 16 px

* Onda: 4 Componentes base
* Tipo: Ajuste
* Problema: `CardTitle` usa 20 px com altura de linha 1; ao lado de corpo de 14 px o salto é de dois degraus e título longo gruda uma linha na outra.
* Usuário percebe: O nome do card orienta sem roubar a cena do conteúdo.
* Evidência: `src/components/ui/card.tsx:87` (componente usado em todo o sistema)
* Mudança: `text-xl font-bold leading-none tracking-tight` → `text-bloco`
* Arquivos: src/components/ui/card.tsx
* Aceite: em /analytics o título de cada card mede 16 px
* Impacto: A · Esforço: P · Risco: B
* Depende de: E063
* Status: [x]

### E085 — Deixar a tabela base mais densa e com cabeçalho fixo

* Onda: 4 Componentes base
* Tipo: Ajuste
* Problema: Cabeçalho de 48 px e célula com 16 px de cada lado; só 3 linhas aparecem sem rolar em /admin/api-keys.
* Usuário percebe: Dá para comparar mais registros sem rolar e sem perder o nome das colunas.
* Evidência: `src/components/ui/table.tsx:49`, `src/components/ui/table.tsx:60` (as 4 tabelas de dados medidas mostram de 0 a 3 linhas em 1366×768)
* Mudança: `h-12 px-4` → `h-10 px-4 sticky top-0 bg-card z-raised`; `p-4` → `px-4 py-2`; acrescentar `numeric` (`text-right tabular-nums`) em `TableHead` e `TableCell`
* Arquivos: src/components/ui/table.tsx
* Aceite: em 1366 px a linha de texto simples mede 44 px ou menos e o cabeçalho fica visível ao rolar a tabela
* Impacto: A · Esforço: P · Risco: M
* Depende de: —
* Status: [x]

### E086 — Usar as variantes prontas do selo de estado em vez de cor escrita à mão

* Onda: 4 Componentes base
* Tipo: Padronização
* Problema: Selos de situação escrevem a própria cor (`bg-success/10 text-success` e parecidos) em vez de usar as variantes que o componente já tem; por isso o mesmo estado sai com fundo, borda e contraste diferentes em cada tela.
* Usuário percebe: Concluída, Pendente, Atrasada e Cancelada têm a mesma cor e a mesma leitura em qualquer tela.
* Evidência: `src/components/ui/badge.tsx:11`, `src/pages/ErrorBudget.tsx:49`, `src/pages/ErrorBudget.tsx:118`, `src/pages/SecurityDigests.tsx:189`, `src/pages/ReliabilitySLO.tsx:228`, `src/pages/AdminTelemetria.tsx:207`, `src/pages/MinhasMissoes.tsx:46`, `src/pages/MinhasTarefas.tsx:61`, `src/components/tasks/TarefasDoKit.tsx:40`, `src/pages/Mentoria.tsx:276`, `src/pages/DailyWagerPage.tsx:134` (29 selos em 18 arquivos, mais os 4 estados do mapa de ErrorBudget)
* Mudança: Em cada selo encontrado pelo comando do aceite, tirar as classes de cor (`bg-*/10|15|20`, `text-*`, `border-*`, `hover:bg-*`) e pôr a variante: success → `variant="success"`, warning → `variant="warning"`, destructive → `variant="danger"`; manter só classes de tamanho e espaço. Em ErrorBudget.tsx o mapa STATUS_COPY troca `className` por `variant` (healthy: success; warning e high: warning; critical: danger) e a linha 118 usa `variant={badge.variant}`. Trocar a cor manual pela variante que já existe no Badge. Feito/no prazo/entregue/concluída (missão, mentoria, check-in)/pontuais/bônus de liga: `<Badge variant="success">`. Com atraso/retrabalho/pausada: `variant="warning"`. Cancelada: `variant="danger"`. Pendente/rascunho e dupla de mentoria encerrada como concluída (Mentoria.tsx:143): `variant="neutral"`. Campanha ativa: `variant="success"`; campanha concluída: `variant="neutral"`. Em MinhasTarefas, TarefasDoKit e CampaignCard, trocar o mapa `classe`/`STATUS_STYLES` por um mapa `variante`. Manter só classes de layout (`shrink-0`). Também: DailyWagerPage:134 `<Badge className="bg-primary/10 text-primary hover:bg-primary/20">` → `<Badge variant="neutral">`. MillionaireQuiz:108 → `<Badge variant="warning" className="px-3 py-1 text-sm">`. MagicCardQuiz:316 → `<Badge variant="warning">`, sem `animate-pulse`.
* Arquivos: src/pages/{ErrorBudget,SecurityDigests,ReliabilitySLO,AdminTelemetria,Mentoria,MinhasMissoes,Leagues}.tsx; src/components/{AttendanceCalendar,CertificationsPanel,FlashSalesBanner,TeamCertificationsPanel}.tsx; src/components/admin/IpWhitelistManager.tsx; src/components/admin/departments/DepartmentMembersList.tsx; src/components/manager/AtribuirQuestDialog.tsx; src/components/onboarding/OnboardingModal.tsx; src/components/quiz/{MagicCardQuiz,MillionaireQuiz}.tsx; src/components/security/SessionsPanel.tsx; src/stories/components/Badge.stories.tsx; src/pages/MinhasMissoes.tsx, src/pages/MinhasTarefas.tsx, src/components/tasks/TarefasDoKit.tsx, src/pages/Mentoria.tsx, src/components/campaigns/CampaignCard.tsx, src/components/AttendanceCalendar.tsx, src/components/checkins/CheckinCard.tsx, src/pages/Leagues.tsx; src/pages/DailyWagerPage.tsx, src/components/quiz/MillionaireQuiz.tsx, src/components/quiz/MagicCardQuiz.tsx
* Aceite: `rg -nP '<Badge(?![^>]*variant=)[^>]*className="[^"]*bg-(success|warning|destructive)/(10|15|20)[^>]*>' src --glob '!*.test.*'` retorna 0 (hoje 29) e `rg -n 'className=\{badge\.className\}' src/pages/ErrorBudget.tsx` retorna 0 (hoje 1); em /admin/error-budget no escuro os 3 selos têm contraste ≥ 4,5:1.; `rg -N '<Badge className=(\{aparencia\.classe\}|\{cn\("shrink-0", STATUS_STYLES|"[^"]*bg-(success|primary)/)|<Badge variant="default" className="bg-success' src/pages/MinhasMissoes.tsx src/pages/MinhasTarefas.tsx src/components/tasks/TarefasDoKit.tsx src/pages/Mentoria.tsx src/components/campaigns/CampaignCard.tsx src/components/AttendanceCalendar.tsx src/components/checkins/CheckinCard.tsx src/pages/Leagues.tsx | wc -l` retorna 0 (hoje: 10); no escuro, 1366 px, todos os selos dessas telas com contraste de 4,5:1 ou mais
* Impacto: A · Esforço: M · Risco: B
* Depende de: E002
* Status: [x]

### E087 — Tirar o texto escuro sobre laranja dos demais botões e ícones no tema escuro

* Onda: 4 Componentes base
* Tipo: Correção
* Problema: `dark:text-background` põe texto quase preto sobre o laranja: 3,31:1 em selos de 12 px.
* Usuário percebe: "Pontual", contadores e botões laranja ficam legíveis no tema escuro.
* Evidência: `src/components/FloatingActionButton.tsx:21`, `src/components/onboarding/TourLauncher.tsx:71` (20 usos em 19 arquivos, fora o selo base)
* Mudança: remover `dark:text-background`; vale o `text-primary-foreground` (branco, 5,89:1)
* Arquivos: padrão de busca `dark:text-background` em src/
* Aceite: `grep -rn 'dark:text-background' src --include=*.tsx --exclude-dir=test | wc -l` retorna 0 (`src/test/textoLaranja87.test.tsx` cita a classe de propósito, para procurar por ela)
* Impacto: A · Esforço: P · Risco: B
* Depende de: E002
* Status: [x]

### E088 — Dar estado de erro visível aos campos

* Onda: 4 Componentes base
* Tipo: Correção
* Problema: Input, Textarea e Select não mudam nada com `aria-invalid="true"`: o código marca o erro em 15 pontos, mas a borda do campo continua igual, e só o texto abaixo avisa.
* Usuário percebe: O campo com erro fica marcado, e dá para achar na hora o que corrigir.
* Evidência: `src/components/ui/input.tsx:11`, `src/components/ui/textarea.tsx:11`, `src/components/ui/select.tsx:20`, `src/components/ui/form.tsx:94` (15 usos de aria-invalid em 9 arquivos; Input 106, Select 106 e Textarea 65 arquivos importadores) · **NÃO VERIFICADO VISUALMENTE** (achado pelo código)
* Mudança: Nos três, acrescentar `aria-[invalid=true]:border-destructive aria-[invalid=true]:focus-visible:ring-destructive`.
* Arquivos: ui/input.tsx, ui/textarea.tsx, ui/select.tsx
* Aceite: `rg --files-without-match 'aria-\[invalid=true\]:border-destructive' src/components/ui/input.tsx src/components/ui/textarea.tsx src/components/ui/select.tsx | wc -l` retorna 0 (hoje 3). Em 1366 px, campo com aria-invalid="true" tem a borda na cor destructive nos dois temas.
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E089 — Ajustar o tamanho dos dias do calendário para não invadirem a linha de baixo

* Onda: 4 Componentes base
* Tipo: Correção
* Problema: Cada dia herda `min-h-[44px]` do botão, mas a célula tem 36px (`h-9`): os dias passam 8px por cima da semana seguinte, e as setas de mês ficam com 28x44px a 50% de opacidade.
* Usuário percebe: Fica fácil acertar o dia certo no calendário, e as setas de mês parecem clicáveis.
* Evidência: `src/components/ui/calendar.tsx:28`, `src/components/ui/calendar.tsx:27`, `src/components/ui/calendar.tsx:21`, `src/components/ui/calendar.tsx:22` (4 telas usam o Calendar) · **NÃO VERIFICADO VISUALMENTE** (achado pelo código)
* Mudança: `day` e `day_button`: `h-9 w-9` → `h-11 w-11 md:h-10 md:w-10`, com `min-h-0 min-w-0 rounded-sm` no botão; `weekday`: `w-9` → `w-11 md:w-10`; setas: `h-7 w-7 ... opacity-50 hover:opacity-100` → `h-11 w-11 min-h-0 md:h-10 md:w-10`.
* Arquivos: src/components/ui/calendar.tsx
* Aceite: `rg -c 'h-9 w-9|h-7 w-7' src/components/ui/calendar.tsx` retorna 0 (hoje 4). Cada dia mede 44x44 em 375 px e 40x40 em 1366 px, sem sobreposição entre semanas.
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E090 — Reduzir as larguras de modal a três: 400, 512 e 768px

* Onda: 4 Componentes base
* Tipo: Padronização
* Problema: Os 99 modais usam cerca de 20 especificações de largura, entre elas 500, 520, 600 e 700px fixos; 18 ainda pedem `overflow-y-auto`, que não tem efeito porque o corpo já rola.
* Usuário percebe: Janelas do mesmo tipo abrem sempre do mesmo tamanho.
* Evidência: `src/pages/Checkins.tsx:164`, `src/pages/Checkins.tsx:218`, `src/pages/Feedback.tsx:160`, `src/components/feedback/FeedbackRequestForm.tsx:152`, `src/components/manager/SuccessionPanel.tsx:120`, `src/components/trails/TrailModuleEditor.tsx:257` (70 modais com largura à mão; 29 no padrão)
* Mudança: Criar `size` em DialogContent: `sm` = `max-w-[400px]`, `md` (padrão) = `max-w-lg`, `lg` = `max-w-3xl`. `max-w-md` → `sm` se for confirmação, senão `md`; 500/520 → `md`; `max-w-2xl`, 600, 700, `3xl`, `4xl` → `lg`. Remover `overflow-y-auto` e `max-h-*` do className.
* Arquivos: ui/dialog.tsx e os arquivos listados pelo comando com `-l`
* Aceite: `rg -PU --count-matches --no-filename '<DialogContent\b(?:[^<>]|=>)*?className="[^"]*max-w-' -g '!**/ui/**' -g '!*.test.tsx' -g '!*.stories.tsx' src/components src/pages | awk '{s+=$1} END{print s+0}'` retorna 0 (hoje 70).
* Impacto: M · Esforço: M · Risco: B
* Depende de: —
* Status: [x]

### E091 — Traduzir a Pagination e usá-la na lista de usuários

* Onda: 4 Componentes base
* Tipo: Correção
* Problema: O componente Pagination tem 6 textos em inglês ("Go to previous page", "Previous", "Next") e só 1 tela o usa; a lista de usuários refaz a paginação com dois botões.
* Usuário percebe: A paginação fala português e funciona igual em Auditoria e em Usuários.
* Evidência: `src/components/ui/pagination.tsx:10`, `src/components/ui/pagination.tsx:50`, `src/components/ui/pagination.tsx:58`, `src/components/ui/pagination.tsx:68`, `src/components/admin/UsersManager.tsx:366`, `src/components/audit/AuditTable.tsx:90`, `src/components/ui/pagination.tsx:52`, `src/components/ui/pagination.tsx:59` (6 textos em 1 componente; 1 paginação à mão)
* Mudança: `pagination` → `Paginação`; `Go to previous page`/`Previous` → `Página anterior`/`Anterior`; `Go to next page`/`Next` → `Próxima página`/`Próxima`; `More pages` → `Mais páginas`. Em UsersManager trocar o bloco por Pagination com PaginationPrevious/PaginationNext.
* Arquivos: ui/pagination.tsx, admin/UsersManager.tsx
* Aceite: `rg -c 'Go to|>Previous<|>Next<|More pages|"pagination"' src/components/ui/pagination.tsx` retorna 0 (hoje 6).
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E092 — Criar um cartão de indicador único e aposentar as 16 cópias

* Onda: 4 Componentes base
* Tipo: Padronização
* Problema: Existem 16 componentes de número com rótulo definidos em arquivos separados, com valor em 18, 20, 24 ou 30px e recuo de 8 a 24px.
* Usuário percebe: Os números de destaque têm o mesmo tamanho e desenho em todos os painéis.
* Evidência: `src/components/bi/BIChartComponents.tsx:16`, `src/components/manager/ManagerComponents.tsx:30`, `src/components/engagement/EngagementCharts.tsx:12`, `src/components/executive/ExecutiveMetricCard.tsx:21`, `src/components/luckywheel/LuckyWheelPayoutPanel.tsx:47`, `src/components/boss/BossExecutiveSummaryCard.tsx:246` (16 definições: Metric 3, Stat 3, Kpi 3, StatCard 2, MetricCard 2, KPICard, MiniStat e StatBox; TrailStatsCards e TelemetryStatsCards trazem mais 2 embutidas)
* Mudança: Criar ui/stat-card.tsx: `Card p-4`, ícone 16px em `bg-primary/10 rounded-sm p-2`, valor `text-metrica tabular-nums`, rótulo `text-caption text-muted-foreground`, `trend`, `progress` e `loading` opcionais. Trocar as definições locais; o StatsGrid da Home fica fora deste passo.
* Arquivos: ui/stat-card.tsx (novo) e os arquivos do comando
* Aceite: `rg -l '(const|function) (KPICard|StatCard|MetricCard|Metric|Stat|Kpi|MiniStat|StatBox)\b' src/components src/pages -g '!**/ui/**' -g '!*.test.tsx' -g '!**/StatsGrid.tsx' | xargs -r grep -L '@/components/ui/stat-card' | wc -l` retorna 0: os nomes locais podem continuar, desde que o arquivo desenhe o número com `ui/stat-card`. Em 1366 px o valor mede 28/32 em /bi, /manager e /executivo.
* Impacto: A · Esforço: G · Risco: M
* Depende de: E063
* Status: [x]

## Onda 5 — Telas das tarefas frequentes

### E093 — Fazer a primeira tarefa aparecer mais cedo e a data ficar em uma linha só

* Onda: 5 Telas das tarefas frequentes
* Tipo: Ajuste
* Problema: Em 375 px os 4 cards de resumo empilham e somam cerca de 470 px antes da primeira tarefa; o relógio do prazo fica sozinho em uma linha e "+250 XP -250 XP" vem sem separação.
* Usuário percebe: No celular, a primeira tarefa aparece logo ao abrir.
* Evidência: `src/pages/MinhasTarefas.tsx:178`, `src/pages/MinhasTarefas.tsx:54`, `src/pages/MinhasTarefas.tsx:58`, `src/pages/MinhasTarefas.tsx:65`, `src/pages/MinhasTarefas.tsx:105`, `src/pages/MinhasTarefas.tsx:225`
* Mudança: :178 `grid gap-3 sm:grid-cols-2 lg:grid-cols-4` → `grid grid-cols-2 gap-3 lg:grid-cols-4`; :54 `flex flex-wrap items-center gap-1` → `flex items-start gap-1`, ícone `mt-0.5 shrink-0` e todo o texto dentro de um único `<span className="min-w-0">`; :58 "devolução(ões)" → `=== 1 ? "devolução" : "devoluções"`; :65 separar ganho e perda com " · " e usar `toLocaleString("pt-BR")`; :105 acrescentar `title`; :225 ícone `TrendingUp` → `ListChecks`; envolver em `<PageContainer largura="padrao">`.
* Arquivos: src/pages/MinhasTarefas.tsx
* Aceite: `rg -N 'className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"|devolução\(ões\)|icon=\{<TrendingUp' src/pages/MinhasTarefas.tsx | wc -l` retorna 0 (hoje: 4); em 375 px, resumo com até 240 px de altura; relógio e data na mesma linha
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E094 — Encurtar os cards de Minhas missões e destacar a próxima etapa

* Onda: 5 Telas das tarefas frequentes
* Tipo: Ajuste
* Problema: Cada card lista todas as etapas, inclusive nas missões concluídas: 450 a 480 px por card, só 2 missões na primeira tela de 1366×768 e página de 3.649 px; o botão de concluir fica abaixo da dobra. Etapa feita e pendente usam o mesmo ícone.
* Usuário percebe: O que falta fazer aparece primeiro, e a missão pronta ocupa menos espaço.
* Evidência: `src/pages/MinhasMissoes.tsx:71`, `src/pages/MinhasMissoes.tsx:78`, `src/pages/MinhasMissoes.tsx:35`, `src/pages/MinhasMissoes.tsx:190`
* Mudança: :71 `{total > 0 && (` → `{!concluida && total > 0 && (` (a concluída mantém nome, selo, barra e recompensa); lista `space-y-2` → `space-y-1`; ícone da etapa: `feita ? CheckCircle2 : Circle`; emoji :35 `text-2xl` → `text-xl`; envolver o conteúdo da página em `<PageContainer largura="padrao">` com seções a `space-y-6`.
* Arquivos: src/pages/MinhasMissoes.tsx
* Aceite: `rg -N '^        \{total > 0 && \(' src/pages/MinhasMissoes.tsx | wc -l` retorna 0 (hoje: 1); em 1366 px, card de missão concluída com até 200 px de altura e etapa pendente com círculo vazio
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E095 — Reduzir o calendário do ponto ao tamanho do que ele mostra

* Onda: 5 Telas das tarefas frequentes
* Tipo: Ajuste
* Problema: As células quadradas têm cerca de 165 px em 1366 px para um número de 14 px: o calendário mede cerca de 1.080 px de altura e empurra "Registros recentes" para depois de 2.200 px.
* Usuário percebe: O calendário e a lista de horários cabem quase na mesma tela.
* Evidência: `src/components/AttendanceCalendar.tsx:224`, `src/components/AttendanceCalendar.tsx:226`, `src/components/AttendanceCalendar.tsx:173`
* Mudança: :224 `aspect-square` → `h-11 md:h-14`; :226 `opacity-30` → `text-muted-foreground`; :173 remover o emoji de 20 px e usar o ícone `CalendarDays` de 20 px; "dias pontuais" (:294) com singular quando for 1.
* Arquivos: src/components/AttendanceCalendar.tsx
* Aceite: `rg -N 'aspect-square|opacity-30' src/components/AttendanceCalendar.tsx | wc -l` retorna 0 (hoje: 2); em 1366 px o cartão do calendário tem até 560 px de altura
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E096 — Subir a lista de metas para a primeira tela e acalmar a tipografia

* Onda: 5 Telas das tarefas frequentes
* Tipo: Ajuste
* Problema: Em 1366×768 a primeira meta só começa por volta de 690 px (indicadores, faixa que repete o título e abas vêm antes); os cards têm cerca de 630 px, com quase tudo em maiúsculas, itálico e peso 900.
* Usuário percebe: A primeira meta aparece ao abrir a tela.
* Evidência: `src/pages/Goals.tsx:90`, `src/pages/Goals.tsx:106`, `src/pages/Goals.tsx:115`, `src/pages/Goals.tsx:130`, `src/pages/Goals.tsx:137`, `src/components/goals/GoalCard.tsx:115`
* Mudança: :90 `space-y-10 pt-6` → `space-y-6`; :106 `p-6` → `p-4`, com ícone, rótulo e número na mesma linha (remover o escudo decorativo); número :115 `text-3xl font-black italic tracking-tighter` → `text-metrica`; remover o ícone e o título "Centro de operações" (:125-133), mantendo o contêiner com `data-tour="goals-header"` só com o botão alinhado à direita (`justify-end`); :137 `h-14 px-8 rounded-2xl … tracking-[0.3em]` → `<Button>` padrão de 40 px; GoalCard: título `text-bloco`, rótulos `text-caption`, sem `italic`, `font-black` nem `uppercase`; cards com `h-full`.
* Arquivos: src/pages/Goals.tsx, src/components/goals/GoalCard.tsx
* Aceite: `rg -oN 'font-black|italic|tracking-\[0\.[23]' src/pages/Goals.tsx src/components/goals/GoalCard.tsx | wc -l` retorna 0 (hoje: 50); em 1366×768 o primeiro card de meta começa até 360 px do topo
* Impacto: A · Esforço: M · Risco: B
* Depende de: E063
* Status: [x]

### E097 — Dar ao placar da liga o espaço que hoje vai para enfeites

* Onda: 5 Telas das tarefas frequentes
* Tipo: Ajuste
* Problema: Em 1366×768 o placar mostra 3 linhas e meia em 280 px, enquanto emblema, dois quadros de 30 px, três cards de benefícios de cerca de 330 px (ícone de 64 px) e o histórico ocupam o resto; não há título na página.
* Usuário percebe: Dá para ver quem está na frente sem rolar dentro de uma caixinha.
* Evidência: `src/components/LeagueCard.tsx:178`, `src/components/LeagueCard.tsx:246`, `src/components/LeagueCard.tsx:253`, `src/pages/Leagues.tsx:45`, `src/pages/Leagues.tsx:98`, `src/pages/Leagues.tsx:103`
* Mudança: LeagueCard.tsx:178 `w-16 h-16 text-4xl` → `w-12 h-12 text-2xl`; :246 e :263 `p-5 rounded-3xl … flex-col` → `rounded-lg p-3` com rótulo e número na mesma linha; :253 e :270 `text-3xl font-black italic` → `text-metrica`; remover a linha animada (:158-166); Leagues.tsx:45 `p-4 md:p-10 space-y-12` → `p-4 md:p-6 space-y-6`; :98 `p-8 rounded-[2rem]` → `rounded-lg p-4`; :103 `w-16 h-16` → `w-10 h-10`; histórico :139 `pb-8` → `pb-4`; remover `hideHeader` (:37).
* Arquivos: src/components/LeagueCard.tsx, src/pages/Leagues.tsx
* Aceite: `rg -oN 'text-4xl|p-5 rounded-3xl|text-3xl font-black italic|md:p-10 space-y-12|p-8 rounded-\[2rem\]|w-16 h-16 rounded-2xl' src/components/LeagueCard.tsx src/pages/Leagues.tsx | wc -l` retorna 0 (hoje: 10); em 1366×768 pelo menos 6 pessoas do placar visíveis sem rolar dentro da caixa
* Impacto: A · Esforço: M · Risco: B
* Depende de: E063
* Status: [x]

### E098 — Trazer as trilhas para o começo da página e fechar o vão do mapa de carreira

* Onda: 5 Telas das tarefas frequentes
* Tipo: Ajuste
* Problema: Em 1366 px a primeira trilha aparece por volta de 1.065 px; o mapa de carreira reserva 500 px fixos mesmo sem nada para mostrar.
* Usuário percebe: A primeira trilha aparece logo, sem quadro vazio ao lado.
* Evidência: `src/components/TrailDependencyTree.tsx:397`, `src/components/TrailDependencyTree.tsx:256`, `src/components/trails/TrailStatsCards.tsx:35`, `src/components/trails/TrailStatsCards.tsx:43`, `src/pages/LearningTrails.tsx:147`, `src/pages/LearningTrails.tsx:148`
* Mudança: TrailDependencyTree.tsx:397 `h-[500px]` → `className={treeRoots.length === 0 ? "" : "h-[500px]"}` e o vazio (:258) `py-12` → `py-6`; TrailStatsCards.tsx:35 `p-5 flex flex-col … gap-4` → `flex items-center gap-3 p-4` e :43 `text-3xl font-black` → `text-metrica`; LearningTrails.tsx: `animate-pulse` fora do ícone (:147), título "Recomendações para você" (:148) removido por repetir o do próprio cartão, e seções a `space-y-6`.
* Arquivos: src/components/TrailDependencyTree.tsx, src/components/trails/TrailStatsCards.tsx, src/pages/LearningTrails.tsx
* Aceite: `rg -N 'ScrollArea className="h-\[500px\]|text-3xl font-black|w-5 h-5 text-primary animate-pulse' src/components/TrailDependencyTree.tsx src/components/trails/TrailStatsCards.tsx src/pages/LearningTrails.tsx | wc -l` retorna 0 (hoje: 3); em 1366 px sem dependências, o mapa de carreira tem até 260 px; indicadores com até 100 px de altura
* Impacto: A · Esforço: M · Risco: B
* Depende de: E063
* Status: [x]

### E099 — Reduzir o topo do detalhe da trilha para o módulo aparecer na primeira tela

* Onda: 5 Telas das tarefas frequentes
* Tipo: Ajuste
* Problema: O topo ocupa cerca de 490 px: repete o título já mostrado no cabeçalho, traz emblema de 96 px desfocado e mostra a porcentagem três vezes; o primeiro módulo começa por volta de 860 px em 1366×768.
* Usuário percebe: O próximo módulo aparece sem rolar.
* Evidência: `src/pages/TrailDetail.tsx:319`, `src/pages/TrailDetail.tsx:321`, `src/pages/TrailDetail.tsx:344`, `src/pages/TrailDetail.tsx:476`, `src/pages/TrailDetail.tsx:494`, `src/pages/TrailDetail.tsx:525`
* Mudança: :319 `p-8 md:p-10` → `p-6`; remover o emblema decorativo (:320-322) e o título repetido (:344); descrição `text-lg mb-8` → `text-corpo mb-4`; botão de inscrição :476 `h-14 text-lg font-black tracking-widest uppercase` → `h-10`; ícones de inscrição (:463, :465) e de conclusão (:494) `w-24 h-24` → `w-12 h-12`; :525 `text-3xl font-black` → `text-metrica` e remover a porcentagem repetida em :527; colunas com `gap-6`.
* Arquivos: src/pages/TrailDetail.tsx
* Aceite: `rg -oN 'text-8xl|p-8 md:p-10|w-24 h-24|h-14 text-lg|text-3xl font-black' src/pages/TrailDetail.tsx | wc -l` retorna 0 (hoje: 7); em 1366×768 o primeiro módulo começa até 640 px do topo
* Impacto: A · Esforço: M · Risco: B
* Depende de: E063
* Status: [x]

### E100 — Compactar a faixa de saldo e os controles do topo da loja

* Onda: 5 Telas das tarefas frequentes
* Tipo: Ajuste
* Problema: A faixa de saldo ocupa cerca de 185 px com borda preta, ícone de 96 px e botão de 56 px, e abaixo dela há abas de 64 px e um selo "Filtro ativo" que não faz nada.
* Usuário percebe: Os prêmios aparecem mais cedo na loja.
* Evidência: `src/pages/Shop.tsx:293`, `src/pages/Shop.tsx:297`, `src/pages/Shop.tsx:305`, `src/pages/Shop.tsx:332`, `src/pages/Shop.tsx:344`, `src/pages/Shop.tsx:356` (1 tela)
* Mudança: Linha 293: `mb-10 … rounded-[2.5rem] bg-gradient-to-br from-[#1a1c2c] to-[#0d0e14] p-1 shadow-2xl ring-1` → `mb-6 rounded-lg border border-border bg-card shadow-sm`. Remover a camada da linha 295 e o brilho giratório 300-304. Linha 297: `bg-card/90 backdrop-blur-3xl rounded-[2.4rem] p-8 md:p-10 gap-8` → `p-4 md:p-6 gap-4`. Linha 305: `w-20 h-20 md:w-24 md:h-24 rounded-3xl` → `h-10 w-10 rounded-md bg-warning/15`; ícone 306 `h-5 w-5 text-warning-strong`, sem pulse. Linha 332: `h-14 px-8 … uppercase tracking-widest` → sem altura nem caixa-alta próprias. Linhas 344-351: abas em 40 px (44 no toque). Remover o bloco 356-361.
* Arquivos: src/pages/Shop.tsx
* Aceite: `grep -cE 'rounded-\[2.5rem\]|Filtro ativo|TabsList className="h-16' src/pages/Shop.tsx` retorna 0; faixa de saldo com até 96 px de altura em 1366 px.
* Impacto: A · Esforço: M · Risco: B
* Depende de: —
* Status: [x]

### E101 — Mostrar as ofertas relâmpago em grade para o catálogo aparecer antes

* Onda: 5 Telas das tarefas frequentes
* Tipo: Ajuste
* Problema: As ofertas ocupam a largura toda, uma por linha (cerca de 200 px cada), e o primeiro prêmio do catálogo só aparece em 3.300 px a 1366 px.
* Usuário percebe: O catálogo fica a uma rolagem curta, e não a quatro telas.
* Evidência: `src/components/FlashSalesBanner.tsx:96`, `src/components/FlashSalesBanner.tsx:101`, `src/components/FlashSalesBanner.tsx:110`, `src/components/FlashSalesBanner.tsx:126`, `src/components/FlashSalesBanner.tsx:229` (catálogo começa em 3.304 px (1366×768))
* Mudança: Linha 229: `space-y-3` → `grid grid-cols-1 items-stretch gap-4 md:grid-cols-2 xl:grid-cols-3`; motion.div da 94 e Card da 96 com `h-full`; Card `border-2 border-warning/40` → `border border-warning/40 shadow-sm`. Linha 101: mostrar `promotion.title` só quando for diferente de `promotion.reward.name`; senão "Oferta relâmpago". Linha 110: `w-16 h-16 … text-3xl` → `h-10 w-10 text-xl`. Linha 126: título em `text-bloco`. Exibir 6 ofertas e um botão "Ver todas as ofertas" que expande a lista.
* Arquivos: src/components/FlashSalesBanner.tsx
* Aceite: `grep -c 'border-2 border-warning/40' src/components/FlashSalesBanner.tsx` retorna 0; em 1366 px o catálogo começa até 1.200 px do topo com 6 ofertas visíveis.
* Impacto: A · Esforço: M · Risco: B
* Depende de: E063
* Status: [x]

### E102 — Ajustar altura dos jogos e mostrar o título na tela de quiz

* Onda: 5 Telas das tarefas frequentes
* Tipo: Ajuste
* Problema: Os dois cards de jogo esticam até os 990 px do ranking, com cerca de 620 px vazios abaixo do botão, e a tela não tem título: só uma faixa vazia de 49 px.
* Usuário percebe: A tela de quiz tem nome e os dois jogos ficam do tamanho do conteúdo.
* Evidência: `src/pages/DailyQuiz.tsx:18`, `src/pages/DailyQuiz.tsx:126`, `src/pages/DailyQuiz.tsx:129`, `src/pages/DailyQuiz.tsx:180`, `src/pages/DailyQuiz.tsx:206`, `src/pages/DailyQuiz.tsx:240` (2 cards)
* Mudança: Linha 180: acrescentar `items-start content-start`. Linhas 183 e 239: `border-2` → `border` e tirar o degradê da base (`bg-card`). Linhas 194 e 250: ícone `w-8 h-8` → `h-5 w-5`. Linhas 206 e 262: `text-2xl mt-4` → `text-secao mt-3`. Linha 126: remover `hideHeader`; linha 129: renderizar o header só quando houver `activeQuiz`, sem borda. Remover o import sem uso da linha 18 e tirar "DailyQuiz" da lista em src/test/cabecalhoMobile.test.ts, porque a tela não usa mais MobilePageLayout.
* Arquivos: src/pages/DailyQuiz.tsx, src/test/cabecalhoMobile.test.ts
* Aceite: `grep -cE 'hideHeader|text-2xl mt-4' src/pages/DailyQuiz.tsx` retorna 0; em 1366 e 1920 px sobram no máximo 24 px abaixo do botão de cada jogo e há 1 h1.
* Impacto: A · Esforço: M · Risco: M
* Depende de: E063
* Status: [x]

### E103 — Dar prioridade à pergunta e completar a coluna da pergunta do dia

* Onda: 5 Telas das tarefas frequentes
* Tipo: Ajuste
* Problema: O saldo (30 px) é maior que a pergunta (20 px), sobram cerca de 1.250 px vazios sob a pergunta, e "Confirmar aposta" fica cinza sem dizer o que falta.
* Usuário percebe: O olho vai para a pergunta, e fica claro o que falta para confirmar.
* Evidência: `src/pages/DailyWagerPage.tsx:136`, `src/pages/DailyWagerPage.tsx:139`, `src/pages/DailyWagerPage.tsx:197`, `src/pages/DailyWagerPage.tsx:250`, `src/pages/DailyWagerPage.tsx:274`, `src/pages/DailyWagerPage.tsx:281` (1 tela)
* Mudança: Envolver em PageContainer largura padrao. Mover o card "Suas últimas apostas" (281-318) para a coluna da esquerda, abaixo da pergunta. Linha 274: `text-3xl font-bold` → `text-secao tabular-nums` com `formatNumber(balance)`. Linhas 136 e 197: `multiplier.toFixed(2)` → `toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })`. Linha 250: passar `disabledReason={!optionId ? "Escolha uma resposta para apostar" : undefined}` e repetir o motivo em `text-caption text-muted-foreground` acima do botão. Valores de aposta (224, 237, 242, 276, 311) com formatNumber.
* Arquivos: src/pages/DailyWagerPage.tsx
* Aceite: `grep -cE 'text-3xl|toFixed\(2\)' src/pages/DailyWagerPage.tsx` retorna 0; em 1366 px nenhum texto da tela é maior que a pergunta, fora o título da página; sem resposta escolhida o motivo aparece junto do botão.
* Impacto: A · Esforço: M · Risco: B
* Depende de: E063
* Status: [x]

### E104 — Reduzir números e enfeites gigantes da coluna direita da home

* Onda: 5 Telas das tarefas frequentes
* Tipo: Ajuste
* Problema: O relógio do ponto tem 48 px, o multiplicador 36 px e o círculo da sequência 96 px com o número por cima da chama; o maior texto da página é a hora, e não uma tarefa.
* Usuário percebe: O olho vai primeiro para o que há para fazer, e mais cartões cabem na tela.
* Evidência: `src/components/AttendanceModule.tsx:128`, `src/components/AttendanceModule.tsx:261`, `src/components/ComboIndicator.tsx:194`, `src/components/ui/streak-tracker.tsx:115`, `src/components/ui/streak-tracker.tsx:134`, `src/components/ui/streak-tracker.tsx:209` (3 widgets)
* Mudança: Relógio `text-5xl` → `text-metrica`; `text-4xl` dos dois widgets → `text-metrica tabular-nums`; círculo `w-24 h-24` → `w-14 h-14` com chama `w-6 h-6` e o número ao lado (tirar `absolute -bottom-2`); marcos `overflow-x-auto` → `flex-wrap`; marcos futuros sem `opacity-50`.
* Arquivos: src/components/AttendanceModule.tsx, src/components/ComboIndicator.tsx, src/components/ui/streak-tracker.tsx
* Aceite: `rg -n 'text-5xl|text-4xl font-(bold text-warning|black \$)|"w-24 h-24' src/components/AttendanceModule.tsx src/components/ComboIndicator.tsx src/components/ui/streak-tracker.tsx` retorna 0 linhas; em 1366 nenhum número da coluna passa de 32 px e o número da sequência não cobre a chama.
* Impacto: A · Esforço: P · Risco: B
* Depende de: E063
* Status: [x]

### E105 — Reduzir a pilha de celebrações no topo da home

* Onda: 5 Telas das tarefas frequentes
* Tipo: Ajuste
* Problema: Cada celebração é uma faixa colorida de cerca de 100 px, sem limite: 12 celebrações somam 1.300 px em 1366 e empurram bônus diário e missões para baixo.
* Usuário percebe: O bônus do dia e as missões aparecem mais cedo; as celebrações continuam à mão.
* Evidência: `src/components/CelebrationsBanner.tsx:74`, `src/components/CelebrationsBanner.tsx:76`, `src/components/CelebrationsBanner.tsx:83`, `src/components/CelebrationsBanner.tsx:101`, `src/components/CelebrationsBanner.tsx:103`, `src/components/CelebrationsBanner.tsx:129` (sem limite de itens)
* Mudança: Mostrar as 2 primeiras (`slice(0, 2)`) e um botão `variant="ghost" size="sm"` Ver mais N que abre o resto no lugar. Faixa `bg-gradient-to-r ... text-white p-4` → `bg-card border border-border p-3 rounded-lg`; título `font-bold text-lg` → `text-bloco truncate`; `text-white/80` e `text-white/70` → `text-muted-foreground`; área de texto com `min-w-0`; Coins → moedas com formatNumber.
* Arquivos: src/components/CelebrationsBanner.tsx
* Aceite: `rg -n 'text-white|\{visibleCelebrations\.map' src/components/CelebrationsBanner.tsx` retorna 0 linhas; com 12 celebrações o bloco fechado mede no máximo 200 px em 1366 e o texto longo não é cortado em 375.
* Impacto: A · Esforço: M · Risco: B
* Depende de: E063
* Status: [x]

### E106 — Mostrar o título do feed e subir a primeira publicação

* Onda: 5 Telas das tarefas frequentes
* Tipo: Ajuste
* Problema: A tela não mostra título; uma faixa só com Atualizar, filtros e 5 contadores vêm antes, e a primeira publicação começa em 520 px (o alvo é 280); em 375 o quinto contador fica sozinho.
* Usuário percebe: A pessoa sabe onde está e já vê a novidade do time ao abrir.
* Evidência: `src/pages/SocialFeed.tsx:136`, `src/pages/SocialFeed.tsx:138`, `src/pages/SocialFeed.tsx:157`, `src/components/social/FeedStatsBar.tsx:24`, `src/components/social/FeedStatsBar.tsx:31`, `src/components/social/FeedStatsBar.tsx:34` (5 contadores)
* Mudança: Cabeçalho próprio da linha 138 → dentro do PageContainer, `flex items-center justify-between` com `h1 text-titulo` Feed social e o botão Atualizar. Contadores: grid `grid-cols-2 md:grid-cols-5 gap-3` com cards `p-4 text-center` → uma linha `flex flex-wrap gap-x-6 gap-y-2`, ícone 16 px, número `text-bloco` e rótulo ao lado. Rótulos: XP ganho → Ganhos de XP; Level ups → Subidas de nível; Quests → Missões; Timeline de atividades → Atividades.
* Arquivos: src/pages/SocialFeed.tsx, src/components/social/FeedStatsBar.tsx
* Aceite: `rg -n 'grid-cols-2 md:grid-cols-5|<header className="px-4 py-6|Level ups|Timeline de' src/pages/SocialFeed.tsx src/components/social/FeedStatsBar.tsx` retorna 0 linhas; em 1366x768 a primeira publicação começa em até 340 px e há um único h1 visível.
* Impacto: A · Esforço: M · Risco: B
* Depende de: E063
* Status: [x]

### E107 — Dar hierarquia à lista de notificações

* Onda: 5 Telas das tarefas frequentes
* Tipo: Ajuste
* Problema: O título do aviso tem 12 px em maiúsculas, igual à mensagem; Limpar todas, em vermelho, é a primeira ação; o primeiro aviso começa em 430 px e em 375 a lista encosta nas bordas (0 a 375 px).
* Usuário percebe: Dá para passar o olho e achar o aviso certo sem risco de apagar tudo.
* Evidência: `src/components/NotificationCenter.tsx:130`, `src/components/NotificationCenter.tsx:143`, `src/components/NotificationCenter.tsx:151`, `src/pages/Notifications.tsx:66`, `src/pages/Notifications.tsx:71`, `src/components/notifications/ListaDeNotificacoes.tsx:46`
* Mudança: Título `text-xs uppercase tracking-tight leading-none` → `text-corpo` com `font-semibold` (não lida) ou `font-medium` (lida), as duas em `text-foreground`; mensagem `text-xs` → `text-corpo text-muted-foreground`; data `font-black uppercase tracking-widest` → `text-caption`. Mover Limpar todas para o fim da barra da lista, `variant="ghost" size="sm"`. Bloco `mx-auto w-full max-w-2xl` → PageContainer largura leitura.
* Arquivos: src/components/NotificationCenter.tsx, src/pages/Notifications.tsx, src/components/notifications/ListaDeNotificacoes.tsx
* Aceite: `rg -n 'text-xs uppercase tracking-tight truncate|w-full max-w-2xl' src/components/NotificationCenter.tsx src/pages/Notifications.tsx` retorna 0 linhas; título em 14 px, margem lateral de 16 px em 375 e pelo menos 4 avisos visíveis em 1366x768.
* Impacto: A · Esforço: M · Risco: B
* Depende de: E063
* Status: [x]

### E108 — Evitar a rolagem interna nos cartões de alerta do painel do gestor

* Onda: 5 Telas das tarefas frequentes
* Tipo: Ajuste
* Problema: “Atenção necessária” e “Boas notícias” têm 280 px fixos: o primeiro corta o 4º alerta no meio e exige rolagem dentro do cartão, enquanto o segundo fica com metade vazia; há ainda dois blocos com o mesmo título “Atenção necessária” na tela.
* Usuário percebe: O gestor lê os alertas inteiros, sem rolar dentro de um cartão nem confundir os dois blocos.
* Evidência: `src/components/manager/AICopilotDashboard.tsx:186`, `src/components/manager/AICopilotDashboard.tsx:214`, `src/components/manager/AICopilotDashboard.tsx:219`, `src/components/manager/AICopilotDashboard.tsx:224`, `src/components/manager/AICopilotDashboard.tsx:252` (2 áreas de 280 px)
* Mudança: `<ScrollArea className="h-[280px] pr-4">` → `<div className="max-h-[480px] overflow-y-auto">` nos dois cartões; grade `grid md:grid-cols-2 gap-6` → `grid grid-cols-1 items-start gap-4 md:grid-cols-2`; título da linha 219 “Atenção necessária” → “Para acompanhar”; h2 `text-2xl font-bold` → `text-secao`; caixa do ícone `p-3` com `w-8 h-8` → `p-2` com `h-5 w-5`.
* Arquivos: src/components/manager/AICopilotDashboard.tsx
* Aceite: `rg -n 'h-\[280px\]' src/components/manager/AICopilotDashboard.tsx | wc -l` retorna 0; com 4 alertas, todos aparecem inteiros em 1366 e o cartão vizinho tem só a altura do seu conteúdo.
* Impacto: A · Esforço: P · Risco: B
* Depende de: E063
* Status: [x]

### E109 — Mostrar mais linhas na tabela de auditoria

* Onda: 5 Telas das tarefas frequentes
* Tipo: Ajuste
* Problema: Em 1366 × 768 nenhuma linha da tabela aparece na primeira tela (ela começa em y ≈ 700), cada linha tem 73 px porque a data quebra em 2 linhas, e com nome longo passa de 160 px, deixando 3 registros visíveis.
* Usuário percebe: Quem audita vê os registros logo que abre a tela e compara mais linhas de uma vez.
* Evidência: `src/components/audit/AuditTable.tsx:186`, `src/components/audit/AuditTable.tsx:190`, `src/components/audit/AuditTable.tsx:201`, `src/components/audit/AuditTable.tsx:202`, `src/components/audit/AuditFilters.tsx:54`, `src/pages/AuditLogs.tsx:156`
* Mudança: AuditTable: célula da data `font-mono text-sm` → `whitespace-nowrap py-2 text-sm tabular-nums` e coluna `w-[180px]` → `w-[190px]`; nome → `block max-w-[180px] truncate` com `title`; demais células com `py-2`; `h-[500px]` → `h-[560px]`. AuditLogs: `density="compact"` no PageShell e `space-y-6 p-4 md:p-6 lg:p-8` → `space-y-4 p-4 md:px-6`; cartões de resumo `p-4` → `px-4 py-3`. AuditFilters: cabeçalho e conteúdo com `py-3`, título `text-lg` → `text-bloco`.
* Arquivos: src/components/audit/AuditTable.tsx, src/components/audit/AuditFilters.tsx, src/pages/AuditLogs.tsx
* Aceite: `rg -n 'font-mono text-sm|h-\[500px\]' src/components/audit/AuditTable.tsx | wc -l` retorna 0; em 1366 cada linha tem no máximo 48 px, também com nome de 80 letras, e a tabela mostra pelo menos 10 linhas sem rolagem interna.
* Impacto: A · Esforço: M · Risco: B
* Depende de: E063
* Status: [x]

### E110 — Ajustar a lista de recompensas da loja: vazio com ação, preço formatado e cores do tema

* Onda: 5 Telas das tarefas frequentes
* Tipo: Ajuste
* Problema: Sem recompensas a aba fica em branco (só o título e o botão); o preço sai sem separador de milhar e as raridades usam cores fora do tema, com "Raro" em 3,68:1.
* Usuário percebe: O administrador entende o que fazer quando a loja está vazia e lê preço e raridade sem esforço.
* Evidência: `src/components/shop-admin/RewardsManager.tsx:100`, `src/components/shop-admin/RewardsManager.tsx:115`, `src/components/shop-admin/RewardsManager.tsx:132`, `src/components/shop-admin/RewardsManager.tsx:142`, `src/components/shop-admin/RewardsManager.tsx:155`, `src/components/shop-admin/RewardsManager.tsx:167` (12 cartões; 2 cores cruas em RewardsManager.tsx)
* Mudança: No RewardsManager, trocar getRarityConfig por uma constante local: common {rotulo "Comum", badge "neutral", borda "border-l-muted-foreground", fundo "bg-muted"}, rare {"Raro", "info", "border-l-secondary", "bg-secondary/10"}, epic {"Épico", "outline", "border-l-accent", "bg-accent/10"}, legendary {"Lendário", "warning", "border-l-warning", "bg-warning/10"}; &lt;Badge variant={r.badge}> sem textColor. Preço → {reward.price_coins.toLocaleString("pt-BR")} moedas; "∞ estoque" → "Estoque ilimitado". Lista vazia → &lt;EmptyState icon={Package} title="Nenhuma recompensa cadastrada" description="Cadastre o primeiro brinde para o time trocar moedas." action={{ label: "Nova recompensa", onClick: handleCreate }} />. Carregando → 4 &lt;Skeleton className="h-16 w-full" />. Em ShopAdmin.tsx:17, "max-w-7xl mx-auto space-y-6 p-4 md:p-6 lg:p-8 pb-24" → &lt;PageContainer className="space-y-6 px-4 pb-24 pt-4 md:px-6 md:pt-6 xl:px-8">.
* Arquivos: src/components/shop-admin/RewardsManager.tsx, src/pages/ShopAdmin.tsx
* Aceite: `rg -n "getRarityConfig|purple-|blue-|Carregando recompensas|🪙 \{reward.price_coins\}|∞ estoque" src/components/shop-admin/RewardsManager.tsx | wc -l` retorna 0 (hoje: 6). Em 1366 px, com lista vazia, aparece o botão "Nova recompensa" dentro do aviso; 15000 aparece como 15.000.
* Impacto: A · Esforço: M · Risco: B
* Depende de: —
* Status: [x]

### E111 — Usar a largura toda na lista de missões e mostrar mais missões por tela

* Onda: 5 Telas das tarefas frequentes
* Tipo: Ajuste
* Problema: Com uma missão por departamento, a grade de 2 colunas deixa metade da tela vazia (683 px em 1366 e 960 px em 1920) e só cerca de 4 missões aparecem na primeira tela.
* Usuário percebe: O gestor compara mais missões de uma vez, sem um buraco ao lado de cada uma.
* Evidência: `src/pages/MissoesDepartamentoAdmin.tsx:152`, `src/pages/MissoesDepartamentoAdmin.tsx:350`, `src/pages/MissoesDepartamentoAdmin.tsx:353`, `src/pages/MissoesDepartamentoAdmin.tsx:356`, `src/pages/MissoesDepartamentoAdmin.tsx:361`, `src/pages/MissoesDepartamentoAdmin.tsx:374` (11 departamentos com metade vazia em 1366 px)
* Mudança: envolver o conteúdo em &lt;PageContainer className="px-4 md:px-6 xl:px-8"> no lugar do filho direto do PageShell; "md:grid-cols-2" → uma coluna ("grid grid-cols-1 gap-2"); CardContent "p-4" → "px-4 py-3" com "sm:items-center"; título "text-body font-black" → "text-bloco font-semibold"; h3 "text-caption font-black uppercase tracking-widest" → "text-caption font-medium"; "space-y-6" entre grupos → "space-y-4"; "meta X · +Y XP · +Z moedas" com .toLocaleString("pt-BR") nos três números; botão "Nova missão" sem size="sm"; quando a lista estiver vazia, não repetir o texto da linha 155 (fica só o EmptyState).
* Arquivos: src/pages/MissoesDepartamentoAdmin.tsx
* Aceite: `rg -n "md:grid-cols-2|tracking-widest|text-body font-black" src/pages/MissoesDepartamentoAdmin.tsx | wc -l` retorna 0 (hoje: 3). Em 1366×768 aparecem ao menos 5 missões inteiras e o conteúdo começa a 24 px ou mais da borda.
* Impacto: A · Esforço: P · Risco: B
* Depende de: E063
* Status: [x]

## Onda 6 — Demais telas

### E112 — Deixar o mural de comunicados usar a tela toda

* Onda: 6 Demais telas
* Tipo: Ajuste
* Problema: A lista fica presa em 400 px de altura: em 1366 mostra 2,5 comunicados com cerca de um quarto da tela vazio embaixo, e o texto é cortado em 2 linhas sem forma de ler o resto.
* Usuário percebe: A pessoa lê os comunicados rolando a página, sem uma janelinha dentro da outra.
* Evidência: `src/components/AnnouncementsBoard.tsx:213`, `src/components/AnnouncementsBoard.tsx:79`, `src/components/AnnouncementsBoard.tsx:63`, `src/components/AnnouncementsBoard.tsx:66`, `src/components/AnnouncementsBoard.tsx:76`, `src/pages/Announcements.tsx:17`
* Mudança: Criar a prop `compacto` (usada só na home, que mantém `h-[400px]`); na página, lista sem altura fixa e sem ScrollArea. Texto `line-clamp-2` só no modo compacto; na página, `whitespace-pre-line` completo. Selo Novo → Não lido (o botão continua Novo). Círculo do emoji `${config.color} text-white` → `bg-muted`. Página: PageContainer largura leitura no lugar de `max-w-4xl` e `h1 text-titulo` visível no computador.
* Arquivos: src/components/AnnouncementsBoard.tsx, src/pages/Announcements.tsx, src/components/dashboard/DashboardLeftColumn.tsx
* Aceite: `rg -n 'max-w-4xl' src/pages/Announcements.tsx` retorna 0 linhas; em /announcements 1366x768 não há rolagem interna e o texto completo aparece; na home a altura continua 400 px.
* Impacto: M · Esforço: M · Risco: B
* Depende de: E063
* Status: [x]

### E113 — Aproximar as conquistas do topo e reduzir enfeites

* Onda: 6 Demais telas
* Tipo: Ajuste
* Problema: Antes da primeira conquista há 1.647 px em 1366: um anel de 192 px, número de 48 px e o quadro de selos; cada conquista usa ícone de 80 px e 229 px de altura, e as bloqueadas ficam com 40% de opacidade.
* Usuário percebe: A pessoa chega à lista de conquistas quase sem rolar.
* Evidência: `src/pages/Achievements.tsx:116`, `src/pages/Achievements.tsx:121`, `src/pages/Achievements.tsx:138`, `src/components/achievements/AchievementGrid.tsx:133`, `src/components/achievements/AchievementGrid.tsx:162`, `src/components/achievements/AchievementGrid.tsx:191` (12 conquistas em 1366)
* Mudança: Resumo `p-8 gap-10` → `p-4 md:p-6 gap-6`; número `text-5xl font-black italic` → `text-metrica`; anel `w-48 h-48` → `w-24 h-24` com o svg em `viewBox="0 0 192 192"` e percentual `text-bloco`; ícone `w-20 h-20 text-4xl` → `w-12 h-12 text-2xl`; card `p-6 gap-5` → `p-4 gap-4`; bloqueada `opacity-40 grayscale` → `grayscale` só no ícone; remover o selo ID; botão compartilhar com área de 32 px; quadro de selos com `lg:grid-cols-3` na lista de próximos.
* Arquivos: src/pages/Achievements.tsx, src/components/achievements/AchievementGrid.tsx, src/components/BehavioralBadgesWidget.tsx
* Aceite: `rg -n 'text-5xl|w-48 h-48|w-20 h-20|opacity-40 grayscale|ID: ' src/pages/Achievements.tsx src/components/achievements/AchievementGrid.tsx` retorna 0 linhas; em 1366 a primeira conquista começa em até 900 px e o card mede no máximo 150 px.
* Impacto: M · Esforço: M · Risco: B
* Depende de: E063
* Status: [x]

### E114 — Trazer o placar e o ranking para cima em guerra e chefão

* Onda: 6 Demais telas
* Tipo: Ajuste
* Problema: Em 1366 px o placar da guerra só começa em cerca de 860 px; em 375 px as 4 métricas ficam uma por linha nas duas telas, e o chefão soma 6.659 px em cards de largura total.
* Usuário percebe: Quem está ganhando aparece logo no topo.
* Evidência: `src/pages/DepartmentWarPage.tsx:233`, `src/pages/DepartmentWarPage.tsx:273`, `src/pages/DepartmentWarPage.tsx:316`, `src/pages/DepartmentWarPage.tsx:328`, `src/pages/BossBattlePage.tsx:170`, `src/pages/BossBattlePage.tsx:229` (2 telas)
* Mudança: As duas em PageContainer largura padrao. DepartmentWarPage 233 e BossBattlePage 170: `grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4` → `grid-cols-2 gap-3 lg:grid-cols-4`, com `text-xl font-semibold` → `text-bloco tabular-nums`. DepartmentWarPage: mover o card Placar (324-385) para antes das ações de gestão (273-319), que viram uma faixa abaixo dele; "Encerrar e premiar" (309) com `variant="outline"`, deixando "Nova guerra" como única ação cheia. Linha 251 com toLocaleString("pt-BR"); 259 com `toLocaleString("pt-BR", { minimumFractionDigits: 2 })`. BossBattlePage 229-281: BossContributorsCard e "Meus golpes recentes" lado a lado em `grid grid-cols-1 items-start gap-4 lg:grid-cols-2`, com as fontes de dano depois. "HP" (268) → "de vida".
* Arquivos: src/pages/DepartmentWarPage.tsx, src/pages/BossBattlePage.tsx
* Aceite: `grep -hcE 'grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4' src/pages/DepartmentWarPage.tsx src/pages/BossBattlePage.tsx | paste -sd+ | bc` retorna 0; em 1366×768, com 12 guerras, o placar começa até 620 px; em 375 px as métricas formam 2 colunas.
* Impacto: M · Esforço: M · Risco: B
* Depende de: E063
* Status: [x]

### E115 — Acabar com a coluna vazia e com a lista sem fim em Perguntas do dia

* Onda: 6 Demais telas
* Tipo: Ajuste
* Problema: A página tem 8.792 px: a lista antifraude estica a coluna da direita e deixa mais de 7.000 px vazios embaixo do formulário, com a agenda de perguntas só no fim; o mês sai como "Dez. De 2026" e a observação salva aparece em vermelho, como se fosse erro.
* Usuário percebe: O administrador chega à agenda sem rolar oito telas e não confunde anotação com erro.
* Evidência: `src/pages/WagerQuestionAdminPage.tsx:297`, `src/pages/WagerQuestionAdminPage.tsx:535`, `src/components/wager/WagerIntegrityCard.tsx:282`, `src/components/wager/WagerIntegrityCard.tsx:323`, `src/components/wager/WagerMonthlyExposureCard.tsx:45`, `src/components/wager/WagerMonthlyExposureCard.tsx:151` (16 suspeitas listadas; 2 usos de "capitalize")
* Mudança: WagerQuestionAdminPage: envolver o conteúdo em &lt;PageContainer className="px-4 md:px-6 xl:px-8">; a grade "grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]" ganha "items-start"; os campos de alternativa (linha 362) ganham aria-label={`Texto da alternativa ${option.id}`}. WagerIntegrityCard: lista "space-y-2" → "max-h-[32rem] space-y-2 overflow-y-auto" com tabIndex={0} e aria-label="Suspeitas do período"; Textarea ganha "text-foreground". WagerMonthlyExposureCard: "capitalize" → "inline-block first-letter:uppercase" nas linhas 45 e 153, e o texto do aviso (linhas 153-154) dentro de um único &lt;span>.
* Arquivos: src/pages/WagerQuestionAdminPage.tsx, src/components/wager/WagerIntegrityCard.tsx, src/components/wager/WagerMonthlyExposureCard.tsx
* Aceite: `rg -n "capitalize|<ul className=\"space-y-2\">|className=\"grid gap-6 lg:grid-cols-" src/pages/WagerQuestionAdminPage.tsx src/components/wager/WagerIntegrityCard.tsx src/components/wager/WagerMonthlyExposureCard.tsx | rg -v "items-start" | wc -l` retorna 0 (hoje: 4). Em 1366 px a página fica abaixo de 4.000 px com 16 suspeitas e o mês aparece como "Dez. de 2026".
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E116 — Padronizar o topo e as palavras de Criar missão

* Onda: 6 Demais telas
* Tipo: Padronização
* Problema: Uma faixa de 88 px só para três botões fica logo abaixo do cabeçalho; "Preview da quest" sai com 30 px, igual ao título da página e maior que "Informações básicas" (18 px); a tela mistura "quest", "missão", "trilha", "Preview", "prévia" e "coins".
* Usuário percebe: O gestor vê um título só e um nome só para missão.
* Evidência: `src/pages/QuestBuilder.tsx:404`, `src/pages/QuestBuilder.tsx:407`, `src/pages/QuestBuilder.tsx:408`, `src/pages/QuestBuilder.tsx:411`, `src/pages/QuestBuilder.tsx:555`, `src/pages/QuestBuilder.tsx:602`
* Mudança: :404 → "Editar missão" / "Nova missão"; :407 → "Monte uma missão para sua equipe"; :408 `py-6` → `py-2`; :411 → "Ocultar prévia" / "Mostrar prévia"; :602 `font-semibold` → `text-secao` e texto "Prévia da missão"; :555 "coins" → "moedas"; "Salvar Rascunho" → "Salvar rascunho"; "Publicar Quest" → "Publicar missão"; trocar "quest" por "missão" nos demais textos visíveis do arquivo.
* Arquivos: src/pages/QuestBuilder.tsx
* Aceite: `rg -oN 'Nova quest|Editar quest|(Ocultar|Mostrar) Preview|Preview da quest|coinReward\} coins|Publicar Quest|Salvar Rascunho|Quest publicada|px-4 py-6 border-b' src/pages/QuestBuilder.tsx | wc -l` retorna 0 (hoje: 12); em 1366 px a faixa de botões tem até 60 px
* Impacto: M · Esforço: P · Risco: B
* Depende de: E063
* Status: [x]

## Onda 7 — Estados e retorno

### E117 — Fazer a confirmação de "Excluir anúncio?" valer antes de apagar

* Onda: 7 Estados e retorno
* Tipo: Correção
* Problema: O clique na lixeira do anúncio abre a pergunta "Excluir anúncio?" e apaga o anúncio no mesmo instante; escolher "Manter" não evita nada.
* Usuário percebe: O administrador deixa de perder um comunicado por um toque errado.
* Evidência: `src/components/admin/AnnouncementPublisher.tsx:144`, `src/components/admin/AnnouncementPublisher.tsx:412` (1 chamada a mais (a certa é a do onConfirm)) · **NÃO VERIFICADO VISUALMENTE** (achado pelo código)
* Mudança: Em handleDelete, manter só setExcluirAnuncio(announcement) e remover a linha deleteAnnouncement(announcement.id).
* Arquivos: src/components/admin/AnnouncementPublisher.tsx
* Aceite: `rg -n 'deleteAnnouncement\(announcement\.id\)' src/components/admin/AnnouncementPublisher.tsx` deve sair vazio (hoje devolve 1 linhas)
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E118 — Pedir confirmação com o nome do item nas 8 exclusões de um clique

* Onda: 7 Estados e retorno
* Tipo: Correção
* Problema: Em 8 telas a lixeira ou "Cancelar" apaga na hora, sem perguntar e sem "Desfazer": meta, prêmio da roleta, procedimento, baralho, trilha de tabuleiro, pergunta do dia, grupo do Zapp e aparelho.
* Usuário percebe: Um clique errado não apaga mais uma meta ou um prêmio.
* Evidência: `src/components/goals/GoalCard.tsx:273`, `src/pages/LuckyWheelAdmin.tsx:405`, `src/pages/SequenceProcedureAdminPage.tsx:238`, `src/pages/MemoryDeckAdminPage.tsx:176`, `src/components/admin/MensagensColaboradores.tsx:630`, `src/components/security/DevicesPanel.tsx:174`, `src/pages/BoardTrailAdminPage.tsx:349`, `src/pages/WagerQuestionAdminPage.tsx:588` (8 arquivos) · **NÃO VERIFICADO VISUALMENTE** (achado pelo código)
* Mudança: O clique passa a guardar o item em estado e abrir ConfirmDialog (src/components/ConfirmDialog.tsx, como em LeaguesManager) com título 'Excluir a meta "{título}"?', descrição da consequência, confirmText "Excluir meta", cancelText "Manter", variant "danger"; a exclusão fica só no onConfirm. Em GoalCard o rótulo "Cancelar" vira "Excluir meta".
* Arquivos: src/components/goals/GoalCard.tsx, src/pages/LuckyWheelAdmin.tsx, src/pages/SequenceProcedureAdminPage.tsx, src/pages/MemoryDeckAdminPage.tsx, src/components/admin/MensagensColaboradores.tsx, src/components/security/DevicesPanel.tsx, src/pages/BoardTrailAdminPage.tsx, src/pages/WagerQuestionAdminPage.tsx
* Aceite: `rg -n 'onClick=\{\(\) => (onDeleteGoal\(goal\.id\)|handleDelete\((draft|procedure|deck)\.id\)|excluirGrupo\.mutate\(grupo\.id\)|handleRemove\(device\.id\))' src/components src/pages` deve sair vazio (hoje devolve 6 linhas); `rg --files-without-match "ConfirmDialog" src/pages/BoardTrailAdminPage.tsx src/pages/WagerQuestionAdminPage.tsx | wc -l` retorna 0; nas 8 telas a lixeira abre a pergunta com o nome do item e "Manter" não apaga nada
* Impacto: A · Esforço: M · Risco: B
* Depende de: —
* Status: [x]

### E119 — Não dizer "giro já utilizado" quando a roleta falhou ao carregar

* Onda: 7 Estados e retorno
* Tipo: Correção
* Problema: Se a consulta do giro falha, status fica indefinido e a tela cai no último ramo: mostra "Giro de hoje já utilizado" e "Volte amanhã".
* Usuário percebe: Quem ainda tem giro sabe que ele continua valendo e pode tentar de novo.
* Evidência: `src/pages/LuckyWheelPage.tsx:27`, `src/pages/LuckyWheelPage.tsx:28`, `src/pages/LuckyWheelPage.tsx:109`, `src/pages/LuckyWheelPage.tsx:124` (1 tela) · **NÃO VERIFICADO VISUALMENTE** (achado pelo código)
* Mudança: Ler isError e refetch de useLuckyWheelPrizes e useLuckyWheelStatus. Antes do ramo loadingPrizes: se prizesErro || statusErro, mostrar &lt;ErrorState compact title="Não foi possível carregar a roleta" description="Seu giro de hoje continua valendo." onRetry={() => { void refetchPrizes(); void refetchStatus(); }} /> no lugar da roleta e do botão.
* Arquivos: src/pages/LuckyWheelPage.tsx
* Aceite: `grep -L 'ErrorState' src/pages/LuckyWheelPage.tsx | wc -l` retorna 0; com a consulta do status bloqueada, a tela mostra "Tentar novamente" e não "já utilizado"
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E120 — Encerrar o carregamento eterno da campanha que falhou

* Onda: 7 Estados e retorno
* Tipo: Correção
* Problema: A tela mostra esqueleto enquanto isLoading || !campaign; se a busca falha ou a campanha não existe, o esqueleto nunca sai.
* Usuário percebe: Link errado ou sem internet mostra um aviso com saída, em vez de carregar para sempre.
* Evidência: `src/pages/SalesCampaignDetail.tsx:56`, `src/hooks/useSalesCampaigns.ts:65` (1 tela)
* Mudança: Em useSalesCampaign, devolver também isError: campaign.isError e refetch: campaign.refetch. Em SalesCampaignDetail:56 separar: if (isLoading) esqueleto; if (isError) &lt;ErrorState title="Não foi possível carregar a campanha" onRetry={() => void refetch()} homeTo="/campanhas" homeLabel="Ver campanhas" />; if (!campaign) &lt;ErrorState variant="not-found" title="Campanha não encontrada" homeTo="/campanhas" homeLabel="Ver campanhas" />.
* Arquivos: src/pages/SalesCampaignDetail.tsx, src/hooks/useSalesCampaigns.ts
* Aceite: `grep -c 'isLoading || !campaign' src/pages/SalesCampaignDetail.tsx` retorna 0; /campanhas/id-inexistente mostra "Campanha não encontrada"
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E121 — Avisar no Ponto quando o registro de hoje não carregou

* Onda: 7 Estados e retorno
* Tipo: Correção
* Problema: A tela lê só data de 4 consultas; se a do dia falha, mostra "--:--", libera o botão Check-in e diz que não houve entrada.
* Usuário percebe: Quem já bateu o ponto sabe que o registro existe, mesmo se a tela falhar.
* Evidência: `src/pages/Attendance.tsx:29`, `src/pages/Attendance.tsx:30`, `src/pages/Attendance.tsx:90`, `src/pages/Attendance.tsx:116`, `src/pages/Attendance.tsx:146` (4 consultas sem carregando nem erro) · **NÃO VERIFICADO VISUALMENTE** (achado pelo código)
* Mudança: Ler isLoading, isError e refetch de useTodayAttendance e useRecentAttendance. No cartão "Registro de hoje": carregando → &lt;Skeleton className="h-40 w-full" />; erro → &lt;ErrorState compact title="Não foi possível carregar o ponto de hoje" description="Seu registro não foi perdido." onRetry={() => void refetch()} /> no lugar dos horários e dos botões. Na tabela "Registros recentes": os mesmos dois estados e, vazia, "Nenhum registro ainda. Faça o check-in acima para começar."
* Arquivos: src/pages/Attendance.tsx
* Aceite: `grep -L 'isError' src/pages/Attendance.tsx | wc -l` retorna 0; com a consulta do dia bloqueada, o botão Check-in não aparece
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E122 — Mostrar erro com "Tentar novamente" nas telas de uso diário

* Onda: 7 Estados e retorno
* Tipo: Correção
* Problema: 8 telas de uso diário tratam falha como vazio: o feed diz "Nenhuma atividade nesse filtro", a trilha diz "Trilha não encontrada", as conquistas mostram 0.
* Usuário percebe: Quando a conexão falha, a tela diz isso e oferece tentar de novo.
* Evidência: `src/pages/SocialFeed.tsx:66`, `src/pages/SocialFeed.tsx:184`, `src/pages/LearningTrails.tsx:43`, `src/pages/TrailDetail.tsx:143`, `src/pages/Achievements.tsx:67`, `src/pages/Goals.tsx:27` (8 páginas com 0 uso de ErrorState) · **NÃO VERIFICADO VISUALMENTE** (achado pelo código)
* Mudança: Em cada página: ler isError e refetch da consulta principal (a que alimenta a lista ou os números) e, logo depois do ramo de carregando e antes do de vazio, mostrar &lt;ErrorState compact title="Não foi possível carregar &lt;nome do conteúdo>" description="Verifique a conexão e tente de novo." onRetry={() => void refetch()} />. Os hooks useGoals, useSocialFeed, useSeasonalEventDetail e useFeedback360 devem devolver isError e refetch da consulta principal.
* Arquivos: src/pages/SocialFeed.tsx, src/pages/LearningTrails.tsx, src/pages/TrailDetail.tsx, src/pages/Achievements.tsx, src/pages/PersonalStats.tsx, src/pages/SeasonalEventDetail.tsx, src/pages/Goals.tsx, src/pages/Feedback.tsx
* Aceite: `grep -L ErrorState src/pages/{SocialFeed,LearningTrails,TrailDetail,Achievements,PersonalStats,SeasonalEventDetail,Goals,Feedback}.tsx | wc -l` retorna 0; com a consulta principal bloqueada na rede, aparece "Tentar novamente" e não o texto de vazio
* Impacto: A · Esforço: M · Risco: B
* Depende de: —
* Status: [x]

### E123 — Mostrar erro com "Tentar novamente" nos jogos do colaborador

* Onda: 7 Estados e retorno
* Tipo: Correção
* Problema: 14 telas de jogo não leem o erro da consulta; a falha aparece como "Nenhum leilão aberto", "Nenhum torneio disponível" ou "Nenhuma pergunta publicada hoje".
* Usuário percebe: Falha de internet deixa de parecer falta de novidade.
* Evidência: `src/pages/AuctionsPage.tsx:14`, `src/pages/AuctionsPage.tsx:52`, `src/pages/DailyWagerPage.tsx:39`, `src/pages/DailyWagerPage.tsx:117`, `src/pages/TournamentsPage.tsx:50`, `src/pages/BossBattlePage.tsx:114` (14 páginas com 0 uso de ErrorState) · **NÃO VERIFICADO VISUALMENTE** (achado pelo código)
* Mudança: Em cada página: ler isError e refetch da consulta principal (a que alimenta a lista ou os números) e, logo depois do ramo de carregando e antes do de vazio, mostrar &lt;ErrorState compact title="Não foi possível carregar &lt;nome do conteúdo>" description="Verifique a conexão e tente de novo." onRetry={() => void refetch()} />.
* Arquivos: src/pages/AuctionsPage.tsx, src/pages/PredictionMarketsPage.tsx, src/pages/ScratchCardPage.tsx, src/pages/CardAlbumPage.tsx, src/pages/LightningQuizPage.tsx, src/pages/MemoryGamePage.tsx, src/pages/SequenceGamePage.tsx, src/pages/BoardTrailPage.tsx, src/pages/DailyWagerPage.tsx, src/pages/TournamentsPage.tsx, src/pages/DepartmentWarPage.tsx, src/pages/BossBattlePage.tsx, src/pages/DailyQuiz.tsx, src/pages/Duels.tsx
* Aceite: `grep -L ErrorState src/pages/{AuctionsPage,PredictionMarketsPage,ScratchCardPage,CardAlbumPage,LightningQuizPage,MemoryGamePage,SequenceGamePage,BoardTrailPage,DailyWagerPage,TournamentsPage,DepartmentWarPage,BossBattlePage,DailyQuiz,Duels}.tsx | wc -l` retorna 0; com a consulta principal bloqueada na rede, aparece "Tentar novamente" e não o texto de vazio
* Impacto: A · Esforço: M · Risco: B
* Depende de: —
* Status: [x]

### E124 — Mostrar erro com "Tentar novamente" nos painéis de gestão e clima

* Onda: 7 Estados e retorno
* Tipo: Correção
* Problema: 10 painéis não leem o erro; indicadores viram zero, e o diagnóstico de clima e a NR-1 dizem "Resultados protegidos por anonimato".
* Usuário percebe: O gestor para de ver zero quando a consulta falhou.
* Evidência: `src/pages/ExecutiveDashboard.tsx:70`, `src/pages/BIDashboard.tsx:43`, `src/pages/ManagerDashboard.tsx:46`, `src/pages/ClimateDiagnostics.tsx:206`, `src/pages/Nr1Risks.tsx:125`, `src/pages/ActionPlans.tsx:99` (10 páginas com 0 uso de ErrorState) · **NÃO VERIFICADO VISUALMENTE** (achado pelo código)
* Mudança: Em cada página: ler isError e refetch da consulta principal (a que alimenta a lista ou os números) e, logo depois do ramo de carregando e antes do de vazio, mostrar &lt;ErrorState compact title="Não foi possível carregar &lt;nome do conteúdo>" description="Verifique a conexão e tente de novo." onRetry={() => void refetch()} />. Em painel com várias consultas, basta uma com erro: mostrar um único ErrorState no topo do conteúdo com onRetry chamando o refetch de todas. Em ClimateDiagnostics:206 e Nr1Risks:125, acrescentar && !isError à condição do aviso de anonimato.
* Arquivos: src/pages/ManagerDashboard.tsx, src/pages/EngagementReports.tsx, src/pages/AuditLogs.tsx, src/pages/RealTimeAnalytics.tsx, src/pages/BIDashboard.tsx, src/pages/ExecutiveDashboard.tsx, src/pages/ClimateDiagnostics.tsx, src/pages/OpinionChannel.tsx, src/pages/ActionPlans.tsx, src/pages/Nr1Risks.tsx
* Aceite: `grep -L ErrorState src/pages/{ManagerDashboard,EngagementReports,AuditLogs,RealTimeAnalytics,BIDashboard,ExecutiveDashboard,ClimateDiagnostics,OpinionChannel,ActionPlans,Nr1Risks}.tsx | wc -l` retorna 0; com a consulta principal bloqueada na rede, aparece "Tentar novamente" e não o texto de vazio
* Impacto: A · Esforço: M · Risco: B
* Depende de: —
* Status: [x]

### E125 — Dizer o que fazer nas mensagens de erro em vez de mostrar o erro técnico

* Onda: 7 Estados e retorno
* Tipo: Padronização
* Problema: 41 avisos repassam o texto cru do servidor ou só "Erro"/"Falha" (ex.: "Erro ao atualizar: {mensagem do banco}"), sem orientar a pessoa.
* Usuário percebe: Quando algo falha, a pessoa sabe se tenta de novo, confere a internet ou chama o RH.
* Evidência: `src/hooks/useDevelopmentPlans.ts:41`, `src/hooks/useENPS.ts:62`, `src/hooks/useShop.ts:170`, `src/components/manager/QuestsList.tsx:59`, `src/hooks/useSalesCampaigns.ts:148`, `src/pages/Leagues.tsx:66` (41 linhas em 11 arquivos; em todo o código, varredura automática achou cerca de 400 textos de erro sem orientação) · **NÃO VERIFICADO VISUALMENTE** (achado pelo código)
* Mudança: toast.error(`Erro ao criar plano: ${error.message}`) → showErrorToast(error, "criar o plano") de src/lib/errorMessages.ts (título "Erro ao criar o plano" e descrição com o que fazer); "Falha no enrollment" → "Não foi possível adicionar os participantes"; "Erro desconhecido." → getErrorMessage(error) com botão "Tentar novamente".
* Arquivos: src/hooks/useDevelopmentPlans.ts, src/hooks/useENPS.ts, src/hooks/useNineBox.ts, src/hooks/useShop.ts, src/hooks/useMentorship.ts, src/hooks/useMissions.ts, src/hooks/useAvatar.ts, src/hooks/useSalesCampaigns.ts, src/components/manager/QuestsList.tsx, src/pages/Leagues.tsx, src/pages/Mentoria.tsx
* Aceite: `` rg -n 'toast\.error\((`[^`]*\$\{error\.message|error\.message \|\|)|title: \"Erro\", description: error\.message|title: \"Falha( no enrollment)?\"|\"Erro desconhecido\.\"' src/hooks/useDevelopmentPlans.ts src/hooks/useENPS.ts src/hooks/useNineBox.ts src/hooks/useShop.ts src/hooks/useMentorship.ts src/hooks/useMissions.ts src/hooks/useAvatar.ts src/hooks/useSalesCampaigns.ts src/components/manager/QuestsList.tsx src/pages/Leagues.tsx src/pages/Mentoria.tsx `` deve sair vazio (hoje devolve 41 linhas)
* Impacto: A · Esforço: M · Risco: B
* Depende de: —
* Status: [x]

## Onda 8 — Navegação e acessibilidade

### E126 — Mostrar o título da página nas telas que escondem o cabeçalho

* Onda: 8 Navegação e acessibilidade
* Tipo: Correção
* Problema: 16 telas passam hideHeader e no computador ficam sem h1; /surveys não tem nenhum título. /feed, /leagues e /quiz ficam sem h1 também em 375 px.
* Usuário percebe: Toda tela mostra o próprio nome no topo, e o leitor de tela o anuncia.
* Evidência: `src/pages/Attendance.tsx:222`, `src/pages/Leagues.tsx:37`, `src/pages/ContinuousEngagement.tsx:72`, `src/pages/ClimateDiagnostics.tsx:330`, `src/pages/OpinionChannel.tsx:158`, `src/pages/ActionPlans.tsx:199`, `src/components/navigation/PageShell.tsx:129` (13 arquivos de página; Feed, Quiz e Pesquisas ficam em etapas próprias)
* Mudança: Nas 11 telas que já têm `const isMobile` (ContinuousEngagement, Attendance, PersonalStats, ActionPlans, Announcements, ClimateDiagnostics, Checkins, OpinionChannel, Nr1Risks, ClimateSurveys, ClimateSurveyAdmin): `hideHeader` → `hideHeader={isMobile}`. Em Leagues: remover `hideHeader`. Em Profile: criar `const isMobile = useIsMobile()` e usar `hideHeader={isMobile}` nas 4 ocorrências. Em PersonalStats, apagar o título próprio (h2 "Estatísticas pessoais", linhas 156-167). Em ClimateSurveyAdmin, remover o Voltar repetido (linhas 84-86) e pôr `backFallback="/clima"` no `PageShell`.
* Arquivos: as 13 páginas citadas em Mudança (src/pages)
* Aceite: `grep -rnE 'hideHeader( *>|$)' src/pages --include=*.tsx | grep -vE 'Index|SocialFeed|DailyQuiz|Surveys.tsx' | wc -l` retorna 0; em 1366 px cada uma das 13 telas tem exatamente 1 h1 e o botão Voltar; `src/test/cabecalhoMobile.test.ts` passa
* Impacto: A · Esforço: M · Risco: M
* Depende de: —
* Status: [x]

### E127 — Aumentar o contraste dos nomes na barra inferior do celular

* Onda: 8 Navegação e acessibilidade
* Tipo: Correção
* Problema: Os nomes das abas inativas têm 3,68:1 no tema claro, em 12 px.
* Usuário percebe: Dá para ler "Ligas", "Loja" e "Metas" mesmo sob sol.
* Evidência: `src/components/mobile/MobileBottomNav.tsx:309` (88 das 92 telas em 375 px)
* Mudança: cor do rótulo inativo → `text-muted-foreground` sem opacidade; `bg-card/70 backdrop-blur-[32px]` → `bg-card`
* Arquivos: src/components/mobile/MobileBottomNav.tsx
* Aceite: em 375 px o contraste calculado do rótulo inativo é 4,5:1 ou mais nos dois temas
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E128 — Trocar "Dashboard" por "Início" no menu, na trilha e nos botões de voltar

* Onda: 8 Navegação e acessibilidade
* Tipo: Padronização
* Problema: A primeira tela é chamada de "Dashboard" em 10 linhas; o nome aparece no começo da trilha de quase todas as telas.
* Usuário percebe: A pessoa reconhece o caminho de volta para o começo.
* Evidência: `src/lib/routes.ts:75`, `src/hooks/useSEO.ts:20`, `src/components/IpAccessGuard.tsx:79`, `src/components/rbac/ProtectedRoute.tsx:167`, `src/pages/NotFound.tsx:82`, `src/components/onboarding/tours/dashboardTour.ts:13` (10 linhas em 8 arquivos)
* Mudança: label "/" "Dashboard" → "Início"; título de useSEO e h1/PageShell de Index.tsx → "Início"; "Ir para o Dashboard" → "Ir para o início"; "Bem-vindo ao Dashboard! 🎉" → "Boas-vindas ao Task Gifts"; "Tour do Dashboard" → "Tour da tela inicial"; rótulo em DashboardHeader → "Início". Ajustar os testes que procuram o texto antigo.
* Arquivos: src/lib/routes.ts, src/hooks/useSEO.ts, src/pages/Index.tsx, src/components/IpAccessGuard.tsx, src/components/rbac/ProtectedRoute.tsx, src/pages/NotFound.tsx, src/components/onboarding/tours/dashboardTour.ts, src/components/dashboard/DashboardHeader.tsx
* Aceite: `rg -n '"/": \{ label: "Dashboard"|title: .Dashboard.,|title="Dashboard"|homeLabel="Ir para o Dashboard"|(ao|do) Dashboard[!"]|^\s*Dashboard$|>Dashboard</h1>' src/lib/routes.ts src/hooks/useSEO.ts src/pages/Index.tsx src/components/IpAccessGuard.tsx src/components/rbac/ProtectedRoute.tsx src/pages/NotFound.tsx src/components/onboarding/tours/dashboardTour.ts src/components/dashboard/DashboardHeader.tsx` deve sair vazio (hoje devolve 10 linhas)
* Impacto: A · Esforço: P · Risco: M
* Depende de: —
* Status: [x]

### E129 — Usar h2 no título de cartão e parágrafo no título de aviso

* Onda: 8 Navegação e acessibilidade
* Tipo: Padronização
* Problema: CardTitle sai como h3 e AlertTitle como h5 por padrão; cerca de 45 das 92 telas medidas pulam de h1 para h3.
* Usuário percebe: Quem navega por títulos no leitor de tela percorre a página sem níveis faltando.
* Evidência: `src/components/ui/card.tsx:83`, `src/components/ui/alert.tsx:31` (0 usos de as="h2" em CardTitle no projeto) · **NÃO VERIFICADO VISUALMENTE** (achado pelo código)
* Mudança: card.tsx:83 as: Tag = "h3" → as: Tag = "h2" (classe e tamanho não mudam). alert.tsx:31 &lt;h5 …> → &lt;p …> com as mesmas classes. Ajustar os testes que procuram CardTitle com level: 3 para level: 2.
* Arquivos: src/components/ui/card.tsx, src/components/ui/alert.tsx e testes afetados
* Aceite: `grep -c 'Tag = "h3"' src/components/ui/card.tsx` retorna 0 e `grep -c '<h5' src/components/ui/alert.tsx` retorna 0; em /admin/api-keys os títulos vão de h1 para h2
* Impacto: M · Esforço: P · Risco: M
* Depende de: —
* Status: [x]

### E130 — Dar nome às abas e aos botões que só mostram ícone

* Onda: 8 Navegação e acessibilidade
* Tipo: Correção
* Problema: Em 375 px as 4 abas do painel executivo ficam só com ícone e sem nome; outros 8 botões (tocar aula, expandir pessoa, copiar segredo, limpar filtro, atualizar, reconectar, incluir evento, abrir comentários — 10 vezes na Home em 1920) não têm aria-label.
* Usuário percebe: Cada aba e cada botão de ícone tem nome, no celular e no leitor de tela.
* Evidência: `src/pages/ExecutiveDashboard.tsx:119`, `src/components/AvatarCustomizer.tsx:196`, `src/components/lms/ModuleViewer.tsx:158`, `src/components/ChurnPredictionPanel.tsx:107`, `src/components/social/FeedFilters.tsx:106`, `src/pages/WebhookSubscriptionNew.tsx:209` (10 arquivos)
* Mudança: ExecutiveDashboard:119-122 "hidden sm:inline" → sem classe (texto sempre visível; a lista já rola). AvatarCustomizer:198 "text-xs hidden md:block" → "text-xs". Acrescentar aria-label: ModuleViewer:158 "Iniciar aula"; ChurnPredictionPanel:107 {isOpen ? "Ocultar detalhes" : "Ver detalhes"}; FeedFilters:106 "Remover filtro de tipo"; WebhookSubscriptionNew:209 "Copiar segredo" e :212 "Gerar novo segredo"; EditWebhookDialog:230 "Incluir evento"; SocialFeed:139 "Atualizar feed"; OfflineIndicator:84 "Reconectar"; ActivityComments:86 aria-label="Comentários" e aria-expanded={isOpen}.
* Arquivos: src/pages/ExecutiveDashboard.tsx, src/pages/SocialFeed.tsx, src/pages/WebhookSubscriptionNew.tsx, src/components/AvatarCustomizer.tsx, ActivityComments.tsx, ChurnPredictionPanel.tsx, OfflineIndicator.tsx, lms/ModuleViewer.tsx, social/FeedFilters.tsx, webhooks/EditWebhookDialog.tsx
* Aceite: `grep -cE 'TabsTrigger.*hidden sm:inline' src/pages/ExecutiveDashboard.tsx` retorna 0; em 375 px as 4 abas de /executivo mostram o texto
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E131 — Colocar rótulo visível nos formulários e nome nos interruptores

* Onda: 8 Navegação e acessibilidade
* Tipo: Correção
* Problema: Formulários de meta, anúncio, etapa de missão, plano de ação e pós-incidente usam só texto de exemplo; em GoalsWidget são 5 de 5 campos sem rótulo. 16 interruptores de segurança, som e regras não têm nome.
* Usuário percebe: O nome do campo continua visível depois de digitar.
* Evidência: `src/components/GoalsWidget.tsx:127`, `src/components/GoalsWidget.tsx:177`, `src/components/AnnouncementsBoard.tsx:173`, `src/components/quest-builder/QuestStepEditor.tsx:109`, `src/components/security/SecurityNotificationsToggle.tsx:140`, `src/components/admin/PenaltyRulesManager.tsx:220` (cerca de 60 campos e 16 interruptores)
* Mudança: Campo de formulário: acrescentar &lt;Label htmlFor={id}> acima com o texto do placeholder (obrigatório com " *") e id no Input, Textarea ou SelectTrigger, dentro de &lt;div className="space-y-2">; o placeholder vira exemplo ou sai. Interruptor e controle deslizante: aria-labelledby apontando para o id do &lt;p> que já descreve a opção ao lado. Comentário e chat (ActivityComments:185, AICoachDialog:492, ENPSSurveyWidget:214, PulseSurveyWidget:145, MoodTrackerWidget:109): aria-label com o texto do placeholder.
* Arquivos: GoalsWidget, AnnouncementsBoard, quest-builder/QuestStepEditor, quest-builder/QuestFormSections, admin/pdi/PlanDetailView, admin/PenaltyRulesManager, admin/PermissionsManager, admin/permissions/PermissionModuleAccordion, admin/IpWhitelistManager, admin/ninebox/CreateEvaluationForm, admin/ninebox/EditEvaluationDialog, security/SecurityNotificationsToggle, SoundSettingsCard, ActivityComments, AICoachDialog, ENPSSurveyWidget, PulseSurveyWidget, MoodTrackerWidget (src/components); src/pages/Postmortems.tsx, ManagerDashboard.tsx, Mentoria.tsx, WebhookSubscriptionNew.tsx, SalesCampaignDetail.tsx
* Aceite: `grep -LE '<Label|aria-label(ledby)?=' src/components/GoalsWidget.tsx src/components/AnnouncementsBoard.tsx src/components/quest-builder/QuestStepEditor.tsx src/components/security/SecurityNotificationsToggle.tsx | wc -l` retorna 0; clicar no rótulo leva o foco ao campo
* Impacto: A · Esforço: G · Risco: B
* Depende de: —
* Status: [x]

### E132 — Trocar cartão clicável por botão ou link nas telas do colaborador

* Onda: 8 Navegação e acessibilidade
* Tipo: Correção
* Problema: 13 cartões e etiquetas das telas de uso diário respondem só ao clique do mouse: são div, Card ou Badge com onClick, sem papel nem tabIndex.
* Usuário percebe: Quem usa teclado abre desafio, meta, pesquisa, evento e trilha indicada.
* Evidência: `src/components/AutoChallengesWidget.tsx:145`, `src/components/GoalsWidget.tsx:216`, `src/components/PulseSurveyWidget.tsx:188`, `src/components/SeasonalEventBanner.tsx:37`, `src/components/MoodTrackerWidget.tsx:102`, `src/components/quiz/MagicCardQuiz.tsx:61` (13 pontos em 12 arquivos) · **NÃO VERIFICADO VISUALMENTE** (achado pelo código)
* Mudança: Cartão que expande (AutoChallengesWidget:139, GoalsWidget:212, ui/weekly-goals-tracker:128): role="button" tabIndex={0} aria-expanded={isExpanded} e onKeyDown (Enter e Espaço chamam a mesma ação, com e.preventDefault(), só quando e.target === e.currentTarget). Cartão que abre algo (PulseSurveyWidget:185, SeasonalEventBanner:35, TrailRecommendations:254, checkins/CheckinCard:36, ProfileAvatarSection:277, quiz/MagicCardQuiz:57): role="button" tabIndex={0}, aria-label com o título e o mesmo onKeyDown. MoodTrackerWidget:98: envolver o texto em &lt;button type="button" aria-pressed={…}> com as classes do Badge. DailyQuiz:177 e a do Show do milhão: tirar o onClick do Card e pôr no &lt;Button> interno que já existe.
* Arquivos: os 12 arquivos citados em Mudança
* Aceite: `grep -LE 'role="button"|aria-pressed' src/components/{AutoChallengesWidget,GoalsWidget,SeasonalEventBanner,TrailRecommendations,MoodTrackerWidget,ProfileAvatarSection}.tsx src/components/checkins/CheckinCard.tsx src/components/quiz/MagicCardQuiz.tsx src/components/ui/weekly-goals-tracker.tsx | wc -l` retorna 0; com Tab e Enter dá para abrir cada um
* Impacto: A · Esforço: M · Risco: B
* Depende de: —
* Status: [x]

### E133 — Aumentar para 24 px os alvos menores que isso no mouse

* Onda: 8 Navegação e acessibilidade
* Tipo: Ajuste
* Problema: Em 1366 px há botões e links de 14×14 (remover pessoa da equipe, ajuda), 20×20 (mostrar senha), 22×16 (comentários do feed) e 22×22 (compartilhar conquista); a trilha de navegação tem 20 px de altura em 48 telas.
* Usuário percebe: Fica mais fácil acertar o clique em ícones pequenos.
* Evidência: `src/components/campaigns/CampaignTeamsPanel.tsx:361`, `src/components/HelpTooltip.tsx:31`, `src/components/auth/AuthFormContent.tsx:159`, `src/components/ActivityComments.tsx:89`, `src/components/achievements/AchievementGrid.tsx:237`, `src/components/navigation/GlobalBreadcrumbs.tsx:148` (8 componentes)
* Mudança: Acrescentar "inline-flex min-h-6 min-w-6 items-center justify-center" em CampaignTeamsPanel:361, HelpTooltip:31, AuthFormContent:159 e AchievementGrid:237; "min-h-6" em ActivityComments:89, ActivityReactions:64, GlobalBreadcrumbs:148 e no link "métricas" (Postmortems:1017, ExecutiveMonthlyReport:658). O ícone não muda de tamanho.
* Arquivos: src/components/campaigns/CampaignTeamsPanel.tsx, HelpTooltip.tsx, auth/AuthFormContent.tsx, ActivityComments.tsx, ActivityReactions.tsx, achievements/AchievementGrid.tsx, navigation/GlobalBreadcrumbs.tsx, src/pages/Postmortems.tsx, src/pages/ExecutiveMonthlyReport.tsx
* Aceite: `grep -L 'min-h-6' src/components/campaigns/CampaignTeamsPanel.tsx src/components/HelpTooltip.tsx src/components/auth/AuthFormContent.tsx src/components/ActivityComments.tsx src/components/ActivityReactions.tsx src/components/navigation/GlobalBreadcrumbs.tsx | wc -l` retorna 0 e `grep -c 'flex h-8 w-8' src/components/achievements/AchievementGrid.tsx` retorna 1 (o compartilhar da conquista já tem 32 px, acima do mínimo, e dispensa o `min-h-6`)
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

## Onda 9 — Responsivo, textos e formatos

### E134 — Acentuar os nomes do menu e das telas

* Onda: 9 Responsivo, textos e formatos
* Tipo: Correção
* Problema: O arquivo que dá nome ao menu, à trilha e às abas do navegador traz nomes sem acento: Estatisticas, Leilao, Missoes, Seguranca.
* Usuário percebe: O sistema passa a ser lido em português correto em todas as telas.
* Evidência: `src/lib/routes.ts:80`, `src/lib/routes.ts:86`, `src/lib/routes.ts:89`, `src/lib/routes.ts:98`, `src/lib/routes.ts:116`, `src/lib/routes.ts:194`
* Mudança: corrigir a acentuação dos campos `label` e `shortLabel` das rotas e dos nomes de grupo (`Gamificacao` → `Gamificação`, `Operacoes` → `Operações`); chaves e caminhos não mudam
* Arquivos: src/lib/routes.ts
* Aceite: `grep -cE 'abel: "[^"]*(Estatis|Chefao|Previsoes|previsoes|issoes|[Ll]eilao|Album|relampago|memoria|sequencia|Opinioes|acao|Relatorios|Permissoes|Seguranca)' src/lib/routes.ts` retorna 0
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E135 — Traduzir os cartões da tela inicial

* Onda: 9 Responsivo, textos e formatos
* Tipo: Padronização
* Problema: Os cartões da primeira tela do sistema têm 28 linhas em inglês ou jargão: "OPERATIVE_ID", "ENEMY", "Tactical ops", "Power XP", "Global rank", "SYSTEM://".
* Usuário percebe: Ao entrar, a pessoa entende o painel sem adivinhar termos de jogo de guerra.
* Evidência: `src/components/WeeklyChallengeCard.tsx:174`, `src/components/LiveLeaderboard.tsx:313`, `src/components/StatsGrid.tsx:296`, `src/components/dashboard/DashboardHeader.tsx:198`, `src/components/DepartmentMissions.tsx:188`, `src/components/DailyQuests.tsx:105` (28 linhas em 8 arquivos)
* Mudança: "Weekly duel/Domínio do setor" → "Duelo da semana/Você contra um colega"; "{d}D {h}H REMAINING" → "Faltam {d} d {h} h"; "OPERATIVE_ID/TARGET_ID" → remover; "YOU/ENEMY" → "Você/Adversário"; "Leaderboard/Realtime/Operative/You/LVL/Access Full Archives" → "Classificação/Ao vivo/Você/Você/Nível/Ver classificação completa"; "Power XP/Lvl/On fire/Global rank/Recruta" → "XP/Nível/Sequência/Posição geral/Iniciante"; "Tactical Intelligence Hub" e "SYSTEM://" → remover; "Tactical ops" → "Missões do departamento"; "Missões de combate" → "Missões do dia"; "Sincronização" → "Concluído"; "Progresso de recruta" → "Primeiros passos"; "Operando em Modo elite • Rumo ao 10/10" → remover.
* Arquivos: src/components/WeeklyChallengeCard.tsx, src/components/LiveLeaderboard.tsx, src/components/StatsGrid.tsx, src/components/dashboard/DashboardHeader.tsx, src/components/dashboard/DashboardFooter.tsx, src/components/DepartmentMissions.tsx, src/components/DailyQuests.tsx, src/components/onboarding/OnboardingWidget.tsx
* Aceite: `rg -n 'Weekly duel|Domínio do setor|REMAINING|OPERATIVE_ID|TARGET_ID|\"YOU\"|\"ENEMY\"|Motor de duelos|>Leaderboard<|^\s*Realtime$|\"Operative\"|\"You\"|LVL \{|Access Full|Power XP|Lvl \$|\"On fire\"|Global rank|\"Recruta\"|Tactical|SYSTEM://|Missões de combate|Sincronização:|Progresso de recruta|Modo elite' src/components/WeeklyChallengeCard.tsx src/components/LiveLeaderboard.tsx src/components/StatsGrid.tsx src/components/dashboard src/components/DepartmentMissions.tsx src/components/DailyQuests.tsx src/components/onboarding/OnboardingWidget.tsx` deve sair vazio (hoje devolve 28 linhas)
* Impacto: A · Esforço: M · Risco: B
* Depende de: —
* Status: [x]

### E136 — Traduzir a tela Ligas, hoje quase toda em inglês

* Onda: 9 Responsivo, textos e formatos
* Tipo: Padronização
* Problema: Pelo menos 16 linhas da tela Ligas estão em inglês militar: "Operational level", "Cycle reset in", "Combat rank", "Field reports", "REASSIGNED".
* Usuário percebe: O colaborador entende em que liga está, quanto falta e se subiu ou caiu.
* Evidência: `src/components/LeagueCard.tsx:186`, `src/components/LeagueCard.tsx:248`, `src/components/LeagueCard.tsx:358`, `src/pages/Leagues.tsx:123`, `src/pages/Leagues.tsx:146`, `src/pages/Leagues.tsx:207` (16 linhas em 2 arquivos)
* Mudança: "Operational level" → "Sua liga"; "Cycle reset in" → "Termina em"; "Xp protocol / +72% YIELD" → "Bônus de XP / +72%"; "Combat rank" → "Sua posição"; "Weekly intel" → "XP da semana"; "Global operatives" → "Classificação"; "Live feed" → "Ao vivo"; remover "Victory is the only acceptable outcome" e "Archive v2.0"; "Perks da divisão" → "Vantagens da liga"; "Field reports" → "Histórico"; "PROMOTION/REASSIGNED/MAINTAINED" → "Subiu/Caiu/Manteve"; "{x} INTEL" → "{formatNumber(x)} XP"; remover "Elite performance"; "Analyze All Divisions" → "Ver todas as ligas".
* Arquivos: src/components/LeagueCard.tsx, src/pages/Leagues.tsx
* Aceite: `rg -n 'Operational level|Cycle reset in|Xp protocol|YIELD|Combat rank|Weekly intel|Global operatives|Live feed|Victory is|Perks da|Field reports|Archive v2|REASSIGNED|INTEL<|Elite performance|Analyze All' src/components/LeagueCard.tsx src/pages/Leagues.tsx` deve sair vazio (hoje devolve 16 linhas)
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E137 — Trocar a linguagem militar da tela Metas por português simples

* Onda: 9 Responsivo, textos e formatos
* Tipo: Padronização
* Problema: A tela chamada "Metas" no menu abre como "Terminal de diretrizes" e usa 27 linhas de jargão ("Autorizar diretriz", "Meus goals", "TOKENS", "Anexar KR").
* Usuário percebe: A pessoa entende de primeira onde está, o que é cada número e o que o botão faz.
* Evidência: `src/pages/Goals.tsx:82`, `src/pages/Goals.tsx:130`, `src/pages/Goals.tsx:176`, `src/pages/Goals.tsx:187`, `src/components/goals/GoalCard.tsx:168`, `src/components/goals/GoalCard.tsx:182` (27 linhas em 2 arquivos)
* Mudança: "Terminal de diretrizes" → "Metas"; subtítulo → "Acompanhe seus objetivos e resultados-chave"; "Diretrizes ativas" → "Metas ativas"; "Protocolos concluídos" → "Metas concluídas"; "Centro de operações" → "Suas metas"; "Criar nova diretriz" → "Nova meta"; remover "Autorização de protocolo tático nível 1"; "Título da Operação" → "Título"; "Briefing técnico" → "Descrição"; "Prioridade de campo" → "Prioridade"; "Data limite de sincronização" → "Prazo"; "AUTORIZAR DIRETRIZ" → "Criar meta"; "Novo objetivo" → "Nova meta"; "Meus goals/TIME/EMPRESA" → "Minhas metas/Equipe/Empresa"; "Operação finalizada" → "Concluída"; "Estado crítico" → "Em risco"; "Protocolo prazo" → "Prazo"; "TOKENS" → "moedas"; "Key results/Anexar KR" → "Resultados-chave/Adicionar resultado"; "Autorizar registro" → "Salvar resultado"; "Finalizar missão" → "Concluir meta".
* Arquivos: src/pages/Goals.tsx, src/components/goals/GoalCard.tsx
* Aceite: `rg -ni 'diretriz|protocolo|centro de opera|briefing|t[íi]tulo da opera|prioridade de campo|sincroniza|meus goals|pageName=.Goals|key results?|opera[çc][ãa]o finalizada|estado cr[íi]tico|TOKENS|anexar KR|autorizar registro|finalizar miss' src/pages/Goals.tsx src/components/goals/GoalCard.tsx` deve sair vazio (hoje devolve 27 linhas)
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E138 — Traduzir os cartões e o detalhe das Trilhas

* Onda: 9 Responsivo, textos e formatos
* Tipo: Padronização
* Problema: Os 4 números do topo de Trilhas estão em inglês ("Active protocols", "Total finished") e o detalhe mostra "XP Reward", "Sync protocol progress", "6 COMPLETED": 16 linhas.
* Usuário percebe: Quem estuda vê quanto já fez e quanto falta em português.
* Evidência: `src/components/trails/TrailStatsCards.tsx:14`, `src/components/trails/TrailStatsCards.tsx:16`, `src/components/trails/TrailCard.tsx:99`, `src/pages/TrailDetail.tsx:360`, `src/pages/TrailDetail.tsx:376`, `src/pages/TrailDetail.tsx:585` (16 linhas em 4 arquivos)
* Mudança: "Catalog · Active Protocols" → "Trilhas disponíveis"; "Active · In Progress" → "Em andamento"; "Mastered · Total Finished" → "Concluídas"; "Reward · Total XP" → "XP ganho"; "Sync progress/Sync protocol progress" → "Progresso"; "Protocolo Bloqueado: Complete os pré-requisitos" → "Trilha bloqueada: conclua antes os pré-requisitos"; "{x} XP Reward" → "{formatNumber(x)} XP"; "{n} COMPLETED / {n} PENDING" → "{n} concluídos / {n} pendentes"; "Status da missão" → "Seu andamento"; "Coins corporativos" → "Moedas"; "Badge de mestria" → "Medalha da trilha"; no leitor "Finalizar Protocolo de Quiz/Próxima Fase/Protocolo concluído" → "Enviar avaliação/Próxima pergunta/Avaliação concluída".
* Arquivos: src/components/trails/TrailStatsCards.tsx, src/components/trails/TrailCard.tsx, src/pages/TrailDetail.tsx, src/components/lms/ModuleViewer.tsx
* Aceite: `rg -n 'label: \"(Catalog|Active|Mastered|Reward)\"|Sync progress|Sync protocol|Protocolo|XP Reward|\} COMPLETED|\} PENDING|Status da missão|Coins corporativos|Badge de mestria|Próxima Fase' src/components/trails/TrailStatsCards.tsx src/components/trails/TrailCard.tsx src/pages/TrailDetail.tsx src/components/lms/ModuleViewer.tsx` deve sair vazio (hoje devolve 16 linhas)
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E139 — Trocar jargão por linguagem simples na loja e no quiz

* Onda: 9 Responsivo, textos e formatos
* Tipo: Correção
* Problema: A loja fala em "Módulos indisponíveis", "Custo operacional" e "Saldo remanescente", e o quiz em "flip", "streak", "Timer" e "Cadastre perguntas" para quem só joga.
* Usuário percebe: O colaborador lê "Preço" e "Saldo depois do resgate", e não termos de sistema.
* Evidência: `src/pages/Shop.tsx:346`, `src/pages/Shop.tsx:422`, `src/pages/Shop.tsx:527`, `src/pages/DailyQuiz.tsx:219`, `src/pages/DailyQuiz.tsx:232`, `src/pages/Shop.tsx:540` (2 telas)
* Mudança: Shop 346: "Recursos disponíveis" → "Prêmios". 422-424: "Nenhum prêmio nesta categoria" / "Novos prêmios chegam em breve. Enquanto isso, veja as outras categorias."; mostrar a ação "Ver todos os prêmios" só se `activeCategory !== "all"` (hoje o botão não muda nada em "Todos"). 326: "NÍVEL ELITE" / "NÍVEL {n}" → "Nível {n}". 527: "Custo operacional" → "Preço". 540: "Saldo remanescente" → "Saldo depois do resgate". DailyQuiz 215: "Cartas que viram"; 219: "Sequência de acertos vale bônus"; 279: "Tempo por pergunta e pontos de segurança"; 232 e 288: "Cadastre perguntas" → "Indisponível hoje".
* Arquivos: src/pages/Shop.tsx, src/pages/DailyQuiz.tsx
* Aceite: `rg -n 'Módulos indisponíveis|Custo operacional|Saldo remanescente|Recursos disponíveis|inventário completo|NÍVEL |streak para|flip interativas|Cadastre perguntas' src/pages/Shop.tsx src/pages/DailyQuiz.tsx | wc -l` retorna 0; `bun run test` passa
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E140 — Trocar o jargão da tela Conquistas e do bloco de comportamentos

* Onda: 9 Responsivo, textos e formatos
* Tipo: Padronização
* Problema: "Conquistas" no menu abre como "Terminal de conquistas", com 15 linhas do tipo "Registros de elite", "Operador Nível 10", "Protocolos ativos" e "TOKENS".
* Usuário percebe: A pessoa vê suas conquistas com nomes que usa no dia a dia.
* Evidência: `src/pages/Achievements.tsx:86`, `src/pages/Achievements.tsx:120`, `src/pages/Achievements.tsx:129`, `src/components/achievements/AchievementGrid.tsx:230`, `src/components/BehavioralBadgesWidget.tsx:122`, `src/components/BehavioralBadgesWidget.tsx:227`, `src/components/BehavioralBadgesWidget.tsx:202` (15 linhas em 3 arquivos)
* Mudança: "Terminal de conquistas" → "Conquistas"; subtítulo → "Veja o que você já desbloqueou e o que falta"; "Sincronização de dados" → "Seu progresso"; "Registros de elite desbloqueados" → "conquistas desbloqueadas"; remover o selo "Operador Nível"; "Todos arquivos" → "Todas"; "Recruta" → "Iniciante"; remover "ID: …"; "TOKENS" → "moedas"; "ARQUIVO DESBLOQUEADO: dd.MM.yyyy" → "Desbloqueada em dd/MM/yyyy"; "Protocolos ativos" → remover; "Badges de conduta" → "Medalhas de comportamento"; "Arquivos de conduta" → "Conquistadas"; "Protocolo completo" → "Tudo concluído". `{badge.rarity}` em BehavioralBadgesWidget → rótulo Comum, Raro, Épico ou Lendário. Tirar `uppercase` e `italic` desses textos.
* Arquivos: src/pages/Achievements.tsx, src/components/achievements/AchievementGrid.tsx, src/components/BehavioralBadgesWidget.tsx
* Aceite: `rg -n 'Terminal de conquistas|registros táticos|Sincronização de dados|Registros de elite|Operador Nível|Todos arquivos|Recruta|TOKENS|ARQUIVO DESBLOQUEADO|dd\.MM\.yyyy|Protocolos ativos|Badges de conduta|Arquivos de conduta|Protocolo completo' src/pages/Achievements.tsx src/components/achievements/AchievementGrid.tsx src/components/BehavioralBadgesWidget.tsx` deve sair vazio (hoje devolve 15 linhas)
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E141 — Trocar o jargão do Perfil por nomes comuns

* Onda: 9 Responsivo, textos e formatos
* Tipo: Padronização
* Problema: O Perfil mostra "Streak atual", "Coins" e "Quests" ao lado de "Laboratório de avatar", "Customizar arsenal" e "Promoção de patente": 22 linhas fora do vocabulário oficial.
* Usuário percebe: A pessoa reconhece os próprios números e sabe o que cada botão abre.
* Evidência: `src/pages/Profile.tsx:193`, `src/pages/Profile.tsx:192`, `src/components/ProfileAvatarSection.tsx:111`, `src/components/ProfileAvatarSection.tsx:122`, `src/components/profile/ProfileActivityTimeline.tsx:14`, `src/components/profile/ProfileAchievements.tsx:54` (22 linhas em 4 arquivos)
* Mudança: "Streak atual/Melhor streak" → "Sequência atual/Melhor sequência"; "Coins" → "Moedas"; "Quests" → "Missões"; "Laboratório de avatar" → "Avatar"; "Configuração de identidade visual tática" → "Escolha como você aparece para os colegas"; "Customizar arsenal" → "Personalizar"; "Domínio de coleção / 100% Sincronizado / módulos" → "Coleção / 100% / itens"; "Ver roadmap" → "Ver próximos"; "Energia sincronizada" → "XP recebido"; "Promoção de patente" → "Subiu de nível"; "Operação concluída" → "Missão concluída"; "Suprimentos adquiridos" → "Moedas gastas"; "Log de operações em tempo real" → "Suas atividades recentes"; remover "Histórico de elite"; "Expandir log completo" → "Ver tudo"; "Arsenal de conquistas" → "Conquistas"; "Operações concluídas" → "Desbloqueadas"; "Acessar arsenal completo" → "Ver todas as conquistas".
* Arquivos: src/pages/Profile.tsx, src/components/ProfileAvatarSection.tsx, src/components/profile/ProfileActivityTimeline.tsx, src/components/profile/ProfileAchievements.tsx
* Aceite: `rg -n 'Streak atual|Melhor streak|label: .Coins|label: .Quests|Laboratório de avatar|visual tática|Customizar arsenal|Domínio de coleção|Sincronizado|Ver roadmap|Energia sincronizada|patente|Operação concluída|Suprimentos adquiridos|Log de operações|Histórico de elite|log completo|Arsenal de|feitos táticos|Operações concluídas|missão confidencial|arsenal completo' src/pages/Profile.tsx src/components/ProfileAvatarSection.tsx src/components/profile/ProfileActivityTimeline.tsx src/components/profile/ProfileAchievements.tsx` deve sair vazio (hoje devolve 22 linhas)
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E142 — Usar Entrada e Saída nos botões do Ponto

* Onda: 9 Responsivo, textos e formatos
* Tipo: Padronização
* Problema: O cartão mostra os campos "Entrada" e "Saída", mas os botões logo abaixo dizem "Check-in" e "Check-out", e o aviso fala em "streak".
* Usuário percebe: Quem bate o ponto vê a mesma palavra no botão e no registro.
* Evidência: `src/pages/Attendance.tsx:122`, `src/pages/Attendance.tsx:134`, `src/pages/Attendance.tsx:153`, `src/components/AttendanceModule.tsx:249`, `src/hooks/useAttendance.ts:99`, `src/hooks/useAttendance.ts:137` (12 linhas em 4 arquivos)
* Mudança: "Check-in" → "Registrar entrada"; "Check-out" → "Registrar saída"; "O check-out fica disponível depois do check-in de hoje." → "A saída fica disponível depois da entrada de hoje."; "Aguardando check-in" → "Aguardando entrada"; "Streak de pontualidade" → "Sequência de pontualidade"; "Top streaks" → "Maiores sequências". O nome da tela Check-ins 1:1 não muda.
* Arquivos: src/pages/Attendance.tsx, src/components/AttendanceModule.tsx, src/components/AttendanceCalendar.tsx, src/hooks/useAttendance.ts
* Aceite: `rg -n '\"Check-(in|out)\"|\(Check-(in|out)\)|O check-out|Aguardando check-in|Check-(in|out) às|[Ss]treaks? (de pont|pontual)|de streak!|Top streaks' src/pages/Attendance.tsx src/components/AttendanceModule.tsx src/components/AttendanceCalendar.tsx src/hooks/useAttendance.ts` deve sair vazio (hoje devolve 12 linhas)
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E143 — Pôr separador de milhar em XP e moedas

* Onda: 9 Responsivo, textos e formatos
* Tipo: Correção
* Problema: XP e moedas aparecem sem separador em 25 linhas: "1940" em Trilhas, "1200" nos duelos, e o saldo da Pergunta do dia sai cru.
* Usuário percebe: Valores grandes ficam fáceis de ler, principalmente o saldo antes de apostar.
* Evidência: `src/pages/DailyWagerPage.tsx:274`, `src/components/duels/DuelCard.tsx:112`, `src/pages/TrailDetail.tsx:584`, `src/components/trails/TrailCard.tsx:76`, `src/pages/Leagues.tsx:232`, `src/components/shop-admin/PurchasesManager.tsx:140` (25 linhas em 10 arquivos)
* Mudança: {valor} → {formatNumber(valor)} de src/lib/format.ts (1940 → 1.940).
* Arquivos: src/pages/DailyWagerPage.tsx, src/components/duels/DuelCard.tsx, src/pages/TrailDetail.tsx, src/components/trails/TrailCard.tsx, src/pages/Leagues.tsx, src/components/shop-admin/PurchasesManager.tsx, src/components/shop-admin/PurchaseGovernanceDialog.tsx, src/components/board/BoardLeaderboard.tsx, src/components/search/SearchResultsList.tsx, src/components/prediction/PredictionMarketCard.tsx
* Aceite: `rg -n '\{(balance|entry\.stakeCoins|entry\.coins|row\.stake_coins|(duel|trail|quest|module)\.(xp|coin)_reward|(entry|entrada|myLeague)\.weekly_xp|purchase\.total_coins|recompensa\.price_coins|profile\.xp|option\.pool|myTotal)\}' src/pages/DailyWagerPage.tsx src/components/duels/DuelCard.tsx src/pages/TrailDetail.tsx src/components/trails/TrailCard.tsx src/pages/Leagues.tsx src/components/shop-admin/PurchasesManager.tsx src/components/shop-admin/PurchaseGovernanceDialog.tsx src/components/board/BoardLeaderboard.tsx src/components/search/SearchResultsList.tsx src/components/prediction/PredictionMarketCard.tsx` deve sair vazio (hoje devolve 25 linhas)
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E144 — Acentuar os textos das telas de missões, competências e pontuação

* Onda: 9 Responsivo, textos e formatos
* Tipo: Correção
* Problema: "Missoes de departamento", "Competencias" e "Bonus de antecipacao" estão sem acento em 58 linhas de 5 arquivos, inclusive no título da página.
* Usuário percebe: A tela passa a parecer revisada e confiável para o administrador.
* Evidência: `src/pages/MissoesDepartamentoAdmin.tsx:145`, `src/pages/MissoesDepartamentoAdmin.tsx:155`, `src/pages/CompetenciasAdmin.tsx:138`, `src/components/admin/TarefaPontuacaoManager.tsx:44`, `src/hooks/useMissions.ts:79`, `src/components/admin/MensagensColaboradores.tsx:547` (58 linhas em 5 arquivos)
* Mudança: Acentuar só o texto de tela: "Missoes" → "Missões", "missao(oes)" → "missão/missões" conforme a quantidade, "Competencias" → "Competências", "pontuacao" → "pontuação", "Nao foi possivel" → "Não foi possível", "Salvar alteracoes" → "Salvar alterações". Identificadores e chaves não mudam.
* Arquivos: src/pages/MissoesDepartamentoAdmin.tsx, src/pages/CompetenciasAdmin.tsx, src/components/admin/TarefaPontuacaoManager.tsx, src/components/admin/MensagensColaboradores.tsx, src/hooks/useMissions.ts
* Aceite: `rg -n 'Missoes de|missoes (diarias|ativas|alimentam)|issao(\(oes\)|"| criada| atualizada| excluida| cadastrada)|(Editar|Nova|Criar|Desativar|Ativar|Excluir|A|esta|uma) (missao|competencia)\b|Nenhuma competencia|"Competencias"|(das|Estas|Sem|de) competencias|competencia\(s\)|"[^"]*[Nn]ao (foi|consegue|respondeu|tem tel)|alteracoes|(Tarefas|Modulos) concluid|e concluida no|(valores|XP|moedas) padrao|Bonus de|>(Icone|Titulo|Descricao)<' src/pages/MissoesDepartamentoAdmin.tsx src/pages/CompetenciasAdmin.tsx src/components/admin/TarefaPontuacaoManager.tsx src/components/admin/MensagensColaboradores.tsx src/hooks/useMissions.ts | grep -vE ':[0-9]+:\s*(//|\*|/\*|\{/\*)'` deve sair vazio (hoje devolve 58 linhas)
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

### E145 — Formatar números no padrão brasileiro nos painéis de gestão

* Onda: 9 Responsivo, textos e formatos
* Tipo: Padronização
* Problema: Na mesma tela convivem “482.300” e “1240” (BI), “Meta: R$ 50000” (executivo) e “72.0” ao lado de “+45,5” (diagnóstico, NR-1 e clima): decimais com ponto e milhares sem separador.
* Usuário percebe: Os valores são lidos sem dúvida: 1.240, R$ 50.000 e 72,0.
* Evidência: `src/pages/BIDashboard.tsx:204`, `src/components/executive/ExecutiveMetricCard.tsx:76`, `src/pages/ExecutiveDashboard.tsx:114`, `src/components/engagement/diagnostics/PillarHeatmap.tsx:26`, `src/components/engagement/nr1/Nr1RiskMatrix.tsx:61`, `src/components/climate/ClimateSurveyResults.tsx:146` (10 arquivos)
* Mudança: Usar `formatNumber` de `src/lib/format.ts`: `x.toFixed(1)` → `formatNumber(x, 1)`; `value.toFixed(decimals)` (Nr1Risks:223) → `formatNumber(value, decimals)`; `Meta: {prefix}{target}{unit}` → `Meta: {prefix}{formatNumber(target)}{unit}`; totais de usuários, quests e kudos em BIDashboard:195, 204 e 205 e ExecutiveDashboard:111, 112 e 114 → `formatNumber(…)`.
* Arquivos: src/pages/BIDashboard.tsx, src/pages/ExecutiveDashboard.tsx, src/pages/ClimateDiagnostics.tsx, src/pages/Nr1Risks.tsx, src/components/executive/ExecutiveMetricCard.tsx, src/components/engagement/diagnostics/{PillarHeatmap,ScoreBadge,BenchmarkComparison}.tsx, src/components/engagement/nr1/Nr1RiskMatrix.tsx, src/components/climate/ClimateSurveyResults.tsx
* Aceite: `rg -n 'toFixed\((1|decimals)\)|Meta: \{prefix\}\{target\}|value=\{metrics\?\.(totalUsers|totalQuestsCompleted|totalKudos) \|\| 0\}|peopleMetrics\.(totalUsers|activeUsersToday|totalKudos)\}<' src/pages/BIDashboard.tsx src/pages/ExecutiveDashboard.tsx src/pages/ClimateDiagnostics.tsx src/pages/Nr1Risks.tsx src/components/executive src/components/engagement/diagnostics src/components/engagement/nr1 src/components/climate/ClimateSurveyResults.tsx | wc -l` retorna 0; em /bi aparece “1.240”, em /executivo “Meta: R$ 50.000” e em /engajamento/diagnostico “72,0”.
* Impacto: A · Esforço: M · Risco: B
* Depende de: —
* Status: [x]

### E146 — Acentuar avisos, página não encontrada e rodapé

* Onda: 9 Responsivo, textos e formatos
* Tipo: Correção
* Problema: Mensagens vistas por todos estão sem acento em 26 linhas: "Pagina nao encontrada", "Horario de silencio", "Voce ja tem um power-up ativo", "Voce tem alteracoes nao salvas".
* Usuário percebe: Avisos e erros ficam claros e bem escritos justamente quando algo dá errado.
* Evidência: `src/pages/NotFound.tsx:71`, `src/components/NotificationQuietHoursCard.tsx:165`, `src/components/PushNotificationGlobalToggle.tsx:101`, `src/services/powerUpService.ts:48`, `src/pages/QuestBuilder.tsx:612`, `src/components/dashboard/DashboardFooter.tsx:44` (26 linhas em 7 arquivos) · **NÃO VERIFICADO VISUALMENTE** (achado pelo código)
* Mudança: "Pagina nao encontrada" → "Página não encontrada"; "Horario de silencio" → "Horário de silêncio"; "Voce" → "Você"; "Nao foi possivel" → "Não foi possível"; "Sem conexao/Versao" → "Sem conexão/Versão"; "Operacao cancelada pelo usuario" → "Operação cancelada". Em powerUpService as chaves à esquerda (texto vindo do banco) não mudam.
* Arquivos: src/pages/NotFound.tsx, src/components/NotificationQuietHoursCard.tsx, src/components/PushNotificationGlobalToggle.tsx, src/services/powerUpService.ts, src/pages/QuestBuilder.tsx, src/components/dashboard/DashboardFooter.tsx, src/lib/campaignImport.ts
* Aceite: `rg -n 'Pagina nao|Horario de silencio|horario de Brasilia|Nao foi possivel|nao ha janela|Voce |voce preencheu|nao esta mais|Sem conexao|Versao \{|neste usuario|Operacao cancelada|Valor (invalido|nao)|nao possui abas' src/pages/NotFound.tsx src/components/NotificationQuietHoursCard.tsx src/components/PushNotificationGlobalToggle.tsx src/services/powerUpService.ts src/pages/QuestBuilder.tsx src/components/dashboard/DashboardFooter.tsx src/lib/campaignImport.ts` deve sair vazio (hoje devolve 26 linhas)
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [x]

## Onda 10 — Blindagem

### E147 — Barrar cor crua e tamanho fora da escala no lint

* Onda: 10 Blindagem
* Tipo: Padronização
* Problema: Nada impede um agente de voltar a usar `blue-500`, `#hex`, `text-5xl` ou `font-black`: hoje são 553 cores cruas, 285 `#hex` e 331 `font-black`.
* Usuário percebe: O padrão visual não se perde com as próximas mudanças.
* Evidência: `eslint.config.js:44`, `eslint.config.js:86` · não se aplica conferência na tela
* Mudança: acrescentar `no-restricted-syntax` (literal e template) para paleta crua, `#hex`, `text-(3|4|5|6|7|8)xl`, `text-\[`, `font-black`, `rounded-\[`, `shadow-\[`, `z-\[`, com o passivo em `eslint-suppressions.json`, como as demais regras
* Arquivos: eslint.config.js, eslint-suppressions.json
* Aceite: um arquivo de teste com `bg-blue-500` faz `bunx eslint` falhar; `bun run lint` passa no restante
* Impacto: A · Esforço: M · Risco: B
* Depende de: E063, E074, E075, E076
* Status: [x]

### E148 — Testar contraste de todos os pares de cor

* Onda: 10 Blindagem
* Tipo: Padronização
* Problema: O teste de contraste existente cobre só o modo alto contraste; os 2 temas usados no dia a dia não têm verificação.
* Usuário percebe: Uma troca de cor que atrapalhe a leitura é barrada antes de publicar.
* Evidência: `src/test/altoContrastePorTokens.test.ts:1` · não se aplica conferência na tela
* Mudança: novo teste que lê `src/index.css`, calcula a razão WCAG de cada token de texto sobre `background`, `card`, `popover` e `muted` nos 2 temas e exige 4,5
* Arquivos: src/test/contrasteDosTokens.test.ts
* Aceite: `bunx vitest run src/test/contrasteDosTokens.test.ts` verde; alterar `--primary-text` para 34% no escuro faz o teste falhar
* Impacto: M · Esforço: P · Risco: B
* Depende de: E065
* Status: [x]

### E149 — Testar que nenhuma tela estoura em 3 larguras

* Onda: 10 Blindagem
* Tipo: Padronização
* Problema: Não há teste que perceba corte lateral: 41 das 92 telas cortam conteúdo em 375 px e nenhuma verificação acusou.
* Usuário percebe: Tela cortada no celular passa a ser descoberta antes do usuário.
* Evidência: `tests/e2e/autenticado.spec.ts:1` (41 telas com corte em 375 px) · não se aplica conferência na tela
* Mudança: novo `tests/e2e/larguras.spec.ts` com sessão simulada de `tests/e2e/_apoio`, percorrendo as rotas do manifesto em 375, 1366 e 1920 px e exigindo que nenhum elemento com texto passe da largura da janela
* Arquivos: tests/e2e/larguras.spec.ts
* Aceite: `bun playwright test tests/e2e/larguras.spec.ts --trace off` verde
* Impacto: M · Esforço: M · Risco: B
* Depende de: E016
* Status: [x]

### E150 — Atualizar o catálogo visual com o padrão novo

* Onda: 10 Blindagem
* Tipo: Padronização
* Problema: O Storybook tem duas páginas de cor e duas de tipografia, ainda com título de 36 px e escala antiga.
* Usuário percebe: Quem mexer no sistema vê num lugar só o que pode usar.
* Evidência: `src/stories/foundations/Typography.stories.tsx:27`, `src/stories/design-system/Typography.stories.tsx:1`, `src/stories/design-system/Colors.stories.tsx:1` (4 páginas de fundamento para 2 assuntos) · não se aplica conferência na tela
* Mudança: manter `src/stories/foundations` com os 8 papéis, cores, espaço, raio, sombra, camadas e alturas; apagar `src/stories/design-system`
* Arquivos: src/stories/foundations/*, src/stories/design-system/*
* Aceite: `test ! -d src/stories/design-system` e `bun run build-storybook` passa
* Impacto: M · Esforço: M · Risco: B
* Depende de: E063
* Status: [x]

## Backlog além das 150

115 achados com evidência que ficaram fora por menor impacto ou por serem telas menos usadas. Só títulos, com o primeiro ponto do código para quem for retomar.

**Quebras de design**

* Fazer palavras longas quebrarem linha em baralhos, desafios, placar e chefão — `src/pages/MemoryGamePage.tsx:259`
* Padronizar o seletor de rodada em tabuleiro, guerra e chefão — `src/pages/BoardTrailPage.tsx:114`
* Separar "Ler todas" do botão de fechar no sino do celular — `src/components/NotificationCenter.tsx:432`
* Mostrar o nome inteiro da casa e encurtar o editor do tabuleiro no celular — `src/components/board/BoardTileRow.tsx:59`
* Mostrar todos os filtros de estado das previsões no celular — `src/pages/PredictionAdminPage.tsx:117`
* Refazer as cores e o tamanho das células do mapa de calor de alertas — `src/components/security/AlertHeatmap.tsx:50`
* Conter os cartões semanais dos resumos de segurança em 375 px — `src/pages/SecurityDigests.tsx:167`
* Reorganizar o item da lista de disparos da taxa de consumo no celular — `src/pages/BurnRate.tsx:149`
* Fazer os indicadores do relatório executivo caberem em 375 px — `src/pages/ExecutiveMonthlyReport.tsx:337`
* Impedir que a barra Cancelar/Criar cubra os campos da nova assinatura — `src/pages/WebhookSubscriptionNew.tsx:290`
* Limitar a lista de nomes dentro dos avisos vermelhos do topo — `src/pages/ApiKeysAdmin.tsx:101`
* Tornar visível a nota escolhida na pergunta de 0 a 10 — `src/components/PulseSurveyWidget.tsx:113`
* Dar leitura aos números do pódio e à linha "Você" nas campanhas — `src/pages/CampaignTeamsDashboard.tsx:40`
* Mostrar inteiros os selos da equipe e o cabeçalho da campanha no celular — `src/components/campaigns/CampaignTeamsPanel.tsx:300`
* Fazer as abas de permissões caberem no celular — `src/pages/PermissionsAdmin.tsx:145`
* Parar o corte dos nomes de departamento no gráfico do BI — `src/components/bi/BIOverviewTab.tsx:107`
* Impedir que o plano de ação com texto longo estoure a tela — `src/pages/ActionPlans.tsx:138`
* Corrigir abas sobrepostas e barras invisíveis em Conquistas — `src/components/BehavioralBadgesWidget.tsx:143`

**Fundação**

* Remover brilhos escritos com variável inválida — `src/components/LeagueCard.tsx:161`
* Trocar cantos arbitrários por medida da escala — `src/pages/Leagues.tsx:171`
* Remover brilhos (glow) de telas de trabalho — `src/components/navigation/PageShell.tsx:170`
* Unificar duração e curva das animações — `tailwind.config.ts:264`
* Apagar classes visuais que ninguém usa — `src/index.css:11`

**Fontes e proporções globais**

* Tirar o itálico da interface — `src/components/DepartmentMissions.tsx:68`

**Componentes base**

* Suavizar peso e sombra do botão base — `src/components/ui/button.tsx:12`
* Ajustar o respiro interno dos cards no celular — `src/components/ui/card.tsx:72`
* Parar de fazer card "pular" ao passar o mouse — `src/components/ui/card.tsx:20`
* Corrigir a caixa de busca geral (Ctrl+K) — `src/components/ui/command.tsx:29`
* Remover as alturas sem efeito dos botões e usar size="sm" — `src/components/search/SearchFilters.tsx:88`
* Padronizar ícone de botão: 16px e 8px até o texto — `src/pages/BIDashboard.tsx:181`

**Telas das tarefas frequentes**

* Equilibrar roda e histórico na tela da roleta — `src/pages/LuckyWheelPage.tsx:37`
* Fazer do horário e da batida o destaque da tela de ponto — `src/pages/Attendance.tsx:90`
* Compactar o card de trilha e deixar a bloqueada legível — `src/components/trails/TrailCard.tsx:37`
* Organizar a barra e os cards de Check-ins 1:1 — `src/pages/Checkins.tsx:227`
* Igualar e reduzir os cartões de Acesso rápido do Painel administrativo — `src/pages/AdminPanel.tsx:109`
* Reordenar o peso dos textos nos cartões de Relatórios de engajamento — `src/components/engagement/EngagementCharts.tsx:26`
* Alinhar os cartões de meta do dashboard executivo — `src/components/executive/ExecutiveMetricCard.tsx:46`
* Padronizar o cartão de atividade do feed — `src/pages/SocialFeed.tsx:198`
* Colocar o alerta pendente em primeiro e tirar o vazio da Central de segurança — `src/components/security/SecurityOverviewTab.tsx:38`
* Corrigir a hierarquia e compactar os cartões de risco da NR-1 — `src/components/engagement/nr1/Nr1RiskMatrix.tsx:45`
* Trazer os botões de 48, 56 e 64px das telas de trabalho para a altura padrão — `src/pages/Shop.tsx:332`
* Compactar o bloco de avatar no perfil — `src/components/ProfileAvatarSection.tsx:97`
* Compactar certificações e conquistas do perfil — `src/components/CertificationsPanel.tsx:26`

**Demais telas**

* Chamar "quest" de missão no painel do gestor — `src/components/manager/QuestsList.tsx:99`
* Organizar a lista de leilões: botões em uma linha, estados distintos e sem coluna vazia — `src/pages/AuctionsAdmin.tsx:75`
* Enxugar a tela de calibração da roleta e formatar os números em português — `src/pages/LuckyWheelAdmin.tsx:191`
* Alinhar ao topo os cartões de sequência, memória e tabuleiro e acalmar os selos "Ativo" — `src/pages/SequenceProcedureAdminPage.tsx:192`
* Dar aos filtros técnicos largura para o texto e a mesma altura dos botões — `src/pages/IncidentMetrics.tsx:175`
* Compactar os filtros da lista de postmortems para o primeiro incidente subir — `src/pages/Postmortems.tsx:461`
* Pintar "sucesso" de verde, e não com o laranja da marca, nas telas de integração — `src/pages/WebhookSubscriptionDetail.tsx:451`
* Equilibrar as colunas de memória e sequência — `src/pages/MemoryGamePage.tsx:179`
* Aproximar nome e pontuação no ranking de previsões — `src/pages/PredictionMarketsPage.tsx:113`
* Ajustar largura e histórico do verdadeiro ou falso — `src/pages/LightningQuizPage.tsx:210`
* Alinhar os cards e o chaveamento dos torneios — `src/pages/TournamentsPage.tsx:117`
* Alinhar o botão "Novo duelo" e igualar os cards de duelo — `src/pages/Duels.tsx:90`
* Reduzir emojis e números do evento e orientar quando ele não existe — `src/pages/SeasonalEventDetail.tsx:96`
* Usar selo neutro para estados sem ação e corrigir o rótulo do leilão — `src/components/auction/AuctionCard.tsx:36`
* Alinhar o botão e traduzir as situações em Feedback 360° — `src/pages/Feedback.tsx:82`
* Encurtar a pesquisa de clima já respondida — `src/pages/ClimateSurveys.tsx:55`
* Simplificar abas e títulos da Mentoria — `src/pages/Mentoria.tsx:406`
* Enxugar os topos e a lista de importações das telas de campanha — `src/pages/SalesCampaigns.tsx:39`
* Acentuar os textos e alinhar a tela de Competências — `src/pages/CompetenciasAdmin.tsx:142`
* Trocar as 6 tabelas escritas à mão pelo componente Table — `src/components/admin/telemetry/TelemetryTable.tsx:30`
* Usar o componente Progress nas barras desenhadas à mão — `src/components/goals/GoalCard.tsx:142`
* Trocar filtros liga/desliga escritos à mão por Toggle — `src/pages/Postmortems.tsx:511`
* Criar um item de lista selecionável único — `src/pages/SequenceProcedureAdminPage.tsx:222`
* Trocar os campos de texto escritos à mão por Input — `src/components/ProfileKudosSection.tsx:170`
* Organizar cabeçalho, cores e textos de Estatísticas — `src/pages/PersonalStats.tsx:163`
* Separar o login por senha do login por passkey — `src/components/auth/PasskeyLogin.tsx:64`
* Alinhar o bloco "Esta tela ajudou?" ao conteúdo — `src/components/navigation/ScreenFeedback.tsx:79`
* Separar as linhas do gráfico e equilibrar os indicadores das métricas de incidentes — `src/pages/IncidentMetrics.tsx:201`
* Alinhar a consulta e o resultado do certificado — `src/pages/CertificateVerify.tsx:74`

**Estados e retorno**

* Só mostrar erro de preenchimento depois que a pessoa começar a preencher — `src/components/auction/AuctionAdminForm.tsx:232`
* Dar orientação e próximo passo aos vazios das telas técnicas — `src/pages/Runbook.tsx:195`
* Pedir confirmação antes de apagar a telemetria antiga — `src/pages/AdminTelemetria.tsx:171`
* Orientar o próximo passo quando álbum, leilão, previsões, bingo e tabuleiro estão vazios — `src/pages/CardAlbumPage.tsx:140`
* Diferenciar “sem perguntas” de “ciclo concluído” na pesquisa contínua — `src/components/engagement/ContinuousSurveyWidget.tsx:27`
* Mostrar erro com "Tentar novamente" nos cadastros de jogos e campanhas — `src/pages/LuckyWheelAdmin.tsx:76`
* Mostrar erro com "Tentar novamente" nas telas técnicas — `src/pages/IncidentMetrics.tsx:90`
* Trocar mensagem de erro sem saída pelo ErrorState com botão — `src/pages/Leagues.tsx:60`
* Oferecer o próximo passo quando não há jogo aberto — `src/pages/AuctionsPage.tsx:52`
* Guardar o anúncio digitado se a publicação falhar e confirmar atribuição de missão — `src/components/AnnouncementsBoard.tsx:43`
* Usar a prop loading do Button no lugar de giro e texto trocados à mão — `src/components/admin/MensagensColaboradores.tsx:301`
* Parar as animações contínuas dos cartões da Home e do avatar — `src/components/effects/AnimatedFireIndicator.tsx:64`
* Trocar frases soltas de lista vazia pelo EmptyState compacto — `src/components/MyDevelopmentPlanWidget.tsx:187`
* Trocar "Carregando..." solto por esqueleto e padronizar o tamanho do giro — `src/components/shop-admin/RewardsManager.tsx:100`

**Navegação e acessibilidade**

* Compactar o bloco do usuário no menu lateral — `src/components/sidebar/SidebarUserStats.tsx:86`
* Alinhar largura e abertura do menu lateral — `src/components/AppSidebar.tsx:33`
* Tirar o botão de ajuda de cima do conteúdo — `src/components/onboarding/TourLauncher.tsx:70`
* Usar o mesmo nome no menu e no título em 14 telas — `src/pages/ManagerDashboard.tsx:197`
* Guardar a aba escolhida no endereço nas telas do colaborador — `src/pages/Goals.tsx:183`
* Guardar aba e filtro no endereço nas telas de gestão — `src/pages/ManagerDashboard.tsx:223`
* Mostrar a trilha de navegação nas 18 telas internas que não têm — `src/pages/CampaignTeamsDashboard.tsx:108`
* Ligar cada rótulo ao seu campo nos formulários técnicos — `src/pages/Postmortems.tsx:1067`
* Tirar a transparência dos textos do diagnóstico de clima — `src/components/engagement/diagnostics/PillarHeatmap.tsx:37`
* Fazer "Ir para conteúdo principal" funcionar nas telas sem casca — `src/App.tsx:180`
* Dar nome às buscas e aos filtros que só têm texto de exemplo — `src/components/audit/AuditFilters.tsx:62`
* Trocar cartão clicável por botão nas telas de administração — `src/pages/AdminPanel.tsx:109`
* Fazer as janelas de comemoração fecharem com Esc e prenderem o foco — `src/components/AchievementSystem.tsx:234`
* Parar o brilho infinito quando a pessoa pede menos movimento — `src/components/accessibility/MotionProvider.tsx:16`
* Dizer qual opção está escolhida nas notas e nas abas de entrada — `src/components/PulseSurveyWidget.tsx:106`
* Adotar IconButton nos botões só de ícone e nos "x" de remover — `src/components/ui/icon-button.tsx:12`

**Responsivo, textos e formatos**

* Aplicar o vocabulário oficial em tour, feed, ajuda, auditoria e menu do celular — `src/components/onboarding/tours/dashboardTour.ts:35`
* Consertar maiúsculas e minúsculas trocadas nos textos — `src/pages/TournamentsPage.tsx:117`
* Mostrar decimais com vírgula em campanhas, roleta e previsões — `src/pages/CampaignTeamsDashboard.tsx:169`
* Escrever títulos e botões de formulário só com a primeira letra maiúscula — `src/components/admin/PenaltyRulesManager.tsx:145`
* Escrever "1 dia" no singular nos contadores — `src/components/StatsGrid.tsx:309`
* Traduzir títulos e rótulos em inglês das telas de confiabilidade — `src/pages/IncidentMetrics.tsx:169`
* Mostrar números e datas no formato brasileiro nas telas técnicas — `src/pages/WebhooksAdmin.tsx:144`
* Escrever plurais, porcentagens e verbos em português nas campanhas — `src/pages/CampaignTeamsDashboard.tsx:169`
* Traduzir os nomes dos pilares nos insights automáticos — `src/lib/engagementInsights.ts:163`
* Trocar os rótulos em inglês das abas do Painel administrativo e do gestor — `src/components/admin/AdminTabsList.tsx:20`

**Blindagem**

* [FEITO #1157] Componentes de `ui/` sem importador, medido em 26/12/2026: eram **6**, e a contagem pura de imports se engana. `toggle.tsx` é usado por `toggle-group.tsx` (não era órfão). `weekly-goals-tracker.tsx` era trabalho parado e foi **implementado de ponta a ponta** — RPC `get_weekly_goals()` com progresso derivado de `economy_grants` e `profiles.streak`, hook `useWeeklyGoals`, montado na Home, com estado de carregando e de erro. Os três que sobraram não têm como virar funcionalidade e foram arquivados na tag `arquivo/2026-12-26/widgets-orfaos`: `daily-challenges` (zero consulta ao servidor; o `AutoChallengesWidget` já ocupa o lugar), `micro-quest-card` (avançava com `setInterval` "Accelerated for demo" e disparava confetti sem gravar nada) e `toast` (nenhum importador; o `sonner` é o aviso em uso, em 29 arquivos). Guardas: `metasDaSemana.test.ts` e `componentesArquivados.test.ts`.
* Atualizar o documento da escala de texto — `docs/ux/escala-tipografica.md:11`
* Unificar as famílias de esqueleto de carregamento — `src/components/ui/loading-state.tsx:102`

## Propostas além do refinamento

Mudam estrutura, fluxo ou identidade. Não entram nas 150 e só andam com decisão do dono.

* Menu lateral fixo em todas as telas no computador (hoje só existe na home)
* Reequilibrar as duas colunas da home, movendo blocos de uma para a outra
* Agrupar as 26 abas do painel administrativo em 5 ou 6 seções
* Abrir os 4 cartões de número da home na tela correspondente
* Em Planos de ação no celular, mostrar o detalhe em tela própria em vez de abaixo da lista
* Barra de salvar fixa na calibração da roleta
* Juntar os jogos em uma página única de entrada, com o que está aberto hoje primeiro
* Visão de "o que falta fazer hoje" como primeiro bloco da home
