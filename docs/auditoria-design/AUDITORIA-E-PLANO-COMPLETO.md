# AUDITORIA E PLANO COMPLETO — design do Task Gifts

> Cópia única para leitura, gerada em 23/12/2026 a partir de `AUDITORIA.md`, `PADRAO-ALVO.md` e `PLANO-150.md`. O andamento de cada etapa (linha Status) é marcado só no `PLANO-150.md`; em caso de diferença, valem os arquivos separados.

* Parte 1: Auditoria
* Parte 2: Padrão-alvo
* Parte 3: Plano de 150 etapas

---

## AUDITORIA DE DESIGN — Task Gifts

> 23/12/2026 · telas vistas na versão `b0c7532`, publicada em https://task-gifts-v2.vercel.app. As linhas de código citadas foram conferidas de novo na `main` `08dea1f`, que só mudou tipos em 2 arquivos. Nenhuma linha do sistema foi alterada. Plano de correção: `PLANO-150.md`. Padrão decidido: `PADRAO-ALVO.md`.

### Índice

1. Resumo para o dono
2. O que importa neste sistema
3. Inventário em números e linha de base
4. Tamanho e proporção
5. Espaços vazios e quebras, tela por tela
6. Percurso das tarefas
7. As 10 heurísticas de Nielsen
8. Estados de cada tela
9. Cobertura
10. Fora de escopo
11. Não verificado
12. Método e referências

### 1. Resumo para o dono

O sistema é completo e tem uma base boa: uma biblioteca de componentes só, uma família de ícones só, cores com nome. O que derruba a experiência são três coisas: **a tela inicial abre vazia no computador, há texto que não dá para ler (nos dois temas) e, no celular, 41 das 92 telas cortam conteúdo.** São defeitos de acabamento, e não de projeto: a maioria se resolve com mudanças pequenas.

#### Nota por dimensão

| Dimensão | Nota | O número que sustenta |
| --- | --- | --- |
| Quebras de design | 3 | 41 de 92 telas cortam conteúdo em 375 px; com texto longo, 6 telas ganham rolagem lateral no computador |
| Espaços vazios | 4 | a home abre com a primeira tela em branco; /surveys abre 100% em branco; 16 telas encostam nas duas bordas em 1920 px |
| Tamanho e proporção | 4 | 60 de 92 títulos com 30 px (o alvo é 24); 46 telas gastam 174 px ou mais só de cabeçalho; 41 usos de texto com 36 px ou mais |
| Cor e contraste | 4 | no tema escuro, que é o padrão, só 9 de 92 telas não têm texto abaixo do contraste mínimo; no claro, 49 de 92 |
| Estados (carregando, vazio, erro) | 4 | 62 de 94 rotas não avisam quando a busca falha: mostram zero, vazio ou carregamento sem fim |
| Textos | 4 | menu, títulos e avisos sem acento em cerca de 226 linhas; Metas, Ligas, Conquistas e home em inglês ou jargão militar |
| Componentes | 5 | 70 de 99 janelas com largura própria; 16 cópias do cartão de número; mais de 22 alturas de botão medidas |
| Forma (cantos, sombras) | 5 | 25 raios (62% no padrão) e 71 sombras (44% no padrão) |
| Movimento | 5 | 141 animações sem fim em 47 arquivos; 25% das durações no padrão |
| Acessibilidade | 5 | cerca de 157 campos sem rótulo e 135 alvos menores que 24 px; em compensação, nenhuma imagem sem descrição e foco visível |
| Navegação | 6 | 17 telas sem título único no topo e 18 sem trilha; todas as rotas têm nome e nenhum link fixo leva a lugar inexistente |
| Tipografia (escala) | 7 | 94% dos tamanhos dentro da escala, mas 331 textos em peso ultra-negrito e 22% do espaçamento entre letras no padrão |
| Espaçamento | 8 | 94% na grade de 4 px e 92% na escala curta |
| Ícones | 8 | uma biblioteca só (lucide-react, 482 importações); 83% dos ícones medidos com 12, 14 ou 16 px |
| **Média** | **5,1** | |

#### Os 10 piores problemas

1. **A home abre vazia no computador.** O menu ocupa a primeira tela sozinho e o conteúdo só começa 768 px abaixo. Quem entra acha que o sistema não carregou. → E001
2. **Texto branco sobre branco no tema claro.** Em Metas somem nome, andamento e prêmio; em Conquistas, nomes e contagens; na Loja, o saldo de moedas. → E003, E004, E005
3. **Selos de situação ilegíveis no tema escuro.** "Concluída", "Pendente" e "Ativa" medem de 1,15 a 1,43 de contraste, quando o mínimo é 4,5. É o tema padrão. → E002, E086
4. **Laranja e vermelho não se leem como texto no escuro.** São 595 e 463 usos, com 3,09 e 2,81 de contraste. → E065, E066
5. **No celular, conteúdo cortado em 41 telas.** Saem da tela o avatar e o sino da home, os pontos dos colegas em Ligas, os botões de editar e excluir do admin. → E016, E018, E039, E056, E058
6. **Apagar sem confirmar.** O anúncio some no mesmo clique que abre a pergunta, e outras 8 telas apagam direto. → E117, E118
7. **Falha de internet parece falta de dado.** A roleta diz "giro já utilizado", o painel mostra zero, o clima diz "protegido por anonimato". → E119, E121, E124
8. **Chaves e caixas de seleção deformadas no celular.** Viram blocos de 44 × 44 px e não dá para saber se estão ligadas. → E009
9. **O painel administrativo esconde 6 abas.** Em 1366 e 1920 px a barra abre cortada, inclusive a aba em que a pessoa está. → E008
10. **Linguagem que o colaborador não usa.** "Terminal de diretrizes", "Combat rank", "OPERATIVE_ID", "Módulos indisponíveis". → E135, E136, E137, E140

#### O que as pessoas vão perceber depois

* **Colaborador:** entra e já vê o que fazer hoje; lê saldo, prêmio e situação sem apertar os olhos; no celular, o que hoje sai da tela volta; os nomes são os do dia a dia.
* **Gestor:** os números importantes aparecem na primeira tela, e zero passa a significar zero, e não falha.
* **Administrador:** mais linhas por tela, todas as abas à vista e nada é apagado por engano.
* **Todos:** nenhum caminho muda. Menu, telas e fluxos continuam os mesmos.

### 2. O que importa neste sistema (Fase 0)

**Para que serve:** plataforma de gamificação e engajamento da Promo Brindes. O colaborador bate ponto, cumpre missões e trilhas, ganha XP e moedas e troca por prêmios; o gestor acompanha e reconhece; o admin configura.

**Perfis** (de `src/App.tsx` e `docs/ux/roteiro-usabilidade.md`):

| Perfil | Onde usa | Uso |
| --- | --- | --- |
| Colaborador | celular, cerca de 360 a 375 px de largura | várias vezes ao dia, sessões curtas |
| Gestor | notebook, 1366×768 | diário, consulta e aprovação |
| Admin | monitor grande, 1920×1080 | frequente, telas densas |
| Visitante | qualquer um | eventual, só para verificar certificado |

A frequência foi deduzida do menu, da barra do celular e do código: `docs/ux/kpis-navegacao.md` registra 8 perfis e 1 compra em 06/12/2026, então ainda não há uso real para medir.

#### Tarefas frequentes, passo a passo

| Perfil | Tarefa | Caminho | O que a pessoa procura primeiro | Ação principal |
| --- | --- | --- | --- | --- |
| Colaborador | A1. Ver o que fazer hoje | /auth → / | missões e bônus do dia | abrir a missão |
| Colaborador | A2. Trocar moedas por prêmio | /loja → card → confirmação → Histórico | o próprio saldo | Resgatar |
| Colaborador | A3. Bater o ponto | /ponto → Entrada ou Saída | horário e situação de hoje | Registrar |
| Colaborador | A4. Reconhecer um colega | / → kudos → escolher colega → enviar | a lista de colegas | Enviar kudos |
| Colaborador | A5. Concluir um módulo | /trails → /trails/:id → módulo → quiz → voltar | o próximo módulo | Continuar |
| Colaborador | A6. Ver a posição na liga | /leagues | a própria posição | ver o placar |
| Colaborador | A7. Concluir tarefa ou missão | /minhas-tarefas, /minhas-missoes | o que vence primeiro | concluir a etapa |
| Colaborador | A8. Jogar o jogo do dia | /quiz, /pergunta-do-dia, /roleta | a pergunta ou o jogo | Responder ou girar |
| Gestor | B1. Criar missão e atribuir | /manager → /quest-builder → atribuir | título e prazo | Publicar missão |
| Gestor | B2. Aprovar resgate | /loja/admin → Pedidos | pedidos pendentes | Aprovar |
| Gestor | B3. Ver o relatório da equipe | /manager → /reports | quem precisa de atenção | abrir a pessoa |
| Gestor | B4. Acompanhar clima e planos | /engajamento/diagnostico → /planos-acao | o índice e o que está atrasado | criar plano |
| Gestor | B5. Fazer check-in 1:1 | /checkins → agendar → registrar | o próximo encontro | Agendar |
| Admin | C1. Criar campanha | /campanhas → nova | campanhas ativas | Criar campanha |
| Admin | C2. Descobrir quem mudou algo | /audit → filtro | a linha da alteração | filtrar |
| Admin | C3. Cadastrar prêmio | /loja/admin → Recompensas → nova | nome, preço e estoque | Salvar |
| Admin | C4. Mudar permissão | /admin/permissions | a pessoa | Salvar |
| Admin | C5. Publicar comunicado | /admin → Anúncios | os comunicados ativos | Publicar |

#### Tipo de cada grupo de telas

O tipo de cada rota está na coluna "Tipo" da seção 5. **Vitrine:** `/auth`, `/forgot-password`, `/reset-password`, `/verificar`, `/verificar/:code`, página 404 e celebrações. **Todas as outras são tela de trabalho**, inclusive loja, ligas e jogos, porque são usadas todo dia.

#### Referência de proporção (não de cópia)

Informação tirada dos resultados de busca, sem leitura completa de cada página.

* **Shopify Polaris** (administração de loja): títulos de 14, 20 e 24 px e grade de 4 px. https://polaris-react.shopify.com/tokens/text
* **Atlassian** (trabalho em equipe): mínimo de 12 px, estilo próprio para métrica. https://atlassian.design/foundations/typography/applying-typography
* **Carbon, da IBM** (tabelas): linhas de 24, 32, 40 ou 48 px com texto de 14 px. https://carbondesignsystem.com/components/data-table/style
* **BambooHR e Workhuman** (reconhecimento e prêmios): mural, saldo sempre visível ao lado do catálogo e histórico. https://www.bamboohr.com/platform/recognition-and-rewards/ · https://www.workhuman.com/blog/employee-points-reward-system/

### 3. Inventário em números e linha de base

Código: 1.044 arquivos de `src/`, sem testes, histórias do catálogo e tipos gerados. Tela: 92 rotas em 1366×768, salvo indicação.

#### Linha de base: quanto já está no padrão

É o número que mede o progresso. Refaça a conta ao fim de cada onda.

| Dimensão | Dentro do padrão | Valores distintos | O que mais foge |
| --- | --- | --- | --- |
| Tamanho de texto | 94% (3.623 de 3.843) | 14 | `text-3xl` 93, `text-xl` 85, `text-4xl` ou maior 42 |
| Peso | 82% (1.554 de 1.885) | 5 | `font-black` 331 |
| Espaço entre letras | 22% (79 de 359) | 11 | `tracking-widest` 127, `tracking-tighter` 56 |
| Espaçamento na escala | 92% (8.369 de 9.054) | 166 | `gap-1.5` 111, `mt-0.5` 79 |
| Espaçamento na grade de 4 px | 94% (8.536 de 9.054) | 166 | `gap-1.5` 111 |
| Cantos | 62% (1.072 de 1.721) | 25 | `rounded-xl` 325, `rounded-2xl` 170 |
| Sombras | 44% (165 de 374) | 71 | `shadow-2xl` 49, `shadow-xl` 25 |
| Camadas (z-index) | 88% (154 de 176) | 13 | `z-[100]` 8, `z-[9999]` 3 |
| Duração de animação | 25% (27 de 106) | 5 | `duration-300` 36, `duration-500` 36 |
| Espessura de borda, quando declarada | 12% (17 de 139) | 15 | `border-2` 79 |
| Cor por token | 87% (9.209 de 10.576) | 412 | paleta crua 553, branco e preto fixos 397, `#hex` 285, `rgb/hsl` 132 |
| Páginas com `PageContainer` | 11% (10 de 92) | | 82 páginas escrevem a própria largura |
| Altura de campo de 40 px | 59% (205 de 345) | 12 ou mais | 32, 36 e 56 px |
| Título de página de 24 px | 15% (14 de 92) | 7 | 30 px em 60 rotas |
| Telas sem texto de contraste baixo, 1366 escuro | 10% (9 de 92) | | laranja e vermelho como texto |
| Telas sem texto de contraste baixo, 1366 claro | 53% (49 de 92) | | selos a 10% e branco fixo |
| Telas sem texto de contraste baixo, 375 claro | 3% (3 de 92) | | nomes da barra inferior, 3,68:1 |
| Telas sem conteúdo cortado, 375 | 55% (51 de 92) | | cabeçalho em 31 telas |

#### Os 14 temas

* **1. Escala e proporção:** ver a seção 4: 30 maiores textos, título por rota, cabeçalho e linhas na dobra.
* **2. Espaços vazios:** ver a seção 5, colunas 1366 e 1920.
* **3. Quebras:** ver a seção 5, colunas 375 e extremo.
* **4. Fontes:** 2 famílias (Plus Jakarta Sans na interface, Outfit nos títulos) e `font-mono` em 93 pontos. São pedidas 13 variações em `index.html:48` e usados 4 pesos; `font-extrabold` tem 0 usos. → E079, E081
* **5. Texto:** 3.843 usos de tamanho em 494 arquivos; 15 crescem com a tela (`md:text-4xl`); 102 `fontSize` escritos direto, quase todos em gráfico; `uppercase` em 308 pontos e `italic` em 83. Mais concentrado em `src/pages/Postmortems.tsx` (48), `src/pages/Shop.tsx` (39) e `src/pages/Mentoria.tsx` (37). → E063, E064, E080
* **6. Cor:** 9.209 usos de token contra 553 de paleta crua (109 arquivos), 397 de branco ou preto fixos (77), 285 `#hex` (45) e 132 `rgb/hsl` (37). Mais concentrado em `src/components/RankingBadge.tsx` (29) e `src/components/BehavioralBadgesWidget.tsx` (27). **Cores usadas que não existem:** `--xp` (14 usos), `--streak` (11), `--coins` (9), `--silver` (8), `--bronze` (6), `--elevated` (1), `--primary-rgb` (10), menu lateral (20) e `info` (13). → E069, E070, E071, E072
* **7. Espaçamento:** `gap-2` 1.403, `gap-3` 616, `space-y-2` 469, `p-4` 412; 11 valores arbitrários, a maioria para a área segura do celular.
* **8. Forma e movimento:** 25 cantos, 71 sombras, 20 opacidades, 13 camadas (de 0 a 9999), 5 durações por classe e 34 por código, 221 desfoques. 100 das 129 classes próprias do CSS e 16 das 21 animações do Tailwind não têm uso. → E074, E075, E076
* **9. Layout:** pontos de quebra `md` 384, `sm` 316, `lg` 179, `xl` 5; 27 larguras máximas, `max-w-7xl` em 37 pontos. → E073, E078
* **10. Componentes:** 896 usos de `Button` e 44 `<button>` à mão em 35 arquivos; 6 tabelas, 35 barras de progresso, 48 listas vazias e 16 cartões de número à mão; 199 `style` direto em 83 arquivos; 2 `!important`. Detalhe na seção 9. → E090, E091, E092
* **11. Ícones:** uma biblioteca. Medidos em 1366 px: 16 px 1.732, 12 px 717, 14 px 683, 20 px 340, 24 px 161, 32 px 33.
* **12. Estados:** ver a seção 8. No código dos componentes base faltam: erro em `Input`, `Textarea` e `Select`; `focus-visible` em `Badge`, `Select`, `Calendar` e `DropdownMenu` (usam `focus`). `loading` do botão existe e só 4 botões usam. → E088
* **13. Acessibilidade:** 0 imagens sem descrição; 135 alvos menores que 24 px em 57 telas (66 são links da trilha); cerca de 157 campos sem rótulo (varredura automática); 22 cartões clicáveis sem teclado; 52 telas pulam nível de título; 17 sem exatamente um título principal; movimento reduzido respeitado, menos em 58 brilhos infinitos. → E129, E130, E131, E132, E133
* **14. Textos:** cerca de 226 linhas sem acento em 55 arquivos; cerca de 205 usos de quest, streak, coins e level em 87 arquivos; 259 plurais do tipo "(s)"; 41 mensagens de erro com texto técnico; datas e números sem pt-BR em `toLocale*`: 0. → E125, E134, E143, E144, E145, E146

### 4. Tamanho e proporção

#### Os 30 maiores textos do código

Teto do padrão: 28 px em texto e 32 px em número nas telas de trabalho. O código tem 41 linhas com 36 px ou mais; as 30 primeiras:

| # | Tamanho | Onde | Classe | O que é |
| --- | --- | --- | --- | --- |
| 1 | 96 px | `src/pages/TrailDetail.tsx:321` | `text-8xl` | emblema decorativo da trilha |
| 2 | 72 px | `src/components/onboarding/OnboardingModal.tsx:156` | `text-7xl` | emoji das boas-vindas |
| 3 | 72 px | `src/pages/Shop.tsx:313` | `md:text-7xl` | saldo de moedas |
| 4 | 60 px | `src/components/SeasonalEventBanner.tsx:74` | `text-6xl` | emoji do evento na home |
| 5 | 60 px | `src/components/trails/TrailCard.tsx:43` | `text-6xl` | emoji da trilha no catálogo |
| 6 | 60 px | `src/pages/SeasonalEventDetail.tsx:135` | `text-6xl` | emoji do evento |
| 7 | 48 px | `src/components/AchievementSystem.tsx:285` | `text-5xl` | nível na celebração |
| 8 | 48 px | `src/components/AttendanceModule.tsx:128` | `text-5xl` | relógio do ponto na home |
| 9 | 48 px | `src/pages/Achievements.tsx:121` | `text-5xl` | total de conquistas |
| 10 | 48 px | `src/pages/ExecutiveDashboard.tsx:137` | `text-5xl` | eNPS do painel executivo |
| 11 | 36 px | `src/components/AttendanceModule.tsx:261` | `text-4xl` | sequência de pontualidade |
| 12 | 36 px | `src/components/AvatarCustomizer.tsx:140` | `text-4xl` | letra do avatar |
| 13 | 36 px | `src/components/AvatarPreview.tsx:21` | `text-4xl` | letra do avatar |
| 14 | 36 px | `src/components/CertificationsPanel.tsx:95` | `text-4xl` | emoji da certificação |
| 15 | 36 px | `src/components/CertificationsPanel.tsx:172` | `text-4xl` | emoji da certificação |
| 16 | 36 px | `src/components/ComboIndicator.tsx:194` | `text-4xl` | multiplicador do combo |
| 17 | 36 px | `src/components/LeagueCard.tsx:178` | `text-4xl` | emoji da liga |
| 18 | 36 px | `src/components/StatsGrid.tsx:223` | `text-4xl` | número dos cards da home |
| 19 | 36 px | `src/components/achievements/AchievementGrid.tsx:162` | `text-4xl` | emoji da conquista |
| 20 | 36 px | `src/components/climate/ClimateSurveyResults.tsx:111` | `text-4xl` | eNPS do clima |
| 21 | 36 px | `src/components/dashboard/DashboardHeader.tsx:202` | `md:text-4xl` | nome da pessoa na home |
| 22 | 36 px | `src/components/effects/ComboExplosion.tsx:151` | `text-4xl` | celebração de combo |
| 23 | 36 px | `src/components/engagement/AnswerInput.tsx:58` | `text-4xl` | nota escolhida |
| 24 | 36 px | `src/components/engagement/diagnostics/NpsCards.tsx:37` | `text-4xl` | NPS do diagnóstico |
| 25 | 36 px | `src/components/engagement/diagnostics/NpsHistoryChart.tsx:112` | `text-4xl` | NPS do histórico |
| 26 | 36 px | `src/components/lms/ModuleViewer.tsx:299` | `text-4xl` | nota do quiz |
| 27 | 36 px | `src/components/quest-builder/QuestPreview.tsx:63` | `text-4xl` | emoji da prévia |
| 28 | 36 px | `src/components/quiz/MillionaireHelpers.tsx:149` | `text-4xl` | prêmio do quiz |
| 29 | 36 px | `src/components/shop/RewardCard.tsx:110` | `text-4xl` | emoji da recompensa |
| 30 | 36 px | `src/components/ui/level-up-celebration.tsx:202` | `text-4xl` | celebração de nível |

#### Título, cabeçalho e primeiro conteúdo por rota (1366×768)

"Conteúdo em" é a altura em que começa a área de conteúdo; o alvo é até 280 px para o primeiro dado. "Razão" é o título dividido pelo corpo de 14 px; o alvo é 1,7 (24 px). "Próprio" e "não medido" são telas que escondem ou não usam o cabeçalho comum (`PageShell`).

| Rota | Título | Razão | Cabeçalho | Conteúdo em | Linhas de tabela sem rolar |
| --- | --- | --- | --- | --- | --- |
| `/` | sem h1 | — | 226 px | não medido | — |
| `/admin` | 30 px | 2,1 | 186 px | 282 px | — |
| `/admin/api-keys` | 30 px | 2,1 | 186 px | 282 px | 3 de 12 |
| `/admin/atributos-demograficos` | 30 px | 2,1 | 186 px | 282 px | — |
| `/admin/burn-rate` | 30 px | 2,1 | próprio | não medido | — |
| `/admin/error-budget` | 30 px | 2,1 | próprio | não medido | — |
| `/admin/executive-report` | 30 px | 2,1 | próprio | não medido | — |
| `/admin/incident-metrics` | 30 px | 2,1 | próprio | não medido | — |
| `/admin/permissions` | 30 px | 2,1 | 186 px | 282 px | — |
| `/admin/postmortems` | 30 px | 2,1 | próprio | não medido | — |
| `/admin/reliability` | 30 px | 2,1 | próprio | não medido | — |
| `/admin/runbook/:type` | sem h1 | — | próprio | não medido | — |
| `/admin/saude-navegacao` | 30 px | 2,1 | 174 px | 270 px | 3 de 4 |
| `/admin/security-digests` | 30 px | 2,1 | próprio | não medido | — |
| `/admin/security-runbook` | 30 px | 2,1 | próprio | não medido | — |
| `/admin/telemetria` | 30 px | 2,1 | 186 px | 282 px | 0 de 12 |
| `/admin/webhooks` | 24 px | 1,7 | 52 px | não medido | — |
| `/admin/webhooks/:id` | 24 px | 1,7 | 82 px | não medido | — |
| `/admin/webhooks/executive` | 24 px | 1,7 | próprio | não medido | — |
| `/admin/webhooks/new` | 24 px | 1,7 | 52 px | não medido | — |
| `/album` | 30 px | 2,1 | 182 px | 278 px | — |
| `/analytics` | 30 px | 2,1 | 186 px | 282 px | — |
| `/announcements` | sem h1 | — | próprio | não medido | — |
| `/audit` | 30 px | 2,1 | 186 px | 282 px | — |
| `/auth` | 24 px | 1,7 | próprio | não medido | — |
| `/bi` | 30 px | 2,1 | 133 px | 229 px | — |
| `/bingo` | 30 px | 2,1 | 174 px | 270 px | — |
| `/campanhas` | 36 px | 2,6 | 180 px | não medido | — |
| `/campanhas/:id` | 30 px | 2,1 | próprio | não medido | — |
| `/campanhas/:id/ranking-equipes` | 36 px | 2,6 | 172 px | não medido | — |
| `/campanhas/equipes` | 36 px | 2,6 | 148 px | não medido | — |
| `/campanhas/historico` | 36 px | 2,6 | 156 px | não medido | — |
| `/checkins` | sem h1 | — | próprio | não medido | — |
| `/chefao` | 30 px | 2,1 | 216 px | 312 px | — |
| `/clima` | sem h1 | — | próprio | não medido | — |
| `/clima/admin` | sem h1 | — | próprio | não medido | — |
| `/competencias/admin` | 30 px | 2,1 | 182 px | 278 px | — |
| `/conquistas` | 30 px | 2,1 | 186 px | 282 px | — |
| `/duelos` | 30 px | 2,1 | 133 px | 229 px | — |
| `/engajamento` | sem h1 | — | próprio | não medido | — |
| `/engajamento/diagnostico` | sem h1 | — | próprio | não medido | — |
| `/engajamento/nr1` | sem h1 | — | próprio | não medido | — |
| `/engajamento/opinioes` | sem h1 | — | próprio | não medido | — |
| `/estatisticas` | sem h1 | — | próprio | não medido | — |
| `/eventos/:eventId` | 30 px | 2,1 | próprio | não medido | — |
| `/executivo` | 24 px | 1,7 | 85 px | não medido | — |
| `/feed` | sem h1 | — | 93 px | não medido | — |
| `/feedback` | 30 px | 2,1 | 145 px | 241 px | — |
| `/forgot-password` | 24 px | 1,7 | próprio | não medido | — |
| `/goals` | 30 px | 2,1 | 186 px | 282 px | — |
| `/guerra-departamentos` | 30 px | 2,1 | 204 px | 300 px | — |
| `/leagues` | sem h1 | — | próprio | não medido | — |
| `/leilao` | 30 px | 2,1 | 212 px | 308 px | — |
| `/leilao/admin` | 30 px | 2,1 | 182 px | 278 px | — |
| `/loja` | 30 px | 2,1 | 186 px | 282 px | — |
| `/loja/admin` | 30 px | 2,1 | 186 px | 282 px | — |
| `/manager` | 30 px | 2,1 | 174 px | 270 px | — |
| `/memoria` | 30 px | 2,1 | 182 px | 278 px | — |
| `/memoria/admin` | 30 px | 2,1 | 182 px | 278 px | — |
| `/mentoria` | 30 px | 2,1 | 186 px | 282 px | — |
| `/minhas-missoes` | 30 px | 2,1 | 186 px | 282 px | — |
| `/minhas-tarefas` | 30 px | 2,1 | 186 px | 282 px | — |
| `/missoes/admin` | 30 px | 2,1 | 212 px | 308 px | — |
| `/notificacoes` | 30 px | 2,1 | 186 px | 282 px | — |
| `/pdi` | 30 px | 2,1 | 186 px | 282 px | — |
| `/pergunta-do-dia` | 30 px | 2,1 | 182 px | 278 px | — |
| `/pergunta-do-dia/admin` | 30 px | 2,1 | 182 px | 278 px | — |
| `/planos-acao` | sem h1 | — | próprio | não medido | — |
| `/ponto` | sem h1 | — | próprio | não medido | 0 de 13 |
| `/previsoes` | 30 px | 2,1 | 182 px | 278 px | — |
| `/previsoes/admin` | 30 px | 2,1 | 182 px | 278 px | — |
| `/profile` | sem h1 | — | próprio | não medido | — |
| `/quest-builder` | 30 px | 2,1 | 174 px | 270 px | — |
| `/quiz` | sem h1 | — | 49 px | não medido | — |
| `/quiz/admin` | 30 px | 2,1 | próprio | não medido | — |
| `/raspadinha` | 30 px | 2,1 | 182 px | 278 px | — |
| `/relampago` | 30 px | 2,1 | 182 px | 278 px | — |
| `/reports` | 30 px | 2,1 | 174 px | 270 px | — |
| `/reset-password` | 24 px | 1,7 | próprio | não medido | — |
| `/roleta` | 30 px | 2,1 | 182 px | 278 px | — |
| `/roleta/admin` | 30 px | 2,1 | 182 px | 278 px | — |
| `/security` | 30 px | 2,1 | próprio | não medido | — |
| `/sequencia` | 30 px | 2,1 | 182 px | 278 px | — |
| `/sequencia/admin` | 30 px | 2,1 | 182 px | 278 px | — |
| `/surveys` | sem h1 | — | próprio | não medido | — |
| `/tabuleiro` | 30 px | 2,1 | 174 px | 270 px | — |
| `/tabuleiro/admin` | 30 px | 2,1 | 182 px | 278 px | — |
| `/torneios` | 30 px | 2,1 | 174 px | 270 px | — |
| `/trails` | 30 px | 2,1 | 186 px | 282 px | — |
| `/trails/:id` | 30 px | 2,1 | 133 px | 229 px | — |
| `/verificar` | 24 px | 1,7 | 124 px | não medido | — |
| `/verificar/:code` | 24 px | 1,7 | 124 px | não medido | — |

#### Controles, janelas e menu

* **Botões:** 1.778 medidos; 44 px em 1.101, 48 em 131, 24 em 114, 34 em 98, 28 em 92, 40 em 57. O componente obriga 44 px até no mouse, por isso 66 botões que pedem altura menor não mudam. → E083
* **Campos:** 40 px em 205 de 345; campo e botão da mesma linha têm alturas diferentes.
* **Janelas:** 99, das quais 70 com largura própria, em cerca de 20 especificações. → E090
* **Menu lateral:** 280 px aberto, com 245 px de altura gastos no bloco do usuário e 5 itens visíveis em 1366×768. Fica no backlog.
* **Páginas mais longas:** /profile 19.731 px, /pergunta-do-dia/admin 8.792, / 8.021, /roleta/admin 6.705, /chefao 6.659, /engajamento/diagnostico 6.632.

### 5. Espaços vazios e quebras, tela por tela

Uma linha por rota, com as imagens abertas pelo revisor de cada grupo. "Extremo" é nome de 80 caracteres, valor de 9 dígitos e listas com centenas de itens. "Escuro" traz o pior contraste (mínimo 4,5:1). Medidas em px. A última coluna traz as etapas próprias da tela; as globais (ondas 2, 3, 4 e 10) valem para todas.

| Rota | Tipo | O que salta primeiro | É o mais importante? | 375 | 1366 | 1920 | Vazio | Extremo | Escuro | Etapas |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `/` | trabalho, frequente | SYSTEM:// + nome em 36 px e faixa cinza de evento | não: missões e bônus vêm depois | sino e avatar fora da tela (até 568 px); Metas passa da tela | cabeçalho 174 px além da tela; 3 widgets da direita cortados ou sobrepostos | cabeçalho ok; fila de ligas passa do card | ok, mas Metas deixa meia linha vazia; combo mostra "+NaN" | XP cortado no card; celebração cortada | Aquecendo com contraste 1,26 | E001, E011, E012, E014, E017, E018, E019, E020, E021, E022, E023, E024, E039, E040, E055, E069, E071, E104, E105, E112, E128, E131, E132, E135, E146 |
| `/admin` | painel administrativo | barra de abas cortada (“s sistema”) | não: a aba ativa não aparece | atalhos passam 136 px da borda | 6 primeiras abas inalcançáveis; atalho 24 px > seção 20 px | abas cortadas (x -475) | ok | descrições cortadas | ok | E008, E013, E048, E078, E088, E090, E091, E117, E118, E129, E144 |
| `/admin/api-keys` | tabela | aviso vermelho de rotação | sim, se for curto | células em 5-6 linhas; ações só rolando a tabela | 3 linhas na dobra (77 px cada); 1ª em y=528 | ok (conteúdo 1191 px) | ok; botão fica acima | aviso com 120 nomes, maior que a tela | ok | só globais |
| `/admin/atributos-demograficos` | lista de gestão | lista de atributos | sim | nome com ~60 px ("Camp…"); selo embaixo da seta; interruptor vira círculo | ok | ok (1280 px centrado) | ok | nome truncado | ok | E009, E059 |
| `/admin/burn-rate` | painel + lista | título e pares de janela | sim | botão Runbook fora do cartão e da tela | "Reconhecido em" em 4 linhas com nota longa | ok | frase solta | texto sai da tela em 375 | ok | só globais |
| `/admin/error-budget` | painel | % consumido | sim | Voltar em 3 linhas | ok | ok | ok (Sem dados) | ok | selos 1,29:1 (3) | E002, E062, E086 |
| `/admin/executive-report` | relatório | 8 indicadores | sim | "12.0min – estável" sai do cartão; aviso em 3 linhas | só parte dos cartões tem gráfico, sobra ~40 px | ok | ok (Gerar agora) | ok | ok | só globais |
| `/admin/incident-metrics` | painel + tabela | 5 números | sim | 3 botões fora da tela; 5º cartão sozinho | "Últimos 30…" cortado; 36 x 44 px na barra | "Últimos 30…" cortado | gráfico só com 2 eixos | rótulo colado no valor em 375 | ok | E062 |
| `/admin/permissions` | configuração | 4 totais | não: perfis só em y ~700 | abas sobrepostas e cortadas; ícone vira ponto | texto encosta na borda da aba | ok | ok | nomes em 3 linhas, cartões desiguais | ok | só globais |
| `/admin/postmortems` | lista + editor | 5 filtros empilhados | não | editor só depois da lista; "Em progresso" cortado | 1º incidente em y≈540 | ok | "à esquerda" com lista vazia | título cortado sem dica | ok | E131, E133 |
| `/admin/reliability` | painel | percentuais de sucesso | sim | "Error budget 30d" fora da tela | "Saudável" em laranja; 2 botões cheios | ok | gráficos somem, resto em branco | eixo corta números de 9 dígitos | "3 altos" invisível | E062, E086 |
| `/admin/runbook/:type` | detalhe | "Runbook não encontrado" | sim | ok | sem ação além do Voltar | cartão de 718 px centrado | é o próprio estado visto | não visto | ok | só globais |
| `/admin/saude-navegacao` | painel + tabela | 4 números | sim | tabela em y≈1420; última coluna cortada, rola | números à esquerda | ok | jargão "flag de analytics" | ok | ok | só globais |
| `/admin/security-digests` | gráfico + lista | gráfico de tendência | sim | cartão da semana sai da tela | 196 px por semana, 2886 px no total | ok | explica com jargão (UTC, cron) | cartão sai da tela em 375 | "Revisado por você" 1,29:1 | E002, E062, E086 |
| `/admin/security-runbook` | catálogo | título e mapa de calor | não: mapa ilegível | 4 dos 5 atalhos fora da tela; números sobrepostos | mapa usa ~60% do card; selo 1,08:1 | ok | "Sem alertas" com emoji | números de 9 dígitos invisíveis | selo 1,31:1 | E011, E062 |
| `/admin/telemetria` | painel + tabela | 4 cartões de número | em parte: tabela só em y=1803 | 4 botões espremidos, texto na borda | tabela longe dos filtros | ok | ok | ok | selos Lenta/Erro herdam texto da cor do fundo (código) | E062, E086, E089, E092 |
| `/admin/webhooks` | painel + tabela | aviso de assinaturas degradadas | sim, se for curto | "Nova assinatura" fora da tela | números só em y=503 | ok | 2 gráficos só com eixos; sem próxima ação | aviso com 100 linhas; nomes cortados | ok | E062, E129 |
| `/admin/webhooks/:id` | detalhe + lista | cartões laranja e vermelhos | não: sucesso parece falha | "2 ms" e data quebram; 5 controles em 3 linhas | "Todos os…" cortado; mensagem 1,15:1 | "Todos os…" cortado | frase sem ação | texto passa do card em 375 | ok (mensagem legível) | E061 |
| `/admin/webhooks/executive` | painel | SLA global | sim | Voltar e título em 3 linhas | eixo com data crua 2026-12-17 | ok | frase com emoji, sem ação | ok | ok | E062 |
| `/admin/webhooks/new` | formulário | título e 1º campo | sim | Switch vira bola de 44x44 | barra cobre campos | barra flutua sobre o conteúdo | botão desativado sem motivo | ok | barra cobre campos | E009, E130 |
| `/album` | coleção | barra de progresso | sim | abas encostam na borda | raridade e código da Épica invisíveis (E033); conteúdo colado na borda | cartas largas, ok | nenhuma mensagem, só "0/0" | selo x128450 cortado 15 px (E033) | código 2,13:1 (E033) | E033, E123 |
| `/analytics` | monitoramento | 5 indicadores e gráfico por hora | sim | cartões passam 15 px da borda | “Últimos 30…” cortado; dois botões Atualizar | ok | cartão do funil alto e vazio | cartões passam 480 px da borda | posição “1” 1,57:1; legenda 4,07:1 | E048, E053, E124, E129 |
| `/announcements` | trabalho | botão Novo | em parte | corte à direita (374 em 277 px) | janela de 400 px mostra 2,5 itens | igual, cerca de 40% vazio | card de 400 px quase vazio | corte grande (906 em 782 px) | ok | E017, E112, E126, E131 |
| `/audit` | tabela | 4 totais e 2 blocos de filtro | não: 0 linhas na primeira tela | 3 de 6 colunas; selo cortado | linha de 73 px; selo “Atualização de Perfil” quase invisível | igual a 1366 | ok | linha acima de 160 px; “Next” em inglês | contrastes baixos, provável animação de entrada | E051, E072, E091, E109, E124 |
| `/auth` | vitrine | título de 36 px e formulário | sim | Entrar quase colado em E-mail (opcional); campos de 50 e 44 px | ok | formulário pequeno, centralizado | não se aplica | ok | aba Login 3,3 | E088, E133 |
| `/bi` | painel de indicadores | 8 indicadores iguais | em parte: gráficos só abaixo de y 900 | “Exportar” vaza do botão | período cortado “Últimos 6…”; “1240” sem ponto | período cortado | período cortado | departamento cortado (“epartamento”) | ok | E053, E092, E124, E145 |
| `/bingo` | jogo | casas laranja da cartela | sim | palavras invadem a casa vizinha (E034) | conteúdo colado na borda | casa de ~380 px com texto de 12 px (E034) | 1 linha sem próximo passo | palavras longas se misturam (E034) | ok | E034 |
| `/campanhas` | catálogo | título de 36 | em parte | ok | botões em linha própria; 1º card em ~305 | igual | ok | nome cortado com reticências | selos 1,15–1,19:1 | E002, E125, E146 |
| `/campanhas/:id` | detalhe | cabeçalho e progresso | sim | "Premiada" cortada 78; texto em coluna estreita | ranking após ~4.400; linha "Você" 1:1 | igual | fica no esqueleto de carregamento | cortes de 516 e 617 | ok | E120, E133 |
| `/campanhas/:id/ranking-equipes` | tabelas por equipe | título de 36 | em parte | nome cortado pelos selos; tabela rola de lado | 1 tabela por equipe; 3º lugar 1,08:1 | igual | ok | ok | 1º lugar 1,11:1 | E055 |
| `/campanhas/equipes` | tabela | título de 36 | em parte | tabela rola de lado; nome espremido | 1ª linha em ~620; 3º lugar 1,08:1 | igual | ok | ok | 1º lugar 1,11:1 | E055 |
| `/campanhas/historico` | histórico | nome da campanha 24 | sim | ok | card ~130 com dados em 12 | ok | ok, com botão | total sai do quadro em 375 | ok | só globais |
| `/checkins` | agenda | 4 indicadores | em parte | selo em 2 linhas, data em 3 | sem título; botão sozinho na linha | igual | sem orientação | ok | "Em andamento" 3,68:1 | E090, E126, E132 |
| `/chefao` | jogo e gestão | barra de vida | sim | métricas em 1 coluna; selo em 2 linhas (E114) | 6.659 px de página (E114); conteúdo colado na borda | igual | ok, orienta | título cortado 474–579 px | ok | E114, E123 |
| `/clima` | lista de pesquisas | selo azul "Respondida" | não: o que falta responder | ok | card ~210; 3 por tela; sem título | ok | ok | palavra longa sai do card | ok | E043, E126 |
| `/clima/admin` | cadastro e resultado | item roxo selecionado | sim, mas ilegível | Voltar duplicado | sem título; datas 1,07:1 e título 2,54:1 | igual a 1366 | ok | lista passa 593 px da borda | datas 2,07:1 | E048, E055, E126, E145 |
| `/competencias/admin` | cadastro | selos “Ativa” | não: competem com “Nova competencia” | cartões passam 26 px da borda | textos sem acento; botão colado em x 1366 | conteúdo de x 0 a 1920 | ok, mas sem acento | passa 532 px; editar e excluir somem | “Ativa” 3,31:1 | E048, E144 |
| `/conquistas` | trabalho | anel de 192 px; no claro, vazios onde há texto branco | não | abas encostadas (150 px em 142) | texto branco invisível (1,0); 1ª conquista em 1.647 px | igual a 1366 | ok | selo de raridade cortado | legível; ID com 1,42 | E004, E113, E122, E133, E140 |
| `/duelos` | lista de cards | botão "Novo duelo" solto no canto | em parte | ok com dado normal | botão em x=1.350, fora da coluna; ~100 px vazios em cards | botão em x=1.904 | ok, com ação | oponente some 52–102 px; 376–426 px em 375 (E035) | "Aceitar" 1,77:1 (E035) | E035, E123, E143 |
| `/engajamento` | pesquisa | cartão do ciclo | sim | ok | sem título nem Voltar; ~45% da tela vazia abaixo | igual a 1366 | “todas as 0 perguntas” como concluído | ok | ok | E126 |
| `/engajamento/diagnostico` | diagnóstico | índice de engajamento | sim | chave vira bola de 44 px | sem título; página de 6.632 px; “72.0” | conteúdo de x 0 a 1920 | ok | nomes cortados | apoio 2,24:1 | E009, E055, E124, E126, E145 |
| `/engajamento/nr1` | inventário de riscos | nome do risco em 24 px | não: o grau é mais importante | selo “Risco” na largura toda | sem título; cartão de 248 px, menos de 2,5 por tela | conteúdo de x 0 a 1920 | ok | nome cortado | vermelho 2,81:1 (token global) | E124, E126, E145 |
| `/engajamento/opinioes` | fila de tratativa | 4 totais | sim | subtítulo cortado | sem título; 3 selos com o mesmo peso | conteúdo de x 0 a 1904 | texto solto, sem próximo passo claro | palavra longa vaza do cartão | “Atrasada” 3,01:1 | E124, E126 |
| `/estatisticas` | trabalho | gráfico espremido em 455 de 1150 px | não | gráfico passa da borda (455 em 277 px); margem 48 px | gráfico ocupa 40% do card | igual a 1366 | ok | 123.456.789 passa 31 px do card | ok | E044, E122, E126 |
| `/eventos/:eventId` | detalhe | emoji de 60 px animado | não: prazo e desafios | selo cobre o nome; texto ~120 px (E036) | coluna de 860 px, ok | ok, centralizado | linha solta no topo, tela em branco | "60/120" some 42 px; 56 px em 375 (E036) | item coletado 3,71:1 (E036) | E036, E055, E122 |
| `/executivo` | painel de indicadores | 4 totais no topo | sim | data cortada na direita; abas só com ícone | barra do cartão do meio desalinhada; “R$ 50000” | ok | 3 cartões “Não disponível” | 123.456.789 encosta na borda do cartão | legenda 3,2:1 | E052, E092, E124, E130, E145 |
| `/feed` | trabalho, frequente | 5 contadores centralizados | não: devia ser a 1ª publicação | 5º contador sozinho | sem título; 1ª publicação em 520 px | muito vazio à direita do texto | ok, com Limpar filtros | ok | ok | E089, E106, E122, E126, E130, E133 |
| `/feedback` | lista de ciclos | título e botão | em parte | ok | botão 235 fora da coluna; "active/review" | botão 512 fora | ok | palavra longa sai do card | selo 3,31:1 (token já registrado) | E012, E043, E090, E122 |
| `/forgot-password` | vitrine | ícone e título | sim | ok | ok | ok | não se aplica | ok | ok | só globais |
| `/goals` | painel de metas | faixa "Centro de operações" e botão de 56 | não | prêmio cortado 11 | 1ª meta em ~690; texto branco no branco 1:1 | mesmo defeito | abaixo da dobra; título invisível no claro | prêmio sai 62 | ok | E003, E012, E014, E026, E027, E096, E118, E122, E131, E132, E137 |
| `/guerra-departamentos` | placar | 12 botões com selo azul | não: placar só em ~860 px (E114) | ~560 px de botões; métricas em 1 coluna (E114) | três ações cheias competindo (E114); conteúdo colado na borda | igual | ok | nome cortado 224 px; selo some 139 px | posição 2,36:1 | E078, E114, E123 |
| `/leagues` | placar | nome da divisão | em parte: placar mostra 3,5 linhas | XP cortado 24; ícones sobrepostos | placar cinza, "XP" 1,68:1; vão abaixo dos benefícios | igual | mostra erro "Liga Bronze não encontrada" | selo de bônus cortado 51 | textos laranja 2,6–3,2:1 (token já registrado) | E039, E040, E055, E097, E125, E126, E136, E143 |
| `/leilao` | grade de cards | selos azuis de Encerrado e Rascunho | não: "Aberto" | ok | conteúdo colado na borda; rótulo errado em rascunho e cancelado | cards de ~630 px | 1 linha sem orientação | ok | "Aberto" 3,31:1 | E123, E129 |
| `/leilao/admin` | painel, formulário e lista | botões vermelhos e azuis repetidos | não: deveria ser o estado de cada leilão | formulário de ~1.030 px antes da lista | botões em 2 linhas em 4 leilões; ~500 px vazios no formulário | encosta nas bordas | ok, com texto de orientação | título truncado, sem estouro | ícone do calendário invisível; "Aberto" 3,3:1 | E060 |
| `/loja` | catálogo (frequente) | faixa de saldo de ~185 px com borda preta | não: catálogo só em 3.304 px (E101) | botão cobre preço; nome em 1 letra (E028) | saldo 1,22:1 no claro (E005); ofertas 1 por linha (E101) | igual, coluna 1.215 px | mensagem em jargão; botão sem efeito em "Todos" (E139) | saldo cortado 26 px em 375 (E005) | selo de estoque 1,95:1 (E029) | E005, E014, E028, E029, E047, E100, E101, E139 |
| `/loja/admin` | lista de gestão (aba Recompensas) | moldura colorida e selo de raridade | não: deveria ser nome e preço | linha estoura 115 px; Duplicar e Excluir fora da tela | só ~4 recompensas na 1ª tela | ok (1280 px centrado) | em branco, sem orientação | linha estoura 143 px | "Comum" 3,76:1 | E011, E013, E056, E057, E110, E125, E143 |
| `/manager` | painel do gestor | alerta vermelho “Atenção necessária” | sim, mas repete o 4º indicador | 8 de 10 abas escondidas; alerta com 355 px | indicadores só em y 563; cartão de 280 px corta o 4º alerta | igual a 1366 | ok | 115 nomes no alerta empurram tudo para baixo | selo “Alta” 1,22:1 (provável animação de entrada) | E049, E050, E090, E092, E108, E124, E125, E130 |
| `/memoria` | jogo | lista de 12 baralhos | não: o jogo tem 200 px | ok com dado normal | ~2.150 px vazios sob o jogo; conteúdo colado na borda | igual | ok, orienta | rolagem lateral 305 px; 369 px em 375 | ok | E123 |
| `/memoria/admin` | lista e formulário | alerta vermelho antes de digitar | não | interruptor vira círculo de 44×44 | ~280 px vazios abaixo de Salvar | encosta nas bordas | explica, sem botão no aviso | NÃO VERIFICADO em 375 (captura só com esqueleto) | só tokens já registrados | E118 |
| `/mentoria` | lista em abas | nome da missão 24 | em parte | abas em 3 linhas | título de seção menor que item | ok | sem botão | +214 em 1366; nome cortado 289 | "Concluída" 1,29:1 | E002, E043, E125 |
| `/minhas-missoes` | lista de tarefas | nome da missão + lista de etapas | em parte: concluída ocupa igual | ok | card 450–480; 2 por tela; colado na borda | colado na borda | ok (diz "quest") | corta 645 em 375; +338 de rolagem em 1366 | "Concluída" 1,43:1 | E002, E043, E078, E094 |
| `/minhas-tarefas` | lista de tarefas | 4 cards de resumo | não no celular | ~470 de resumo antes da 1ª tarefa; relógio solto | colado na borda | colado na borda | ok | motivo cortado sem dica | "Pendente" 1,19:1 | E002, E078, E093 |
| `/missoes/admin` | lista por departamento | botão "Nova missao" e nomes sem acento | em parte | cartão estoura 58 px; botões cortados | metade direita vazia (683 px); ~4 missões na 1ª tela | encosta nas bordas; ~960 px vazios | ok, tem botão; texto duplicado | cartão estoura 564 px | "Ativa" 3,3:1 | E058, E078, E111, E144 |
| `/notificacoes` | trabalho, frequente | Limpar todas, em vermelho | não: deviam ser os avisos | lista encosta nas bordas (0 a 375) | título 12 px; 1º aviso em 430 px | lista de 671 px, lados vazios | só texto, orientação ok | ok | ok | E107 |
| `/pdi` | formulário/lista | nome do plano | sim | ok | botão sozinho na linha | ok | card estreito sem ação | estoura 586 em 375; +237 em 1366 | ok | E012, E043, E088, E125, E129, E131 |
| `/pergunta-do-dia` | jogo (frequente) | saldo em 30 px | não: a pergunta tem 20 px (E103) | botão "100" cai sozinho na linha | ~1.250 px vazios sob a pergunta (E103) | igual (E103) | ok | coluna cortada 593 px (E030) | multiplicador 1,14:1 | E002, E030, E103, E123, E143 |
| `/pergunta-do-dia/admin` | formulário, custos, antifraude e agenda | cartões vermelhos de suspeita | não: deveria ser formulário e agenda | interruptor vira círculo; agenda no fim | página de 8.792 px, mais de 7.000 px vazios na coluna esquerda | encosta nas bordas | agenda explica em uma linha | ok, só mais alto | aviso global 2,55:1 e transparente; ícone do calendário invisível | E010, E060, E115 |
| `/planos-acao` | lista e detalhe | plano selecionado | sim | detalhe só depois de 12 cartões | sem título; ação com ~124 px | conteúdo de x 0 a 1920 | ok | rolagem lateral de 7 px; status cortado | “Média” 2,9:1 (token global) | E124, E126 |
| `/ponto` | registro diário | sequência de 36 | não: o horário tem 24 | seta do mês cortada 40 | sem título; calendário ~1.080; lista em ~2.200 | calendário ainda maior | tabela recente sem mensagem | números da sequência sobrepostos | "dias pontuais" ilegível | E042, E095, E121, E126, E142 |
| `/previsoes` | lista e ranking | caixa "Nenhum mercado aberto" | não havia mercado aberto nos dados | "% de acerto" quebra | ~1.100 px entre nome e pontos; conteúdo colado na borda | linha de 1.895 px | 1 linha sem orientação | nome trunca, ok | ok | E123, E133 |
| `/previsoes/admin` | painel, filtros e trilha | quatro números "0" | não: deveria ser a lista de mercados | "Apurados" e "Anulados" escondidos; 4 cartões empilhados (~460 px) | filtros soltos no meio da barra de 1366 px | encosta nas bordas | explica, mas sem botão | ok (sem linhas de mercado) | só tokens já registrados | só globais |
| `/profile` | trabalho, frequente | avatar de 144 px, repetido logo abaixo | em parte | botão de avatar com texto 39 px para fora; certificações 5.264 px | bloco de avatar 828 px; certificações 2.972 px | igual a 1366, coluna estreita | mostra "0 / 0 módulos" | nome em 6 linhas; números encostam na borda | selo Ativa 1,28 | E009, E025, E055, E126, E130, E131, E132, E141 |
| `/quest-builder` | formulário em etapas | "Criar Nova quest" e "Preview" iguais | em parte | etapas em 3 linhas | faixa de 88 só para botões; colunas 637/376 | igual | ok | ok | etapas futuras apagadas | E045, E116, E131, E146 |
| `/quiz` | escolha de jogo (frequente) | dois cards altos quase vazios | em parte (E102) | estoura 53 px com dado normal (E030) | ~620 px vazios por card; sem título (E102); botão 1,21:1 (E006) | igual (E102) | "Cadastre perguntas" para quem joga (E139) | estoura 582 px (E030) | botão marrom apagado; marcadores somem (E006) | E006, E030, E102, E123, E126, E132, E139 |
| `/quiz/admin` | lista com filtros | selo azul de pontos | não: deveria ser o enunciado | "Nova pergunta" fora da tela; enunciado com ~60 px | ok | ok (1280 px centrado) | tem botão, mas a mesma frase serve para busca sem resultado | enunciado em 2 linhas, ok | dificuldade 1,29:1 (invisível) | E002, E011, E013, E057, E059 |
| `/raspadinha` | jogo | 6 blocos cinza lisos | sim, mas sem rótulo (E032) | conteúdo colado na borda | máscara cobre a instrução (E032); conteúdo colado na borda | igual | ok, orienta | ok | mesmo cinza claro (E032) | E032, E123 |
| `/relampago` | jogo e histórico | card de início | sim | ok | card 1.366 para ~500 px de conteúdo; coluna do meio torta | card de 1.920 px | ok | ok | ok | E123 |
| `/reports` | relatório | números de 30 px e títulos de gráfico de 24 px | não: complemento vem antes do nome | 3ª aba cortada; nomes de quest cortados | período cortado | período cortado | eixos vazios sem aviso | nomes cortados sem dica | número da posição 2,9:1 | E053, E124, E129 |
| `/reset-password` | vitrine | ícone e título | sim | ok | ok | ok | não se aplica | ok | erro 2,81 | só globais |
| `/roleta` | jogo (frequente) | a roda | sim, mas rótulos ilegíveis (E031) | rótulos sobrepostos (E031) | roda 320 em card de 900; 340 px vazios; conteúdo colado na borda | card de 1.270 px | botão ativo que não faz nada | 120 prêmios viram riscos (E031) | rótulos iguais (E031) | E031, E119, E129 |
| `/roleta/admin` | calibração | alerta de configuração | sim, quando há erro | 4 métricas empilhadas | ~140 px por prêmio; números com ponto; página de 6.705 px | encosta nas bordas | explica, sem botão no aviso (há "Novo prêmio" acima) | 30+ avisos ocupam mais de uma tela | "Criado" 3,3:1 | E118, E129 |
| `/security` | painel de segurança | pontuação 60 | em parte: alerta pendente fica por último | “Atualizar” encosta na borda; título em 2 linhas | cartão de status com ~40% vazio; riscos em y 1381 | igual a 1366 | “Dispositivos0” | “120” vaza do selo | vermelho 2,81:1 (token global) | E011, E054, E118, E131 |
| `/sequencia` | jogo | procedimento escolhido em laranja | não: "Conferir sequência" | ok | ~550 px vazios à esquerda; conteúdo colado na borda | igual | card "Procedimentos" sem mensagem | coluna direita muito mais longa | ok | E123 |
| `/sequencia/admin` | lista e formulário | alerta vermelho antes de digitar | não | 12 itens (~960 px) antes do formulário | conteúdo a 0 px da borda; 12 selos azuis | encosta nas bordas | explica, sem botão no aviso (há "Novo" acima) | lista muito alta, coluna do formulário vazia | só tokens já registrados | E118 |
| `/surveys` | lista de pesquisas | nada | não | em branco | em branco | em branco | página 100% em branco | ok | em branco | E007, E011, E126, E132 |
| `/tabuleiro` | jogo e gestão | duas fileiras de botões de trilha | não: a casa atual | prêmios invadem a casa vizinha (E037) | casas em 40% da largura; conteúdo colado na borda | igual | 1 linha sem orientação | estoura 191–264 px; 491–564 px em 375 | casa atual 2,24–2,80:1 (E037) | E037, E123 |
| `/tabuleiro/admin` | formulário e editor de casas | selo vermelho "1 erro(s)" | não | nome da casa cortado (campo de 100 px); ~490 px por casa | ~530 px vazios em "Trilha"; campo de horas com 985 px | encosta nas bordas | modelo inicial preenchido, ok | nomes truncados, sem estouro | só tokens já registrados | só globais |
| `/torneios` | chaveamento | selos azuis de estado | não: o torneio escolhido | rolagem lateral sem indicação | títulos 16 px desalinhados; ~300 px vazios; conteúdo colado na borda | igual | ok | ok | ok | E123 |
| `/trails` | catálogo | indicadores e emoji de 60 | não | ok | 1ª trilha em ~1.065; botão de IA cortado | botão de IA cortado | mapa com ~500 vazios | card estoura 515 | bloqueada 3,66:1 | E041, E055, E098, E122, E132, E138, E143 |
| `/trails/:id` | detalhe | título repetido e emblema de 96 | não | corta 59 com conteúdo normal | 1º módulo em ~860 | ok | ok, com volta | corta 708; módulos sobre a lateral | ok | E015, E038, E046, E099, E122, E130, E138 |
| `/verificar` | vitrine | título e campo | sim | barra inferior do app para visitante | campo 40 e botão 44 px; cerca de 60% vazio | mais vazio ainda | não se aplica | ok | ok | só globais |
| `/verificar/:code` | vitrine | resultado do certificado | sim, mas válido em laranja | ok | ícone 3 px acima do título | igual a 1366 | não se aplica | código longo sob o botão de ajuda | selo Vigente 3,3 | só globais |
| `*` (404) | vitrine | não capturada | — | — | — | — | — | — | — | E146 |
| `/security-dashboard` | redireciona para `/security` | — | — | — | — | — | — | — | — | — |

#### Resumo das quebras medidas

| Situação | Telas |
| --- | --- |
| Cortam conteúdo em 375 px com dado normal | 41 de 92 |
| Rolagem lateral em 1366 px com texto extremo | 6: `/minhas-missoes` (+338 px), `/memoria` (+305 px), `/tabuleiro` (+264 px), `/pdi` (+237 px), `/mentoria` (+214 px), `/planos-acao` (+7 px) |
| Rolagem lateral com dado normal, em qualquer largura | 0 |
| Conteúdo encosta nas duas bordas em 1920 px | 16: `/missoes/admin`, `/admin`, `/engajamento/diagnostico`, `/guerra-departamentos`, `/engajamento/nr1`, `/minhas-missoes`, `/minhas-tarefas`, `/previsoes`, `/raspadinha`, `/relampago`, `/chefao`, `/engajamento/opinioes`, `/planos-acao`, `/previsoes/admin`, `/torneios`, `/competencias/admin` |
| Tela em branco | 2: `/` (primeira tela, 1366 e 1920) e `/surveys` (sem pesquisa pendente) |

### 6. Percurso das tarefas

Cada passo responde: (1) sabe o que fazer? (2) enxerga onde clicar? (3) entende o que o controle faz? (4) vê que deu certo? O percurso usou o sistema de produção com dados simulados: as respostas do servidor não são reais.

| Tarefa | 1 | 2 | 3 | 4 | Causa visual do "não" | Etapas |
| --- | --- | --- | --- | --- | --- | --- |
| A1. Ver o que fazer hoje | não | não | em parte | sim | primeira tela vazia no computador; no celular, sino e avatar fora da tela; rótulos como "OPERATIVE_ID" e "Tactical ops" | E001, E018, E104, E135 |
| A2. Trocar moedas por prêmio | sim | não | em parte | em parte | saldo invisível no claro; no celular o botão cobre o preço; catálogo depois de 3.304 px; confirmação diz "Custo operacional"; recibo com letras quebradas | E005, E028, E047, E101, E139 |
| A3. Bater o ponto | sim | sim | em parte | não | o botão diz "Check-in" e o registro diz "Entrada"; se a consulta falha, a tela parece dizer que não houve registro; seta do mês fora da tela no celular | E042, E121, E142 |
| A4. Reconhecer um colega | NÃO VERIFICADO | NÃO VERIFICADO | NÃO VERIFICADO | NÃO VERIFICADO | a janela de kudos não abriu na captura | — |
| A5. Concluir um módulo | sim | não | não | em parte | o próximo módulo só aparece em cerca de 860 px; "Sync protocol progress"; "M?dulo conclu?do"; a pergunta de saída abre atrás da aula | E015, E046, E099, E138 |
| A6. Ver a posição na liga | sim | não | não | sim | no celular os pontos ficam cortados; o placar mostra 3,5 linhas dentro de uma caixa; tela em inglês | E039, E097, E136 |
| A7. Concluir tarefa ou missão | sim | em parte | sim | não | 470 px de resumo antes da 1ª tarefa no celular; missão pronta ocupa o mesmo espaço; "Concluída" e "Pendente" ilegíveis no escuro | E002, E093, E094 |
| A8. Jogar o jogo do dia | em parte | não | em parte | em parte | botão "Jogar Show do milhão" invisível no claro; prêmios da roleta sobrepostos; falha de rede vira "giro já utilizado" | E006, E031, E103, E119 |
| B1. Criar missão e atribuir | em parte | sim | em parte | sim | "Criar missão" na trilha e "Criar Nova quest" no título; código `\u00e3` à mostra | E045, E116 |
| B2. Aprovar resgate | sim | sim | sim | não | situação do pedido em branco sobre quase branco no claro (calculado pelo código, aba não capturada) | E057 |
| B3. Ver o relatório da equipe | sim | não | sim | sim | no celular, 8 das 10 abas do painel ficam escondidas; o alerta lista 115 nomes; período cortado em "Últimos 6…" | E049, E050, E053 |
| B4. Acompanhar clima e planos | não | sim | sim | em parte | telas sem título nem Voltar no computador; falha aparece como "protegido por anonimato" | E124, E126 |
| B5. Fazer check-in 1:1 | em parte | sim | sim | sim | sem título no computador; na janela, o texto encosta no primeiro campo | E012, E126 |
| C1. Criar campanha | sim | sim | sim | em parte | campanha que falha ao abrir fica carregando para sempre | E120 |
| C2. Descobrir quem mudou algo | sim | não | sim | sim | nenhuma linha da tabela na primeira tela; selo da ação quase invisível | E051, E109 |
| C3. Cadastrar prêmio | não | não | sim | sim | loja vazia sem orientação; no celular, Duplicar e Excluir fora da tela | E056, E110 |
| C4. Mudar permissão | sim | em parte | sim | em parte | abas cortadas no celular (no backlog); a tela não avisa se a busca falhar (no backlog) | — |
| C5. Publicar comunicado | sim | não | sim | não | a aba pode estar entre as 6 inalcançáveis; excluir apaga antes de confirmar; campos sem rótulo | E008, E117, E131 |

**Janelas abertas na conferência:** nova meta, novo anúncio, check-in, feedback, novo plano, nova campanha, chave de API, busca geral e sino. Todas fecham com Esc e devolvem o foco. Os defeitos comuns são o texto colado no primeiro campo e o botão final colado na borda (E012).

### 7. As 10 heurísticas de Nielsen

| Heurística | Situação | Evidência | Etapas |
| --- | --- | --- | --- |
| 1. Situação do sistema visível | fraca | 62 de 94 rotas não avisam falha; `src/pages/SalesCampaignDetail.tsx:56` carrega para sempre | E120, E121, E122, E123, E124 |
| 2. Linguagem do usuário | fraca | "Terminal de diretrizes" (`src/pages/Goals.tsx:82`), "Operational level" (`src/components/LeagueCard.tsx:186`) | E135, E136, E137, E138, E140, E141 |
| 3. Controle e liberdade | média | janelas fecham com Esc; exclusão sem volta em 8 telas (`src/components/goals/GoalCard.tsx:273`) | E015, E118 |
| 4. Consistência | fraca | 16 cartões de número, 70 larguras próprias de janela, "Dashboard" e "Início" para a mesma tela | E086, E090, E092, E128 |
| 5. Prevenção de erro | média | anúncio apagado antes de confirmar (`src/components/admin/AnnouncementPublisher.tsx:144`) | E117, E118 |
| 6. Reconhecer em vez de lembrar | média | campos só com texto de exemplo (`src/components/GoalsWidget.tsx:127`); abas só com ícone (`src/pages/ExecutiveDashboard.tsx:119`) | E130, E131 |
| 7. Eficiência | média | busca Ctrl+K e atalhos existem; tabelas mostram de 0 a 3 linhas na primeira tela | E085, E109 |
| 8. Visual enxuto | fraca | cabeçalho de 174 px ou mais em 46 telas; 141 animações sem fim; enfeites de 48 a 96 px | E077, E096, E097, E104 |
| 9. Ajudar a sair do erro | fraca | 41 avisos com texto técnico (`src/hooks/useShop.ts:170`) | E122, E125 |
| 10. Ajuda | boa | tour por tela e dicas existem; o botão de ajuda cobre conteúdo (no backlog) | — |

### 8. Estados de cada tela

Levantado no código da página, dos componentes diretos e das buscas de dados. A falha de rede não foi provocada no navegador.

| Rota | Carregando | Vazio com próxima ação | Erro com "tentar de novo" | Confirma sucesso |
| --- | --- | --- | --- | --- |
| `/` | sim, por bloco | por bloco | **falta** (falha some) | sim |
| `/auth` | sim | n/a | mensagem no campo e toast | sim |
| `/forgot-password` | sim | n/a | toast | sim |
| `/reset-password` | sim | n/a | mensagem no campo e toast | sim |
| `/verificar` | sim | só texto | mensagem, sem botão | n/a |
| `/verificar/:code` | sim | só texto | mensagem, sem botão | n/a |
| `/security` | sim | só texto | só a visão geral | sim |
| `/profile` | sim | por bloco | sim | sim |
| `/manager` | por bloco | parcial | **falta** | sim, menos atribuir missão |
| `/quest-builder` | sim | n/a | mensagem, sem botão | sim |
| `/reports` | sim | só texto | **falta** | sim (exportar) |
| `/audit` | sim | só texto | **falta** | n/a |
| `/analytics` | por bloco | parcial | só no funil | n/a |
| `/trails` | sim | sim (limpar filtros) | **falta** | sim |
| `/trails/:id` | sim | link Trilhas | **falta** (diz "não encontrada") | sim |
| `/ponto` | **falta** | **falta** | **falta** (só o card do time tem) | sim |
| `/executivo` | sim | só texto | **falta** | n/a |
| `/feed` | sim | sim (limpar filtros) | **falta** | sim |
| `/conquistas` | sim | só texto | **falta** | sim |
| `/notificacoes` | **falta** | só texto | **falta** | falta em limpar todas |
| `/estatisticas` | sim | **falta** (zeros) | **falta** | n/a |
| `/loja` | sim | sim | sim | sim |
| `/eventos/:eventId` | sim | sim (voltar) | **falta** | sim |
| `/duelos` | sim | só texto | **falta** | sim |
| `/roleta` | sim | só texto | **falta** (diz "já utilizado") | sim |
| `/roleta/admin` | sim | só texto | **falta** | sim |
| `/missoes/admin` | sim | sim | **falta** | sim |
| `/leilao` | sim | só texto | **falta** | sim |
| `/leilao/admin` | sim | só texto | **falta** | sim |
| `/previsoes` | sim | só texto | **falta** | sim |
| `/previsoes/admin` | sim | só texto | **falta** | sim |
| `/raspadinha` | sim | só texto | **falta** | sim |
| `/album` | sim | **falta** | **falta** | sim |
| `/relampago` | sim | só texto | **falta** | sim |
| `/bingo` | sim | só texto | sim | sim |
| `/memoria` | sim | só texto | **falta** | sim |
| `/sequencia` | sim | só texto | **falta** | sim |
| `/tabuleiro` | sim | só texto | **falta** | sim |
| `/pergunta-do-dia` | sim | só texto | **falta** | sim |
| `/sequencia/admin` | sim | só texto | **falta** | sim |
| `/memoria/admin` | sim | só texto | **falta** | sim |
| `/tabuleiro/admin` | sim | **falta** | **falta** | sim |
| `/pergunta-do-dia/admin` | sim | só texto | **falta** | sim |
| `/torneios` | sim | só texto | **falta** | sim |
| `/guerra-departamentos` | sim | só texto | **falta** | sim |
| `/chefao` | sim | só texto | **falta** | sim |
| `/quiz` | sim | só texto | **falta** | sim |
| `/quiz/admin` | sim | sim | **falta** | sim |
| `/admin` | por aba | por aba | por aba | sim |
| `/bi` | sim | só texto | **falta** | sim (exportar) |
| `/goals` | sim | sim (Iniciar protocolo) | **falta** | sim |
| `/minhas-missoes` | sim | só texto | sim | sim |
| `/minhas-tarefas` | sim | só texto | sim | sim |
| `/engajamento` | por bloco | só texto | **falta** | sim |
| `/engajamento/diagnostico` | sim | sim (ampliar período) | **falta** (diz "anonimato") | sim |
| `/engajamento/opinioes` | sim | sim (formulário acima) | **falta** | sim |
| `/planos-acao` | sim | sim | **falta** | sim |
| `/engajamento/nr1` | sim | sim (ampliar período) | **falta** (diz "anonimato") | sim |
| `/checkins` | sim | só texto | sim | sim |
| `/pdi` | sim | parcial | sim | sim |
| `/competencias/admin` | sim | sim | **falta** | sim |
| `/leagues` | sim | só texto | sem botão | sim |
| `/mentoria` | sim | parcial | sem botão | sim |
| `/surveys` | só texto | **falta** (tela branca) | **falta** | sim |
| `/clima` | sim | só texto | perguntas sim, lista sem botão | sim |
| `/clima/admin` | sim | só texto | sem botão | sim |
| `/feedback` | sim | só texto | só no resumo | sim |
| `/announcements` | sim | só texto | **falta** | sim, mas apaga o texto se falhar |
| `/security-dashboard` | n/a (redireciona) | n/a | n/a | n/a |
| `/admin/permissions` | sim | **falta** | **falta** | sim |
| `/admin/api-keys` | sim | só texto | sem botão | sim |
| `/admin/telemetria` | sim | só texto | **falta** | sim (exportar) |
| `/admin/webhooks` | sim | só texto | sem botão | sim |
| `/admin/webhooks/executive` | sim | só texto | **falta** | n/a |
| `/admin/security-runbook` | **falta** | só texto | **falta** | sim (exportar) |
| `/admin/security-digests` | sim | só texto | sem botão | sim |
| `/admin/reliability` | sim | só texto | **falta** (conteúdo some) | n/a |
| `/admin/error-budget` | só texto | só texto | sem botão | n/a |
| `/admin/burn-rate` | sim | só texto | **falta** | sim |
| `/admin/runbook/:type` | sim | só texto | **falta** | sim |
| `/admin/incident-metrics` | sim | só texto | **falta** | sim |
| `/admin/postmortems` | sim | só texto | **falta** | sim |
| `/admin/atributos-demograficos` | sim | sim | sim | sim |
| `/admin/executive-report` | sim | só texto | **falta** | sim |
| `/admin/webhooks/new` | n/a | n/a | n/a | sim |
| `/admin/webhooks/:id` | sim | só texto | sem botão | sim |
| `/loja/admin` | sim | por bloco | **falta** | sim |
| `/campanhas` | sim | só texto | **falta** | sim |
| `/campanhas/historico` | sim | só texto | sem botão | n/a |
| `/campanhas/equipes` | sim | só texto | **falta** | n/a |
| `/campanhas/:id` | sim | só texto | **falta** (esqueleto eterno) | sim |
| `/campanhas/:id/ranking-equipes` | sim | só texto | **falta** | sim |
| `/admin/saude-navegacao` | sim | só texto | sim | n/a |
| `*` | n/a | sim (ir para o início) | n/a | n/a |

### 9. Cobertura

**Rotas:** 92 capturadas de 94 declaradas. As duas sem captura são o redirecionamento `/security-dashboard` e a página 404, lida só no código.

**Combinações capturadas por rota** (8, com imagem e medidas): 1366 claro, 1366 escuro, 1920 claro, 375 claro, 375 escuro, 1366 claro extremo, 375 claro extremo, 1366 claro vazio.

| Rota | 375 | 1366 | 1920 | Escuro | Vazio | Extremo | Auditada |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `/` | sim | sim | sim | sim | sim | sim | [x] |
| `/admin` | sim | sim | sim | sim | sim | sim | [x] |
| `/admin/api-keys` | sim | sim | sim | sim | sim | sim | [x] |
| `/admin/atributos-demograficos` | sim | sim | sim | sim | sim | sim | [x] |
| `/admin/burn-rate` | sim | sim | sim | sim | sim | sim | [x] |
| `/admin/error-budget` | sim | sim | sim | sim | sim | sim | [x] |
| `/admin/executive-report` | sim | sim | sim | sim | sim | sim | [x] |
| `/admin/incident-metrics` | sim | sim | sim | sim | sim | sim | [x] |
| `/admin/permissions` | sim | sim | sim | sim | sim | sim | [x] |
| `/admin/postmortems` | sim | sim | sim | sim | sim | sim | [x] |
| `/admin/reliability` | sim | sim | sim | sim | sim | sim | [x] |
| `/admin/runbook/:type` | sim | sim | sim | sim | sim | sim | [x] |
| `/admin/saude-navegacao` | sim | sim | sim | sim | sim | sim | [x] |
| `/admin/security-digests` | sim | sim | sim | sim | sim | sim | [x] |
| `/admin/security-runbook` | sim | sim | sim | sim | sim | sim | [x] |
| `/admin/telemetria` | sim | sim | sim | sim | sim | sim | [x] |
| `/admin/webhooks` | sim | sim | sim | sim | sim | sim | [x] |
| `/admin/webhooks/:id` | sim | sim | sim | sim | sim | sim | [x] |
| `/admin/webhooks/executive` | sim | sim | sim | sim | sim | sim | [x] |
| `/admin/webhooks/new` | sim | sim | sim | sim | sim | sim | [x] |
| `/album` | sim | sim | sim | sim | sim | sim | [x] |
| `/analytics` | sim | sim | sim | sim | sim | sim | [x] |
| `/announcements` | sim | sim | sim | sim | sim | sim | [x] |
| `/audit` | sim | sim | sim | sim | sim | sim | [x] |
| `/auth` | sim | sim | sim | sim | sim | sim | [x] |
| `/bi` | sim | sim | sim | sim | sim | sim | [x] |
| `/bingo` | sim | sim | sim | sim | sim | sim | [x] |
| `/campanhas` | sim | sim | sim | sim | sim | sim | [x] |
| `/campanhas/:id` | sim | sim | sim | sim | sim | sim | [x] |
| `/campanhas/:id/ranking-equipes` | sim | sim | sim | sim | sim | sim | [x] |
| `/campanhas/equipes` | sim | sim | sim | sim | sim | sim | [x] |
| `/campanhas/historico` | sim | sim | sim | sim | sim | sim | [x] |
| `/checkins` | sim | sim | sim | sim | sim | sim | [x] |
| `/chefao` | sim | sim | sim | sim | sim | sim | [x] |
| `/clima` | sim | sim | sim | sim | sim | sim | [x] |
| `/clima/admin` | sim | sim | sim | sim | sim | sim | [x] |
| `/competencias/admin` | sim | sim | sim | sim | sim | sim | [x] |
| `/conquistas` | sim | sim | sim | sim | sim | sim | [x] |
| `/duelos` | sim | sim | sim | sim | sim | sim | [x] |
| `/engajamento` | sim | sim | sim | sim | sim | sim | [x] |
| `/engajamento/diagnostico` | sim | sim | sim | sim | sim | sim | [x] |
| `/engajamento/nr1` | sim | sim | sim | sim | sim | sim | [x] |
| `/engajamento/opinioes` | sim | sim | sim | sim | sim | sim | [x] |
| `/estatisticas` | sim | sim | sim | sim | sim | sim | [x] |
| `/eventos/:eventId` | sim | sim | sim | sim | sim | sim | [x] |
| `/executivo` | sim | sim | sim | sim | sim | sim | [x] |
| `/feed` | sim | sim | sim | sim | sim | sim | [x] |
| `/feedback` | sim | sim | sim | sim | sim | sim | [x] |
| `/forgot-password` | sim | sim | sim | sim | sim | sim | [x] |
| `/goals` | sim | sim | sim | sim | sim | sim | [x] |
| `/guerra-departamentos` | sim | sim | sim | sim | sim | sim | [x] |
| `/leagues` | sim | sim | sim | sim | sim | sim | [x] |
| `/leilao` | sim | sim | sim | sim | sim | sim | [x] |
| `/leilao/admin` | sim | sim | sim | sim | sim | sim | [x] |
| `/loja` | sim | sim | sim | sim | sim | sim | [x] |
| `/loja/admin` | sim | sim | sim | sim | sim | sim | [x] |
| `/manager` | sim | sim | sim | sim | sim | sim | [x] |
| `/memoria` | sim | sim | sim | sim | sim | sim | [x] |
| `/memoria/admin` | sim | sim | sim | sim | sim | sim | [x] |
| `/mentoria` | sim | sim | sim | sim | sim | sim | [x] |
| `/minhas-missoes` | sim | sim | sim | sim | sim | sim | [x] |
| `/minhas-tarefas` | sim | sim | sim | sim | sim | sim | [x] |
| `/missoes/admin` | sim | sim | sim | sim | sim | sim | [x] |
| `/notificacoes` | sim | sim | sim | sim | sim | sim | [x] |
| `/pdi` | sim | sim | sim | sim | sim | sim | [x] |
| `/pergunta-do-dia` | sim | sim | sim | sim | sim | sim | [x] |
| `/pergunta-do-dia/admin` | sim | sim | sim | sim | sim | sim | [x] |
| `/planos-acao` | sim | sim | sim | sim | sim | sim | [x] |
| `/ponto` | sim | sim | sim | sim | sim | sim | [x] |
| `/previsoes` | sim | sim | sim | sim | sim | sim | [x] |
| `/previsoes/admin` | sim | sim | sim | sim | sim | sim | [x] |
| `/profile` | sim | sim | sim | sim | sim | sim | [x] |
| `/quest-builder` | sim | sim | sim | sim | sim | sim | [x] |
| `/quiz` | sim | sim | sim | sim | sim | sim | [x] |
| `/quiz/admin` | sim | sim | sim | sim | sim | sim | [x] |
| `/raspadinha` | sim | sim | sim | sim | sim | sim | [x] |
| `/relampago` | sim | sim | sim | sim | sim | sim | [x] |
| `/reports` | sim | sim | sim | sim | sim | sim | [x] |
| `/reset-password` | sim | sim | sim | sim | sim | sim | [x] |
| `/roleta` | sim | sim | sim | sim | sim | sim | [x] |
| `/roleta/admin` | sim | sim | sim | sim | sim | sim | [x] |
| `/security` | sim | sim | sim | sim | sim | sim | [x] |
| `/sequencia` | sim | sim | sim | sim | sim | sim | [x] |
| `/sequencia/admin` | sim | sim | sim | sim | sim | sim | [x] |
| `/surveys` | sim | sim | sim | sim | sim | sim | [x] |
| `/tabuleiro` | sim | sim | sim | sim | sim | sim | [x] |
| `/tabuleiro/admin` | sim | sim | sim | sim | sim | sim | [x] |
| `/torneios` | sim | sim | sim | sim | sim | sim | [x] |
| `/trails` | sim | sim | sim | sim | sim | sim | [x] |
| `/trails/:id` | sim | sim | sim | sim | sim | sim | [x] |
| `/verificar` | sim | sim | sim | sim | sim | sim | [x] |
| `/verificar/:code` | sim | sim | sim | sim | sim | sim | [x] |

**Componentes:** os 483 arquivos de `src/components` entraram na contagem automática da seção 3. Os 64 de `src/components/ui` e os 82 usados em 2 ou mais lugares foram conferidos um a um no código; "sem defeito próprio" quer dizer nada detectado na leitura, e não aprovação visual.

#### Biblioteca de interface

| Componente | Usado em | Variantes | O que falta | Auditado |
| --- | --- | --- | --- | --- |
| `src/components/ui/accordion.tsx` | 1 | - | sem defeito próprio | [x] |
| `src/components/ui/alert-dialog.tsx` | 21 | - | Espaço antes dos botões, variante destrutiva | [x] |
| `src/components/ui/alert.tsx` | 19 | 2 variantes | Só default e destructive; faltam success, warning, info | [x] |
| `src/components/ui/all-select-item.tsx` | 9 | - | sem defeito próprio | [x] |
| `src/components/ui/avatar.tsx` | 36 | - | eager é ignorado; 7 círculos de iniciais à mão | [x] |
| `src/components/ui/badge.tsx` | 253 | 9 variantes | Usa focus: em vez de focus-visible: | [x] |
| `src/components/ui/breadcrumb.tsx` | 1 | - | "More" em inglês | [x] |
| `src/components/ui/button.tsx` | 316 | 13 variantes, 8 tamanhos | Altura mínima 44 em todos os tamanhos; glow e premium sem uso; loading quase não adotado | [x] |
| `src/components/ui/calendar.tsx` | 4 | - | Dia 44 em célula 36; setas a 50% de opacidade | [x] |
| `src/components/ui/card.tsx` | 296 | 14 variantes, 4 tamanhos | 14 variantes, 5 sem uso; transition-all 500ms no padrão | [x] |
| `src/components/ui/chart.tsx` | 3 | - | sem defeito próprio | [x] |
| `src/components/ui/checkbox.tsx` | 9 | - | Hover, erro; 16px no desktop e 44x44 no celular | [x] |
| `src/components/ui/close-button.tsx` | 12 | - | ok (32px no desktop) | [x] |
| `src/components/ui/collapsible.tsx` | 9 | - | sem defeito próprio | [x] |
| `src/components/ui/command-trigger.tsx` | 2 | - | sem defeito próprio | [x] |
| `src/components/ui/command.tsx` | 3 | - | p-0 do modal sem efeito | [x] |
| `src/components/ui/daily-challenges.tsx` | 0 | - | ÓRFÃO: apagar | [x] |
| `src/components/ui/daily-login-bonus.tsx` | 2 | - | Animação contínua; cores hex no confete | [x] |
| `src/components/ui/dialog.tsx` | 89 | - | Recuo inferior, espaço após cabeçalho, prop de largura, bodyClassName | [x] |
| `src/components/ui/drawer.tsx` | 2 | - | Botão de fechar | [x] |
| `src/components/ui/dropdown-menu.tsx` | 9 | - | sem defeito próprio | [x] |
| `src/components/ui/empty-state.tsx` | 70 | - | EmptyStateCard sem uso; 48 frases soltas nas telas | [x] |
| `src/components/ui/error-state.tsx` | 12 | - | EmptyState tem variante "error" concorrente | [x] |
| `src/components/ui/form.tsx` | 2 | - | 2 importadores; demais formulários marcam erro à mão | [x] |
| `src/components/ui/gamified-toast.tsx` | 1 | - | Cores cruas da paleta; concorre com sonner | [x] |
| `src/components/ui/icon-button.tsx` | 4 | - | 4 importadores contra 118 Button size="icon" | [x] |
| `src/components/ui/input-otp.tsx` | 2 | - | sem defeito próprio | [x] |
| `src/components/ui/input.tsx` | 106 | - | Estado de erro | [x] |
| `src/components/ui/label.tsx` | 102 | - | sem defeito próprio | [x] |
| `src/components/ui/level-up-celebration.tsx` | 1 | - | z-index 9999 inline | [x] |
| `src/components/ui/loading-state.tsx` | 4 | - | 13 de 20 exportações sem uso; duplica skeleton | [x] |
| `src/components/ui/lucky-drop.tsx` | 1 | - | Animação contínua | [x] |
| `src/components/ui/micro-interactions.tsx` | 1 | - | 9 de 12 exportações sem uso | [x] |
| `src/components/ui/micro-quest-card.tsx` | 0 | - | ÓRFÃO: apagar | [x] |
| `src/components/ui/pagination.tsx` | 1 | - | Textos em inglês; 1 importador | [x] |
| `src/components/ui/popover.tsx` | 9 | - | sem defeito próprio | [x] |
| `src/components/ui/power-ups.tsx` | 1 | - | Branco/preto fixos; animação contínua | [x] |
| `src/components/ui/progress.tsx` | 87 | - | 35 barras à mão nas telas | [x] |
| `src/components/ui/radio-group.tsx` | 5 | - | Hover, erro; mesmo problema de tamanho | [x] |
| `src/components/ui/resizable.tsx` | 0 | - | ÓRFÃO (só teste e story): apagar | [x] |
| `src/components/ui/responsive-dialog.tsx` | 1 | - | 1 importador; modais comuns não usam | [x] |
| `src/components/ui/scroll-area.tsx` | 32 | - | sem defeito próprio | [x] |
| `src/components/ui/select.tsx` | 106 | - | Estado de erro; focus: em vez de focus-visible: | [x] |
| `src/components/ui/separator.tsx` | 4 | - | sem defeito próprio | [x] |
| `src/components/ui/sheet.tsx` | 2 | - | 2 telas; padrão w-3/4 | [x] |
| `src/components/ui/skeleton.tsx` | 195 | 7 variantes | SkeletonList com nome repetido em loading-state | [x] |
| `src/components/ui/skeletons/catalogo.tsx` | 1 | - | sem defeito próprio | [x] |
| `src/components/ui/skeletons/gamificacao.tsx` | 1 | - | sem defeito próprio | [x] |
| `src/components/ui/slider.tsx` | 7 | - | Hover; trilho bg-secondary (Progress usa bg-muted) | [x] |
| `src/components/ui/sonner.tsx` | 30 | - | ok (2 !important justificados pela biblioteca) | [x] |
| `src/components/ui/spinner.tsx` | 63 | 5 variantes, 5 tamanhos | Prop size nunca usada (85 usos por className) | [x] |
| `src/components/ui/states.ts` | 2 | - | sem defeito próprio | [x] |
| `src/components/ui/streak-tracker.tsx` | 3 | - | Animação contínua | [x] |
| `src/components/ui/switch.tsx` | 54 | - | Erro; vira círculo 44x44 no celular | [x] |
| `src/components/ui/table.tsx` | 23 | - | Cabeçalho fixo, alinhamento numérico (6 telas usam table à mão) | [x] |
| `src/components/ui/tabs.tsx` | 39 | - | sem defeito próprio | [x] |
| `src/components/ui/team-challenges.tsx` | 1 | - | 1 botão à mão | [x] |
| `src/components/ui/textarea.tsx` | 65 | - | Estado de erro | [x] |
| `src/components/ui/toast.tsx` | 0 | 2 variantes | ÓRFÃO: apagar | [x] |
| `src/components/ui/toaster.tsx` | 0 | - | ÓRFÃO: apagar | [x] |
| `src/components/ui/toggle-group.tsx` | 1 | - | sem defeito próprio | [x] |
| `src/components/ui/toggle.tsx` | 1 | 2 variantes, 3 tamanhos | Só 1 importador; telas refazem à mão | [x] |
| `src/components/ui/tooltip.tsx` | 20 | - | ok | [x] |
| `src/components/ui/weekly-goals-tracker.tsx` | 0 | - | ÓRFÃO: apagar | [x] |

#### Compartilhados fora da biblioteca

| Componente | Usado em | O que falta | Auditado |
| --- | --- | --- | --- |
| `src/components/SEOHead.tsx` | 48 | sem defeito próprio | [x] |
| `src/components/SectionErrorBoundary.tsx` | 34 | sem defeito próprio | [x] |
| `src/components/ConfirmDialog.tsx` | 34 | sem defeito próprio | [x] |
| `src/components/navigation/BackLink.tsx` | 26 | sem defeito próprio | [x] |
| `src/components/PageWrapper.tsx` | 17 | sem defeito próprio | [x] |
| `src/components/navigation/PageContainer.tsx` | 11 | sem defeito próprio | [x] |
| `src/components/UndoToast.tsx` | 7 | sem defeito próprio | [x] |
| `src/components/sidebar/menus.tsx` | 6 | sem defeito próprio | [x] |
| `src/components/bi/BIChartComponents.tsx` | 5 | sem defeito próprio | [x] |
| `src/components/rbac/ProtectedRoute.tsx` | 5 | sem defeito próprio | [x] |
| `src/components/sidebar/sidebarNavigation.tsx` | 5 | sem defeito próprio | [x] |
| `src/components/sidebar/LinkDeMenu.tsx` | 5 | sem defeito próprio | [x] |
| `src/components/accessibility/FocusTrap.tsx` | 4 | sem defeito próprio | [x] |
| `src/components/accessibility/AccessibilityProvider.tsx` | 4 | sem defeito próprio | [x] |
| `src/components/NotificationCenter.tsx` | 3 | sem defeito próprio | [x] |
| `src/components/GlobalSearch.tsx` | 3 | 1 botão à mão | [x] |
| `src/components/RankingBadge.tsx` | 3 | 1 animações contínuas | [x] |
| `src/components/navigation/IndicadorAtrasado.tsx` | 3 | sem defeito próprio | [x] |
| `src/components/navigation/AppShellSkeleton.tsx` | 3 | sem defeito próprio | [x] |
| `src/components/navigation/GlobalBreadcrumbs.tsx` | 3 | sem defeito próprio | [x] |
| `src/components/auction/AuctionCountdown.tsx` | 3 | sem defeito próprio | [x] |
| `src/components/engagement/diagnostics/AnonymityGuardNotice.tsx` | 3 | sem defeito próprio | [x] |
| `src/components/mobile/PullToRefresh.tsx` | 3 | 1 botão à mão | [x] |
| `src/components/mobile/MobilePageLayout.tsx` | 3 | sem defeito próprio | [x] |
| `src/components/mobile/MobileBottomNav.tsx` | 3 | 1 botão à mão | [x] |
| `src/components/dashboard/LazyWidget.tsx` | 3 | sem defeito próprio | [x] |
| `src/components/security/RateLimitRulesPanel.tsx` | 3 | sem defeito próprio | [x] |
| `src/components/security/PasskeysPanel.tsx` | 3 | sem defeito próprio | [x] |
| `src/components/security/ReauthProvider.tsx` | 3 | sem defeito próprio | [x] |
| `src/components/security/BlockedIPsPanel.tsx` | 3 | sem defeito próprio | [x] |
| `src/components/security/LoginAttemptsPanel.tsx` | 3 | sem defeito próprio | [x] |
| `src/components/ErrorBoundary.tsx` | 2 | sem defeito próprio | [x] |
| `src/components/CelebrationEffect.tsx` | 2 | z solto z-[100] | [x] |
| `src/components/MobileDrawer.tsx` | 2 | sem defeito próprio | [x] |
| `src/components/GlobalMessageProvider.tsx` | 2 | z solto z-[100] | [x] |
| `src/components/AppSidebar.tsx` | 2 | sem defeito próprio | [x] |
| `src/components/AnnouncementsBoard.tsx` | 2 | 1 botão à mão | [x] |
| `src/components/PulseSurveyWidget.tsx` | 2 | 1 botão à mão | [x] |
| `src/components/WeeklyPerformanceComparison.tsx` | 2 | sem defeito próprio | [x] |
| `src/components/StaggeredContainer.tsx` | 2 | sem defeito próprio | [x] |
| `src/components/LeagueCard.tsx` | 2 | 1 animações contínuas | [x] |
| `src/components/ComboIndicator.tsx` | 2 | 5 animações contínuas | [x] |
| `src/components/AvatarPreview.tsx` | 2 | 13 animações contínuas | [x] |
| `src/components/ThemeToggle.tsx` | 2 | sem defeito próprio | [x] |
| `src/components/ActivityReactions.tsx` | 2 | sem defeito próprio | [x] |
| `src/components/AICoachDialog.tsx` | 2 | 2 animações contínuas; input à mão | [x] |
| `src/components/ComboHistory.tsx` | 2 | sem defeito próprio | [x] |
| `src/components/PasswordStrengthIndicator.tsx` | 2 | sem defeito próprio | [x] |
| `src/components/ActivityComments.tsx` | 2 | 1 animações contínuas; 1 botão à mão | [x] |
| `src/components/admin/PasswordResetApprovalPanel.tsx` | 2 | sem defeito próprio | [x] |
| `src/components/admin/PDIAlertsPanel.tsx` | 2 | sem defeito próprio | [x] |
| `src/components/auth/TwoFactorSetup.tsx` | 2 | input à mão | [x] |
| `src/components/auth/TwoFactorVerify.tsx` | 2 | sem defeito próprio | [x] |
| `src/components/navigation/TopLoadingBar.tsx` | 2 | z solto z-[9999] | [x] |
| `src/components/navigation/PageTransition.tsx` | 2 | sem defeito próprio | [x] |
| `src/components/navigation/SinalDeCarregamento.tsx` | 2 | sem defeito próprio | [x] |
| `src/components/checkins/CheckinCard.tsx` | 2 | sem defeito próprio | [x] |
| `src/components/accessibility/AccessibilitySettings.tsx` | 2 | sem defeito próprio | [x] |
| `src/components/prediction/GoalBetCountdownBadge.tsx` | 2 | sem defeito próprio | [x] |
| `src/components/prediction/OddsHistoryChart.tsx` | 2 | sem defeito próprio | [x] |
| `src/components/prediction/GoalBetExposureAlert.tsx` | 2 | sem defeito próprio | [x] |
| `src/components/audit/AuditFilters.tsx` | 2 | sem defeito próprio | [x] |
| `src/components/search/SearchFilters.tsx` | 2 | sem defeito próprio | [x] |
| `src/components/shop-admin/PurchasesManager.tsx` | 2 | sem defeito próprio | [x] |
| `src/components/shop-admin/RewardFormDialog.tsx` | 2 | sem defeito próprio | [x] |
| `src/components/shop-admin/PromotionFormDialog.tsx` | 2 | sem defeito próprio | [x] |
| `src/components/shop-admin/RewardsManager.tsx` | 2 | sem defeito próprio | [x] |
| `src/components/shop-admin/PromotionsManager.tsx` | 2 | sem defeito próprio | [x] |
| `src/components/quiz/MillionaireQuiz.tsx` | 2 | sem defeito próprio | [x] |
| `src/components/notifications/BulkChannelActions.tsx` | 2 | sem defeito próprio | [x] |
| `src/components/rbac/RBACProvider.tsx` | 2 | sem defeito próprio | [x] |
| `src/components/push/PushDeviceList.tsx` | 2 | sem defeito próprio | [x] |
| `src/components/lms/ModuleViewer.tsx` | 2 | 1 animações contínuas; z solto z-[100] | [x] |
| `src/components/onboarding/OnboardingWidget.tsx` | 2 | sem defeito próprio | [x] |
| `src/components/mobile/GestureHandler.tsx` | 2 | sem defeito próprio | [x] |
| `src/components/mobile/MobileHidingHeader.tsx` | 2 | sem defeito próprio | [x] |
| `src/components/security/SecurityNotificationsToggle.tsx` | 2 | sem defeito próprio | [x] |
| `src/components/security/SecurityAlertsPanel.tsx` | 2 | sem defeito próprio | [x] |
| `src/components/security/PushOutboxHealthTrend.tsx` | 2 | sem defeito próprio | [x] |
| `src/components/security/PushOutboxHealthPanel.tsx` | 2 | sem defeito próprio | [x] |
| `src/components/security/SessionsPanel.tsx` | 2 | sem defeito próprio | [x] |
| `src/components/security/DevicesPanel.tsx` | 2 | sem defeito próprio | [x] |

#### Duplicatas

| Tipo | Componente padrão | Feito à mão |
| --- | --- | --- |
| Botão | Button (896 usos) | 44 `<button>` em 35 arquivos |
| Campo | Input | 5 campos de texto, 1 checkbox e 1 radio nativos, 1 seletor de cor; MobileInput sem uso |
| Modal | Dialog (99 usos) | ModuleViewer, MobileBottomNav (folha do menu) e TourSpotlight com role="dialog" próprio |
| Confirmação | ConfirmDialog (34 arquivos) | 24 AlertDialogContent montados à mão em 20 arquivos |
| Tabela | Table (22 arquivos) | 6 `<table>` |
| Card de estatística | nenhum | 16 definições locais, mais StatsGrid |
| Estado vazio | EmptyState (65 arquivos) | 48 frases centralizadas |
| Carregando | Skeleton, Spinner, LoadingState | 28 textos "Carregando"; 2 famílias de esqueleto e MobileSkeleton |
| Paginação | Pagination (1 arquivo) | UsersManager.tsx |
| Aviso (toast) | sonner | toast.tsx e toaster.tsx sem uso; gamified-toast e GlobalMessageProvider seguem próprios |
| Selo | Badge (244 arquivos) | 8 `<span>` arredondados com texto pequeno; ScoreBadge e RiskLevelBadge próprios |
| Avatar | Avatar (35 arquivos) | 7 círculos de iniciais: MobileDrawer, KudosRanking, AvatarPreview, ChurnPredictionPanel, DuelCard (2), CreateDuelDialog |
| Barra de progresso | Progress (70 arquivos) | 35 barras, 5 com role="progressbar" |
| Alerta | Alert (19 arquivos) | 2 Alert pintados de warning à mão e cerca de 20 caixas `div` coloridas |

### 10. Fora de escopo

Defeitos de funcionamento achados no caminho. Não viraram etapa e nada foi corrigido.

#### Graves

1. **Repetição sem fim de consultas.** `src/lib/syncEntreAbas.ts` (`publicarMudanca`) com `src/components/Providers.tsx`: a sincronização entre abas dispara novas buscas que disparam novas sincronizações. Em /loja, em 8 segundos, foram 16 pedidos com o canal desligado e 4.619 com ele ligado, em ambiente simulado com resposta instantânea. No servidor real o ritmo é menor, mas o ciclo é o mesmo: consome cota do banco e bateria do celular.
2. **Tela "Algo deu errado" por canal repetido.** `src/hooks/useNotifications.ts:104` usa um nome fixo de canal, e a tela o abre duas vezes (`src/pages/Notifications.tsx:40` e `src/components/notifications/ListaDeNotificacoes.tsx:29`; no celular, a barra inferior e o sino). O mesmo em `src/hooks/useLeagues.ts:43`. Visto em `/` e `/loja` a 375 px e em `/notificacoes` e `/leagues` a 1366 px, em ambiente simulado. Desde quando ocorre: NÃO VERIFICADO.

#### Demais

* `src/components/manager/AICopilotDashboard.tsx:88`, `:102`, `:128`: "Ver PDI", "Criar PDI" e "Plano de retenção" abrem uma aba que não existe no painel administrativo.
* `src/pages/AdminPanel.tsx:148` e `:275`: a aba de regras de penalidade existe, mas não tem botão; só abre digitando o endereço.
* `src/components/ComboIndicator.tsx:220`: sem combo no dia, a home mostra "+NaN ações para x1".
* `src/services/socialFeedService.ts:29`: "subiu para o nível ?!" quando o nível não vem no registro (visto com dado simulado).
* `src/pages/SocialFeed.tsx:123`: "XP ganho" conta publicações, não soma XP.
* `src/components/CelebrationsBanner.tsx:47`: três dos quatro tipos de celebração não têm cor nem ícone próprios.
* `src/components/achievements/AchievementGrid.tsx:270`: conquistas lendárias vão para o fim da lista.
* `src/components/FlashSalesBanner.tsx:150`: o percentual do selo pode não bater com o desconto em moedas.
* `src/services/boardTrailService.ts:154`: o aviso de erro mostra o nome interno da função.
* `src/pages/DepartmentWarPage.tsx:441`: "Sua contribuição" mostra a chave técnica da métrica.
* `src/pages/Leagues.tsx:145`: "manteve" aparece em vermelho, como se fosse rebaixamento.
* `src/components/attendance/AttendanceCharts.tsx:49`: o gráfico só mostra entradas entre 7h e 10h.
* `src/pages/CampaignTeamRanking.tsx:258`: "Rateio pago" pode aparecer sem a equipe ter batido a meta.
* `src/pages/ExecutiveDashboard.tsx:164`: metas do resumo estão fixas no código.
* `src/components/executive/ExecutiveMetricCard.tsx:84` e `src/pages/EngagementReports.tsx:269`: nomes errados para o leitor de tela.
* `src/components/analytics/FlowFunnelCard.tsx:80`: a mensagem de erro mostra o nome da tabela do banco.
* `src/pages/SecurityDigests.tsx:218`: a seta de tendência aponta para o lado contrário.
* `src/components/admin/telemetry/TelemetryCharts.tsx:142`: a cor da fatia depende da posição, e não da gravidade.
* `src/pages/WagerQuestionAdminPage.tsx:582`: botão dentro de botão.
* `src/components/board/BoardTileRow.tsx:104`, `:109`, `:124`: identificadores repetidos; o rótulo da 2ª casa leva ao campo da 1ª.
* `src/components/board/BoardStuckPlayersPanel.tsx:101`: "Desbloquear" age sobre todos sem perguntar.
* `src/pages/QuizAdmin.tsx:141`: busca sem resultado diz "Nenhuma pergunta ainda" e sugere importar, mas não há botão.
* `src/pages/PredictionAdminPage.tsx:165` e `src/components/auction/AuctionAuditTrail.tsx:86`: a trilha de auditoria não diz de qual item fala.
* `src/components/SEOHead.tsx:71`: 22 páginas repetem a marca no título compartilhado.
* `src/components/search/SearchResultsList.tsx:108`: texto com codificação quebrada.
* `src/pages/Checkins.tsx:181`: referência a um rótulo que não existe.
* `src/pages/LearningTrails.tsx:195`: sem nenhuma trilha, a tela culpa o filtro.
* `src/components/ui/avatar.tsx:34`: opção de carregar a imagem na hora é ignorada.
* `/verificar`: a barra inferior do app aparece para visitante no celular (origem não localizada).

### 11. Não verificado

* **Nada foi visto com login real nem com dados reais.** Não havia credencial de teste. As telas são as de produção, com respostas simuladas no navegador.
* Nota de velocidade, leitor de tela real, navegação completa só por teclado e falha de rede provocada.
* Cenário "lista com 1 item": não capturado. Foram capturados normal, vazio e extremo.
* 1920 px no tema escuro, vazio em 375 px e a página 404.
* Home: o conteúdo abaixo da dobra foi visto com uma correção temporária só no navegador, porque hoje a primeira tela fica vazia. Vale repetir depois de E001.
* Janelas de kudos, mentoria e confirmação de resgate (todos os prêmios simulados estavam esgotados); caixas de confirmação e calendário abertos.
* Partidas em andamento em /relampago, /memoria e /quiz; mercado aberto em /previsoes; abas internas do álbum e abas Power-Ups e Histórico da loja.
* Abas Pedidos e Promoções de /loja/admin, abas internas dos painéis além da primeira, `/admin/runbook/:type` com conteúdo.
* `/campanhas/:id` sem dados: a captura parou no carregamento.
* /memoria/admin em 375 px com texto extremo: só o esqueleto.
* As mudanças propostas não foram aplicadas nem testadas. As 18 etapas marcadas NÃO VERIFICADO VISUALMENTE vêm só do código.

### 12. Método

* As telas foram abertas no pacote publicado em produção, com um navegador automático e respostas simuladas a partir dos tipos do banco. Foram 8 varreduras de 92 rotas, sem nenhum pedido chegando ao banco real nas varreduras usadas aqui. Numa versão inicial do simulador, alguns pedidos de leitura saíram com credencial falsa e foram recusados (401); nada foi lido nem gravado.
* Medidas (tamanho, contraste, corte, altura, alvo) saem do navegador, não de estimativa. O contraste segue a fórmula WCAG.
* Nove revisores independentes: 6 por grupo de telas, com as imagens abertas, e 3 por tema. 297 achados, 32 repetidos fundidos.
* Toda evidência `arquivo:linha` foi conferida por programa, e cada comando de aceite foi executado e ainda acusa o defeito.
* Contagens marcadas "cerca de" vêm de varredura automática e podem ter falso positivo.


---

## PADRÃO-ALVO — Task Gifts

> Fase 3. Decidido a partir do que já predomina no código (menor mudança para chegar à consistência).
> As contagens vêm do inventário de 2026-12-23 (1.044 arquivos de `src/`, sem testes, stories e tipos gerados), no commit `b0c7532`.
> Substitui os degraus de título de `docs/ux/escala-tipografica.md` (30–36 px) quando a etapa correspondente do plano for executada; até lá, aquele documento e o teste `src/test/escalaTipografica.test.ts` continuam valendo.

### 1. O que é regra comum e o que é só deste sistema

| Regra comum (serve para os outros sistemas) | Próprio do Task Gifts (não muda) |
| --- | --- |
| Escala de texto, espaço, raio, sombra, camada, movimento | Laranja de marca `--primary` 24 95% 34% e `--primary-vivid` 24 95% 52% |
| Alturas de controle, densidade de tabela, largura de página | Fontes Plus Jakarta Sans (interface) e Outfit (títulos) |
| Estados obrigatórios, contraste, alvo de toque | Tema escuro como padrão, tema claro e alto contraste |
| Formatos pt-BR | Medalhas ouro/prata/bronze, moedas, XP, sequência, kudos |
| Um termo por conceito | Vocabulário de `docs/agentes/regras-dominio.md` |

Duas camadas de token: **primitivo** (número em `src/index.css`) → **semântico** (nome em `tailwind.config.ts`). Camada de componente só onde já existe (`button.tsx`, `card.tsx`, `badge.tsx`, `toast.tsx`).

### 2. Texto — 8 papéis

| Papel | Classe | Tamanho / linha | Peso | Tracking | Família | Onde |
| --- | --- | --- | --- | --- | --- | --- |
| Título de página | `text-titulo` | 24 / 32 px | 700 | -0,02em | Outfit | `h1` do `PageShell` |
| Título de seção | `text-secao` | 18 / 24 px | 600 | -0,01em | Outfit | `h2` de bloco |
| Título de card | `text-bloco` | 16 / 24 px | 600 | 0 | Outfit | `CardTitle`, `h3` |
| Corpo | `text-corpo` | 14 / 20 px | 400 (ênfase 600) | 0 | Plus Jakarta | texto, célula, botão, campo no desktop |
| Apoio | `text-caption` (já existe) | 12 / 18 px | 500 | 0 | Plus Jakarta | metadado, rótulo, selo |
| Métrica | `text-metrica` | 28 / 32 px | 700 | -0,02em | Outfit, `tabular-nums` | número de destaque |
| Leitura | `text-leitura` | 16 / 26 px | 400 | 0 | Plus Jakarta | aula, comunicado, vitrine; campo no celular |
| Vitrine | `text-vitrine` | 36 / 40 px | 700 | -0,02em | Outfit | só login, cadastro, 404 e celebração |

Regras:

1. Em tela de trabalho os tamanhos são fixos: nada de `md:text-*` maior que a base.
2. Nada abaixo de 12 px. Teto de tela de trabalho: 28 px em texto, 32 px em número.
3. `uppercase` só em rótulo de até 2 palavras, 12 px, com `tracking-wide`. `italic` não é usado em interface.
4. Pesos: 400, 500, 600 e 700. `font-black` e `font-extrabold` saem.
5. Todo tamanho novo entra em `extendTailwindMerge` (`src/lib/utils.ts:11`), senão o `cn()` apaga a cor do texto.
6. Emoji decorativo segue o tamanho do ícone do contexto (20 ou 24 px), não o do título.

### 3. Cor

As cores de marca não mudam. O que muda é **qual** token cada uso aponta, porque o mesmo laranja serve de fundo de botão e de texto, e como texto no tema escuro não passa.

| Token novo | Claro | Escuro | Por quê |
| --- | --- | --- | --- |
| `--primary-text` → `text-primary` | 24 95% 34% (igual) | 24 90% 53% (o `--link` atual) | laranja como texto no escuro dá 3,09:1 no card; com o novo valor dá 6,26:1 |
| `--destructive-text` → `text-destructive` | 0 70% 45% (igual) | 0 85% 68% | hoje 2,81:1 no card escuro; passa a 5,45:1 ou mais |
| `--secondary-text` → `text-secondary` | 215 90% 42% (igual) | 210 100% 60% | hoje 3,98:1; passa a ≥ 5,57:1 |
| `--success` (só claro) | 150 70% 27% | igual | hoje 4,25:1 sobre o próprio fundo suave |
| `info` (`bg-info`, `text-info`, `border-info`) | alias de `secondary` / `secondary-text` | alias | `text-info` já é usado e não existe |
| `sidebar`, `sidebar-border`, `sidebar-foreground`, `sidebar-accent` | alias de `card`, `border`, `foreground`, `muted` | alias iguais | 20 usos em 5 arquivos de classes que não existem: o menu está sem fundo |
| `--xp` | 215 90% 42% | 210 100% 60% | já é usado (14×) e nunca foi declarado: a barra de XP fica invisível |
| `--coins` | 38 92% 28% | 45 100% 62% | já é usado (9×) e nunca foi declarado |
| `--streak` | 24 95% 34% | 24 90% 53% | já é usado (11×) e nunca foi declarado |
| `--silver` / `--bronze` | 220 12% 40% / 25 60% 35% | 220 15% 75% / 28 65% 62% | já são usados (14×) e nunca foram declarados |
| `--elevated` | alias de `card` | alias de `popover` | já é usado no `Card` e nunca foi declarado |

Regras: só token semântico em tela; uma cor de ação primária (`primary`); estado = cor + ícone ou texto; texto ≥ 4,5:1; texto grande, ícone e borda de controle ≥ 3:1; texto nunca some por opacidade (`opacity-*` em texto sai, troca por `text-muted-foreground`). Texto sobre foto ou degradê usa `text-on-media`. Gráfico usa `chart-1` a `chart-5`.

Paleta crua → token: `blue`, `sky`, `cyan`, `indigo` → `info`; `purple`, `violet`, `pink`, `fuchsia` → `accent`; `green`, `emerald`, `teal`, `lime` → `success`; `yellow`, `amber` → `warning` / `warning-strong`; `orange` → `primary`; `red`, `rose` → `destructive`; `slate`, `gray`, `zinc` → `muted` / `muted-foreground` / `border`; `white`/`black` em superfície → `card` / `border` / `foreground`.

### 4. Espaço

Grade de 4 px: **4, 8, 12, 16, 24, 32, 48, 64** (`1, 2, 3, 4, 6, 8, 12, 16`). `0.5` (2 px) fica só dentro de selo.

| Uso | Valor |
| --- | --- |
| Lateral da página | 16 px no celular, 24 px a partir de `md`, 32 px a partir de `xl` |
| Entre seções da página | 24 px |
| Dentro de card | 16 px no celular, 24 px a partir de `md`; card compacto 16 px sempre |
| Entre cards | 16 px |
| Entre campos de formulário | 16 px; rótulo → campo 8 px |
| Ícone → texto | 8 px |

### 5. Forma

| Tema | Alvo | Observação |
| --- | --- | --- |
| Raio | `rounded-sm` 8 px (item interno, aba) · `rounded-md` 12 px (campo, botão) · `rounded-lg` 16 px (card, modal, painel) · `rounded-full` | hoje os degraus dão 9,6 / 11,6 / 13,6 / 17,6 / 21,6 / 25,6 px |
| Sombra | `shadow-sm` (card) · `shadow-md` (menu, popover) · `shadow-lg` (modal) | brilho (`glow`) só em celebração |
| Borda | 1 px em `border-border`; campo e botão contornado em `border-input` | `border-2` só para item selecionado |
| Camada | `z-base` 0 · `z-raised` 10 · `z-sticky` 20 · `z-nav` 40 · `z-overlay` 50 · `z-toast` 60 · `z-skip` 70 | hoje vai de 0 a 9999 |

### 6. Controles

| Controle | Altura no mouse | Altura no toque | Texto |
| --- | --- | --- | --- |
| Botão e campo padrão | 40 px | 44 px | 14 px / 600 no botão, 14 px no campo (16 px no celular) |
| Botão pequeno (linha de tabela, barra de filtro) | 32 px | 44 px | 12 px |
| Botão grande (só vitrine) | 48 px | 48 px | 16 px |
| Botão de ícone | 40 px (32 px na linha de tabela) | 44 px | ícone 16–20 px |

Lateral do botão padrão 16 px. Campo e botão na mesma linha têm a mesma altura. Um botão primário por tela. Ícone ao lado de texto: 16 px (20 px em título); ícone solto até 24 px. Foco: anel de 2 px + afastamento de 2 px, sempre.

### 7. Layout

| Tema | Alvo |
| --- | --- |
| Largura da página | `padrao` 1280 px · `leitura` 768 px (texto e formulário de uma coluna) · `larga` 1536 px (painel e tabela com 8 ou mais colunas). Sempre via `PageContainer` (`src/components/navigation/PageContainer.tsx`) |
| Cabeçalho de página | até 96 px em 1366×768: trilha 12 px, título 24 px, subtítulo 14 px; sem a faixa vazia de 64 px acima |
| Menu lateral | 256 px aberto, 72 px recolhido |
| Modal | 400 px confirmação · 512 px formulário · 768 px conteúdo com tabela; nunca maior que o conteúdo pede |
| Primeiro dado útil | até 280 px do topo em 1366×768 |
| Fileira de cards | mesma altura (`h-full` no card, `items-stretch` na grade) |

### 8. Tabela

Cabeçalho de 40 px fixo, linha de 44 px (célula `px-4 py-2`), texto à esquerda, número à direita com `tabular-nums`, texto longo com `truncate` + `title`, linha inteira de "nenhum resultado" com a próxima ação, uma paginação só (`src/components/ui`). Em 1366×768, ao menos 8 linhas.

### 9. Formulário, retorno e movimento

* Rótulo sempre visível, erro abaixo do campo dizendo como corrigir, obrigatório com `*`.
* Toda busca de dados tem carregando (esqueleto do tamanho final), vazio (o que fazer em seguida) e erro (tentar de novo).
* Toda ação confirma sucesso ou falha; ação destrutiva cita o item no diálogo.
* Movimento: 150 ms (toque e cor), 200 ms (menu, aba), 250 ms (modal, página). Curva única `ease-smooth`. Animação infinita só em carregamento. Tudo para com `prefers-reduced-motion`.

### 10. Texto de interface

* pt-BR com acento; capitalização de frase ("Nova missão", não "Nova Missão" nem "NOVA MISSÃO").
* Verbo no botão ("Salvar", "Enviar kudos"); erro diz o que houve e o que fazer.
* `dd/mm/aaaa`, `1.234,56`, `R$ 1.234,56`, hora `14:30`.

| Hoje na tela | Alvo |
| --- | --- |
| Streak, Day streak | Sequência |
| Quest, Quests | Missão, Missões |
| Protocolo, diretriz, operativo, terminal, patente | Trilha, meta, colaborador, painel, nível |
| Elite member, Global rank, Power XP | Membro, Posição geral, XP |
| Dashboard | Início (menu e trilha) |
| Check-in / Check-out (ponto) | Entrada / Saída |

### 11. Trabalho × vitrine

**Vitrine:** `/auth`, `/forgot-password`, `/reset-password`, `/verificar`, `/verificar/:code`, a página 404 e as telas cheias de celebração. **Todas as outras rotas são tela de trabalho**, inclusive loja, ligas e conquistas: são jogo, mas usadas todo dia.

### 12. Migração — valor atual → token

| Hoje | Usos | Vira |
| --- | --- | --- |
| `text-4xl`, `text-5xl`, `text-6xl`, `text-7xl`, `text-8xl` em número | 42 | `text-metrica` |
| `text-3xl` em título / em número | 93 | `text-titulo` / `text-metrica` |
| `text-2xl` em título / em número | 201 | `text-titulo` / `text-metrica` |
| `text-xl` | 85 | `text-secao` |
| `text-lg` | 237 | `text-secao` em `h2`, `text-bloco` em card |
| `text-base` | 167 | `text-bloco` em título, `text-leitura` em leitura |
| `text-sm` | 1.282 | equivalente a `text-corpo` (14/20): fica, sem troca em massa |
| `text-xs`, `text-2xs`, `caption-xs`, `label` | 1.248 | `text-caption` |
| `font-black`, `font-extrabold` | 331 | `font-bold` em número e título, `font-semibold` no resto |
| `tracking-widest`, `tracking-[0.15em…0.4em]` | 199 | `tracking-wide` |
| `tracking-tighter` | 56 | sai (o papel já traz o tracking) |
| `rounded`, `rounded-sm` | 101 | `rounded-sm` |
| `rounded-md` | 62 | `rounded-md` |
| `rounded-lg`, `xl`, `2xl`, `3xl`, `[1.25rem…2.5rem]` | 1.066 | `rounded-lg` |
| `shadow-xl`, `shadow-2xl`, `shadow-3xl`, `shadow-[…]`, `shadow-inner` | 49 + 25 + arbitrárias | `shadow-lg` só em modal; no card, `shadow-sm` |
| `shadow-glow-sm`, `shadow-glow` | 29 | sai (classe inexistente, não faz nada) |
| `p-10`, `p-12`, `py-10`, `py-12` | 40 + 17 + 16 | `p-8`, `py-8` |
| `p-5`, `space-y-5`, `p-2.5`, `gap-2.5`, `mr-1.5` | fora da escala | `p-4` ou `p-6`; `space-y-4`; `p-2`; `gap-2` |
| `z-50` em cabeçalho / `z-[95…9999]` | 32 / 14 | `z-nav`, `z-overlay`, `z-toast`, `z-skip` |
| `duration-300`, `500`, `700`, `1000` | 79 | `duration-200` (250 em modal) |
| `#hex` e `rgba()` em tela | 285 + 132 | token semântico ou `chart-*` |

Piso de aceite de qualquer tela: nenhum espaço vazio, nenhuma quebra e nenhum elemento fora de proporção em 375, 1366 e 1920 px, com lista vazia, 1 item e centenas, nome de 80 caracteres e valor de 9 dígitos.

---

## PLANO DE 150 ETAPAS — refinamento de design do Task Gifts

> Base: commit `b0c7532` (produção em 23/12/2026). 297 achados registrados, 32 repetidos foram fundidos, sobram 265: **150 viram etapas** e 115 ficam no backlog. O padrão citado (tokens e medidas) está em `PADRAO-ALVO.md`; os números e o porquê, em `AUDITORIA.md`.

### Como executar

1. Uma etapa = uma branch = uma PR. Siga a ordem dos números; só pule uma etapa se a linha "Depende de" permitir.
2. As linhas citadas foram conferidas na `main` `08dea1f`. Se o arquivo mudou, localize pelo trecho descrito em Problema e Mudança.
3. Quando o Aceite traz um comando, ele foi rodado em 23/12/2026 e ainda acusa o defeito; depois da mudança tem de dar o resultado escrito. Rode na raiz do repositório. Nas demais etapas o Aceite é uma medida na tela.
4. Antes de abrir a PR, confira a tela em 375, 1366 e 1920 px, nos temas claro e escuro.
5. Ao mergear, troque `[ ]` por `[x]` na linha Status, com o link da PR.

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

### Índice por onda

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

### As 15 primeiras, se só der para fazer 15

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

### Onda 1 — Quebras de design

#### E001 — Devolver o conteúdo da home para o lado do menu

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
* Status: [ ]

#### E002 — Remover o texto escuro que o selo padrão impõe no tema escuro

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
* Status: [ ]

#### E003 — Devolver os textos invisíveis da tela de Metas no tema claro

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
* Status: [ ]

#### E004 — Tornar visível o texto branco da tela de Conquistas no tema claro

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
* Status: [ ]

#### E005 — Tornar visível o saldo de moedas da loja no tema claro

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
* Status: [ ]

#### E006 — Mostrar o botão "Jogar Show do milhão" e os marcadores da lista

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
* Status: [ ]

#### E007 — Mostrar mensagem em Pesquisas quando não há nenhuma pendente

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
* Status: [ ]

#### E008 — Alinhar à esquerda a barra de abas quando ela não cabe na tela (Painel administrativo)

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
* Status: [ ]

#### E009 — Devolver a forma do interruptor, da caixa de seleção e do controle deslizante no toque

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
* Status: [ ]

#### E010 — Dar fundo sólido ao aviso global de erro, sucesso e alerta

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
* Status: [ ]

#### E011 — Corrigir texto branco sobre fundo de estado a 10%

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
* Status: [ ]

#### E012 — Devolver o respiro interno do modal: 24px embaixo e 16px entre título e conteúdo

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
* Status: [ ]

#### E013 — Dar respiro e variante destrutiva à caixa de confirmação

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
* Status: [ ]

#### E014 — Criar controle de recuo no Dialog e corrigir os 5 modais que pedem p-0 ou p-8 sem efeito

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
* Status: [ ]

#### E015 — Fazer a pergunta "Sair e retomar depois?" aparecer na frente da aula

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
* Status: [ ]

#### E016 — Impedir que o subtítulo estoure o cabeçalho no celular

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
* Status: [ ]

#### E017 — Impedir que a área de rolagem corte o conteúdo na direita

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
* Status: [ ]

#### E018 — Fazer o cabeçalho da home caber em 1366 e em 375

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
* Status: [ ]

#### E019 — Tornar legível a faixa de evento da home no tema claro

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
* Status: [ ]

#### E020 — Corrigir o ranking por departamento sobreposto na home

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
* Status: [ ]

#### E021 — Corrigir o ranking da equipe sobreposto na home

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
* Status: [ ]

#### E022 — Fazer o card da liga caber na coluna da home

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
* Status: [ ]

#### E023 — Corrigir os quatro cards de números da home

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
* Status: [ ]

#### E024 — Ajustar os blocos em dupla da home (missões e metas)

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
* Status: [ ]

#### E025 — Corrigir o botão espremido do bloco de avatar no celular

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
* Status: [ ]

#### E026 — Tornar legível a janela "Nova meta" no tema claro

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
* Status: [ ]

#### E027 — Conter o prêmio e o nome inteiro dentro do card de meta

* Onda: 1 Quebras de design
* Tipo: Correção
* Problema: O prêmio "+15000 XP | +15000 TOKENS" sai do quadro (11 px cortados em 375 px, 62 px com número grande) e o nome da meta é cortado em "CAMPANHA DE N…" porque divide a linha com o selo de prioridade.
* Usuário percebe: O nome da meta e o prêmio aparecem inteiros.
* Evidência: `src/components/goals/GoalCard.tsx:105`, `src/components/goals/GoalCard.tsx:115`, `src/components/goals/GoalCard.tsx:153`, `src/components/goals/GoalCard.tsx:167`
* Mudança: GoalCard.tsx:115: `truncate` → `line-clamp-2 break-words` com `title={goal.title}`; mover o selo de prioridade para a linha da situação (:107), deixando o título com a largura toda; :153 `grid grid-cols-2 gap-4` → `grid grid-cols-1 gap-3 xl:grid-cols-2`; a coluna de texto do prêmio recebe `min-w-0` e a linha do valor `flex-wrap`; números com `toLocaleString("pt-BR")`.
* Arquivos: src/components/goals/GoalCard.tsx
* Aceite: `rg -N 'tracking-tighter truncate|<div className="grid grid-cols-2 gap-4">' src/components/goals/GoalCard.tsx | wc -l` retorna 0 (hoje: 3); em 375 e 1366 px nenhum texto do prêmio ultrapassa a borda do quadro
* Impacto: A · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

#### E028 — Reorganizar o card de oferta relâmpago no celular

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
* Status: [ ]

#### E029 — Dar contraste aos selos de desconto, estoque e raridade da loja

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
* Status: [ ]

#### E030 — Impedir que quiz e pergunta do dia passem da largura do celular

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
* Status: [ ]

#### E031 — Separar os rótulos dos prêmios na roleta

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
* Status: [ ]

#### E032 — Escrever "Raspe aqui" na superfície da raspadinha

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
* Status: [ ]

#### E033 — Tornar legível a carta Épica do álbum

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
* Status: [ ]

#### E034 — Conter as palavras nas casas do bingo no celular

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
* Status: [ ]

#### E035 — Impedir que textos longos dos duelos saiam do card e corrigir o contraste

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
* Status: [ ]

#### E036 — Corrigir cortes e sobreposição no detalhe do evento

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
* Status: [ ]

#### E037 — Organizar o conteúdo das casas do tabuleiro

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
* Status: [ ]

#### E038 — Impedir que o detalhe da trilha saia da tela no celular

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
* Status: [ ]

#### E039 — Mostrar o placar e a escada de divisões inteiros no celular em Ligas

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
* Status: [ ]

#### E040 — Corrigir textos apagados e selo invisível em Ligas no tema claro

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
* Status: [ ]

#### E041 — Acomodar a barra de filtros de Trilhas sem cobrir o mapa de carreira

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
* Status: [ ]

#### E042 — Recolocar na tela a seta do calendário e os números da sequência do ponto no celular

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
* Status: [ ]

#### E043 — Conter textos longos em Minhas missões, PDI, Mentoria, Clima e Feedback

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
* Status: [ ]

#### E044 — Fazer gráficos e números de Estatísticas caberem no card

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
* Status: [ ]

#### E045 — Corrigir os textos com código \u00e3 que aparecem crus na criação de missão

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
* Status: [ ]

#### E046 — Recuperar as letras perdidas no leitor de módulo da trilha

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
* Status: [ ]

#### E047 — Corrigir o recibo do resgate na Loja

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
* Status: [ ]

#### E048 — Dar coluna mínima às grades que estouram a tela no celular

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
* Status: [ ]

#### E049 — Limitar a lista de nomes do alerta “Atenção necessária” no painel do gestor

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
* Status: [ ]

#### E050 — Mostrar as abas escondidas do painel do gestor no celular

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
* Status: [ ]

#### E051 — Corrigir os selos de ação apagados nos logs de auditoria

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
* Status: [ ]

#### E052 — Corrigir o cabeçalho e as abas do dashboard executivo no celular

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
* Status: [ ]

#### E053 — Alargar os seletores de período e soltar o botão Exportar nos painéis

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
* Status: [ ]

#### E054 — Corrigir contadores e cabeçalho da Central de segurança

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
* Status: [ ]

#### E055 — Tornar legíveis os textos apagados, a pesquisa escolhida e as medalhas do ranking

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
* Status: [ ]

#### E056 — Trazer de volta para a tela os botões Duplicar e Excluir das recompensas no celular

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
* Status: [ ]

#### E057 — Deixar legíveis os selos de estado do quiz, dos pedidos e das promoções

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
* Status: [ ]

#### E058 — Fazer o cartão de missão caber no celular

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
* Status: [ ]

#### E059 — Dar largura ao texto das linhas de perguntas do quiz e de atributos no celular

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
* Status: [ ]

#### E060 — Deixar visível o ícone de calendário dos campos de data no tema escuro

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
* Status: [ ]

#### E061 — Tornar legível a mensagem de resposta de cada entrega no detalhe da assinatura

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
* Status: [ ]

#### E062 — Deixar o cabeçalho das telas técnicas quebrar linha no celular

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
* Status: [ ]

### Onda 2 — Fundação

#### E063 — Criar os 8 papéis de texto como token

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
* Status: [ ]

#### E064 — Alinhar os títulos sem classe (h1, h2, h3) à escala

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
* Status: [ ]

#### E065 — Clarear o laranja quando ele é texto no tema escuro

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
* Status: [ ]

#### E066 — Clarear o vermelho de erro quando ele é texto no tema escuro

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
* Status: [ ]

#### E067 — Clarear o azul secundário quando ele é texto no tema escuro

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
* Status: [ ]

#### E068 — Escurecer o verde de sucesso no tema claro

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
* Status: [ ]

#### E069 — Declarar as cores de XP, moedas e sequência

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
* Status: [ ]

#### E070 — Declarar as cores de prata e bronze do ranking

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
* Status: [ ]

#### E071 — Declarar as cores do menu lateral e do cartão elevado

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
* Status: [ ]

#### E072 — Criar a cor semântica de informação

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
* Status: [ ]

#### E073 — Criar a largura "larga" e a margem lateral padrão da página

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
* Status: [ ]

#### E074 — Reduzir os cantos arredondados a 4 medidas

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
* Status: [ ]

#### E075 — Reduzir as sombras a 3 níveis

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
* Status: [ ]

#### E076 — Dar nome às camadas de sobreposição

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
* Status: [ ]

### Onda 3 — Fontes e proporções globais

#### E077 — Reduzir a altura do cabeçalho das páginas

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
* Status: [ ]

#### E078 — Dar margem lateral às telas que encostam nas bordas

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
* Status: [ ]

#### E079 — Trocar o peso ultra-negrito por negrito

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
* Status: [ ]

#### E080 — Reduzir o espaçamento exagerado entre letras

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
* Status: [ ]

#### E081 — Carregar só os pesos de fonte usados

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
* Status: [ ]

#### E082 — Colocar as ações do cabeçalho na linha do título no celular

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
* Status: [ ]

### Onda 4 — Componentes base

#### E083 — Padronizar a altura dos botões em 40 e 32 px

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
* Status: [ ]

#### E084 — Reduzir o título padrão dos cards a 16 px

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
* Status: [ ]

#### E085 — Deixar a tabela base mais densa e com cabeçalho fixo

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
* Status: [ ]

#### E086 — Usar as variantes prontas do selo de estado em vez de cor escrita à mão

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
* Status: [ ]

#### E087 — Tirar o texto escuro sobre laranja dos demais botões e ícones no tema escuro

* Onda: 4 Componentes base
* Tipo: Correção
* Problema: `dark:text-background` põe texto quase preto sobre o laranja: 3,31:1 em selos de 12 px.
* Usuário percebe: "Pontual", contadores e botões laranja ficam legíveis no tema escuro.
* Evidência: `src/components/FloatingActionButton.tsx:21`, `src/components/onboarding/TourLauncher.tsx:71` (20 usos em 19 arquivos, fora o selo base)
* Mudança: remover `dark:text-background`; vale o `text-primary-foreground` (branco, 5,89:1)
* Arquivos: padrão de busca `dark:text-background` em src/
* Aceite: `grep -rn 'dark:text-background' src --include=*.tsx | wc -l` retorna 0
* Impacto: A · Esforço: P · Risco: B
* Depende de: E002
* Status: [ ]

#### E088 — Dar estado de erro visível aos campos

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
* Status: [ ]

#### E089 — Ajustar o tamanho dos dias do calendário para não invadirem a linha de baixo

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
* Status: [ ]

#### E090 — Reduzir as larguras de modal a três: 400, 512 e 768px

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
* Status: [ ]

#### E091 — Traduzir a Pagination e usá-la na lista de usuários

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
* Status: [ ]

#### E092 — Criar um cartão de indicador único e aposentar as 16 cópias

* Onda: 4 Componentes base
* Tipo: Padronização
* Problema: Existem 16 componentes de número com rótulo definidos em arquivos separados, com valor em 18, 20, 24 ou 30px e recuo de 8 a 24px.
* Usuário percebe: Os números de destaque têm o mesmo tamanho e desenho em todos os painéis.
* Evidência: `src/components/bi/BIChartComponents.tsx:16`, `src/components/manager/ManagerComponents.tsx:30`, `src/components/engagement/EngagementCharts.tsx:12`, `src/components/executive/ExecutiveMetricCard.tsx:21`, `src/components/luckywheel/LuckyWheelPayoutPanel.tsx:47`, `src/components/boss/BossExecutiveSummaryCard.tsx:246` (16 definições: Metric 3, Stat 3, Kpi 3, StatCard 2, MetricCard 2, KPICard, MiniStat e StatBox; TrailStatsCards e TelemetryStatsCards trazem mais 2 embutidas)
* Mudança: Criar ui/stat-card.tsx: `Card p-4`, ícone 16px em `bg-primary/10 rounded-sm p-2`, valor `text-metrica tabular-nums`, rótulo `text-caption text-muted-foreground`, `trend`, `progress` e `loading` opcionais. Trocar as definições locais; o StatsGrid da Home fica fora deste passo.
* Arquivos: ui/stat-card.tsx (novo) e os arquivos do comando
* Aceite: `rg -N --no-filename '(const|function) (KPICard|StatCard|MetricCard|Metric|Stat|Kpi|MiniStat|StatBox)\b' src/components src/pages -g '!**/ui/**' -g '!*.test.tsx' -g '!**/StatsGrid.tsx' | wc -l` retorna 0 (hoje 16). Em 1366 px o valor mede 28/32 em /bi, /manager e /executivo.
* Impacto: A · Esforço: G · Risco: M
* Depende de: E063
* Status: [ ]

### Onda 5 — Telas das tarefas frequentes

#### E093 — Fazer a primeira tarefa aparecer mais cedo e a data ficar em uma linha só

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
* Status: [ ]

#### E094 — Encurtar os cards de Minhas missões e destacar a próxima etapa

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
* Status: [ ]

#### E095 — Reduzir o calendário do ponto ao tamanho do que ele mostra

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
* Status: [ ]

#### E096 — Subir a lista de metas para a primeira tela e acalmar a tipografia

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
* Status: [ ]

#### E097 — Dar ao placar da liga o espaço que hoje vai para enfeites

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
* Status: [ ]

#### E098 — Trazer as trilhas para o começo da página e fechar o vão do mapa de carreira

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
* Status: [ ]

#### E099 — Reduzir o topo do detalhe da trilha para o módulo aparecer na primeira tela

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
* Status: [ ]

#### E100 — Compactar a faixa de saldo e os controles do topo da loja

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
* Status: [ ]

#### E101 — Mostrar as ofertas relâmpago em grade para o catálogo aparecer antes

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
* Status: [ ]

#### E102 — Ajustar altura dos jogos e mostrar o título na tela de quiz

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
* Status: [ ]

#### E103 — Dar prioridade à pergunta e completar a coluna da pergunta do dia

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
* Status: [ ]

#### E104 — Reduzir números e enfeites gigantes da coluna direita da home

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
* Status: [ ]

#### E105 — Reduzir a pilha de celebrações no topo da home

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
* Status: [ ]

#### E106 — Mostrar o título do feed e subir a primeira publicação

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
* Status: [ ]

#### E107 — Dar hierarquia à lista de notificações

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
* Status: [ ]

#### E108 — Evitar a rolagem interna nos cartões de alerta do painel do gestor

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
* Status: [ ]

#### E109 — Mostrar mais linhas na tabela de auditoria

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
* Status: [ ]

#### E110 — Ajustar a lista de recompensas da loja: vazio com ação, preço formatado e cores do tema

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
* Status: [ ]

#### E111 — Usar a largura toda na lista de missões e mostrar mais missões por tela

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
* Status: [ ]

### Onda 6 — Demais telas

#### E112 — Deixar o mural de comunicados usar a tela toda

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
* Status: [ ]

#### E113 — Aproximar as conquistas do topo e reduzir enfeites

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
* Status: [ ]

#### E114 — Trazer o placar e o ranking para cima em guerra e chefão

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
* Status: [ ]

#### E115 — Acabar com a coluna vazia e com a lista sem fim em Perguntas do dia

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
* Status: [ ]

#### E116 — Padronizar o topo e as palavras de Criar missão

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
* Status: [ ]

### Onda 7 — Estados e retorno

#### E117 — Fazer a confirmação de "Excluir anúncio?" valer antes de apagar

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
* Status: [ ]

#### E118 — Pedir confirmação com o nome do item nas 8 exclusões de um clique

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
* Status: [ ]

#### E119 — Não dizer "giro já utilizado" quando a roleta falhou ao carregar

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
* Status: [ ]

#### E120 — Encerrar o carregamento eterno da campanha que falhou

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
* Status: [ ]

#### E121 — Avisar no Ponto quando o registro de hoje não carregou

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
* Status: [ ]

#### E122 — Mostrar erro com "Tentar novamente" nas telas de uso diário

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
* Status: [ ]

#### E123 — Mostrar erro com "Tentar novamente" nos jogos do colaborador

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
* Status: [ ]

#### E124 — Mostrar erro com "Tentar novamente" nos painéis de gestão e clima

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
* Status: [ ]

#### E125 — Dizer o que fazer nas mensagens de erro em vez de mostrar o erro técnico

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
* Status: [ ]

### Onda 8 — Navegação e acessibilidade

#### E126 — Mostrar o título da página nas telas que escondem o cabeçalho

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
* Status: [ ]

#### E127 — Aumentar o contraste dos nomes na barra inferior do celular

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
* Status: [ ]

#### E128 — Trocar "Dashboard" por "Início" no menu, na trilha e nos botões de voltar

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
* Status: [ ]

#### E129 — Usar h2 no título de cartão e parágrafo no título de aviso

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
* Status: [ ]

#### E130 — Dar nome às abas e aos botões que só mostram ícone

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
* Status: [ ]

#### E131 — Colocar rótulo visível nos formulários e nome nos interruptores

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
* Status: [ ]

#### E132 — Trocar cartão clicável por botão ou link nas telas do colaborador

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
* Status: [ ]

#### E133 — Aumentar para 24 px os alvos menores que isso no mouse

* Onda: 8 Navegação e acessibilidade
* Tipo: Ajuste
* Problema: Em 1366 px há botões e links de 14×14 (remover pessoa da equipe, ajuda), 20×20 (mostrar senha), 22×16 (comentários do feed) e 22×22 (compartilhar conquista); a trilha de navegação tem 20 px de altura em 48 telas.
* Usuário percebe: Fica mais fácil acertar o clique em ícones pequenos.
* Evidência: `src/components/campaigns/CampaignTeamsPanel.tsx:361`, `src/components/HelpTooltip.tsx:31`, `src/components/auth/AuthFormContent.tsx:159`, `src/components/ActivityComments.tsx:89`, `src/components/achievements/AchievementGrid.tsx:237`, `src/components/navigation/GlobalBreadcrumbs.tsx:148` (8 componentes)
* Mudança: Acrescentar "inline-flex min-h-6 min-w-6 items-center justify-center" em CampaignTeamsPanel:361, HelpTooltip:31, AuthFormContent:159 e AchievementGrid:237; "min-h-6" em ActivityComments:89, ActivityReactions:64, GlobalBreadcrumbs:148 e no link "métricas" (Postmortems:1017, ExecutiveMonthlyReport:658). O ícone não muda de tamanho.
* Arquivos: src/components/campaigns/CampaignTeamsPanel.tsx, HelpTooltip.tsx, auth/AuthFormContent.tsx, ActivityComments.tsx, ActivityReactions.tsx, achievements/AchievementGrid.tsx, navigation/GlobalBreadcrumbs.tsx, src/pages/Postmortems.tsx, src/pages/ExecutiveMonthlyReport.tsx
* Aceite: `grep -L 'min-h-6' src/components/campaigns/CampaignTeamsPanel.tsx src/components/HelpTooltip.tsx src/components/auth/AuthFormContent.tsx src/components/ActivityComments.tsx src/components/ActivityReactions.tsx src/components/achievements/AchievementGrid.tsx src/components/navigation/GlobalBreadcrumbs.tsx | wc -l` retorna 0
* Impacto: M · Esforço: P · Risco: B
* Depende de: —
* Status: [ ]

### Onda 9 — Responsivo, textos e formatos

#### E134 — Acentuar os nomes do menu e das telas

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
* Status: [ ]

#### E135 — Traduzir os cartões da tela inicial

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
* Status: [ ]

#### E136 — Traduzir a tela Ligas, hoje quase toda em inglês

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
* Status: [ ]

#### E137 — Trocar a linguagem militar da tela Metas por português simples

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
* Status: [ ]

#### E138 — Traduzir os cartões e o detalhe das Trilhas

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
* Status: [ ]

#### E139 — Trocar jargão por linguagem simples na loja e no quiz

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
* Status: [ ]

#### E140 — Trocar o jargão da tela Conquistas e do bloco de comportamentos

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
* Status: [ ]

#### E141 — Trocar o jargão do Perfil por nomes comuns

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
* Status: [ ]

#### E142 — Usar Entrada e Saída nos botões do Ponto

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
* Status: [ ]

#### E143 — Pôr separador de milhar em XP e moedas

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
* Status: [ ]

#### E144 — Acentuar os textos das telas de missões, competências e pontuação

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
* Status: [ ]

#### E145 — Formatar números no padrão brasileiro nos painéis de gestão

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
* Status: [ ]

#### E146 — Acentuar avisos, página não encontrada e rodapé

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
* Status: [ ]

### Onda 10 — Blindagem

#### E147 — Barrar cor crua e tamanho fora da escala no lint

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
* Status: [ ]

#### E148 — Testar contraste de todos os pares de cor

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
* Status: [ ]

#### E149 — Testar que nenhuma tela estoura em 3 larguras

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
* Status: [ ]

#### E150 — Atualizar o catálogo visual com o padrão novo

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
* Status: [ ]

### Backlog além das 150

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

* Remover 6 componentes de ui sem nenhum importador e as variantes nunca usadas — `src/components/ui/daily-challenges.tsx:15`
* Atualizar o documento da escala de texto — `docs/ux/escala-tipografica.md:11`
* Unificar as famílias de esqueleto de carregamento — `src/components/ui/loading-state.tsx:102`

### Propostas além do refinamento

Mudam estrutura, fluxo ou identidade. Não entram nas 150 e só andam com decisão do dono.

* Menu lateral fixo em todas as telas no computador (hoje só existe na home)
* Reequilibrar as duas colunas da home, movendo blocos de uma para a outra
* Agrupar as 26 abas do painel administrativo em 5 ou 6 seções
* Abrir os 4 cartões de número da home na tela correspondente
* Em Planos de ação no celular, mostrar o detalhe em tela própria em vez de abaixo da lista
* Barra de salvar fixa na calibração da roleta
* Juntar os jogos em uma página única de entrada, com o que está aberto hoje primeiro
* Visão de "o que falta fazer hoje" como primeiro bloco da home

