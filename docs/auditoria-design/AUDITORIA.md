# AUDITORIA DE DESIGN — Task Gifts

> 23/12/2026 · telas vistas na versão `b0c7532`, publicada em https://task-gifts-v2.vercel.app. As linhas de código citadas foram conferidas de novo na `main` `08dea1f`, que só mudou tipos em 2 arquivos. Nenhuma linha do sistema foi alterada. Plano de correção: `PLANO-150.md`. Padrão decidido: `PADRAO-ALVO.md`.

## Índice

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

## 1. Resumo para o dono

O sistema é completo e tem uma base boa: uma biblioteca de componentes só, uma família de ícones só, cores com nome. O que derruba a experiência são três coisas: **a tela inicial abre vazia no computador, há texto que não dá para ler (nos dois temas) e, no celular, 41 das 92 telas cortam conteúdo.** São defeitos de acabamento, e não de projeto: a maioria se resolve com mudanças pequenas.

### Nota por dimensão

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

### Os 10 piores problemas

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

### O que as pessoas vão perceber depois

* **Colaborador:** entra e já vê o que fazer hoje; lê saldo, prêmio e situação sem apertar os olhos; no celular, o que hoje sai da tela volta; os nomes são os do dia a dia.
* **Gestor:** os números importantes aparecem na primeira tela, e zero passa a significar zero, e não falha.
* **Administrador:** mais linhas por tela, todas as abas à vista e nada é apagado por engano.
* **Todos:** nenhum caminho muda. Menu, telas e fluxos continuam os mesmos.

## 2. O que importa neste sistema (Fase 0)

**Para que serve:** plataforma de gamificação e engajamento da Promo Brindes. O colaborador bate ponto, cumpre missões e trilhas, ganha XP e moedas e troca por prêmios; o gestor acompanha e reconhece; o admin configura.

**Perfis** (de `src/App.tsx` e `docs/ux/roteiro-usabilidade.md`):

| Perfil | Onde usa | Uso |
| --- | --- | --- |
| Colaborador | celular, cerca de 360 a 375 px de largura | várias vezes ao dia, sessões curtas |
| Gestor | notebook, 1366×768 | diário, consulta e aprovação |
| Admin | monitor grande, 1920×1080 | frequente, telas densas |
| Visitante | qualquer um | eventual, só para verificar certificado |

A frequência foi deduzida do menu, da barra do celular e do código: `docs/ux/kpis-navegacao.md` registra 8 perfis e 1 compra em 06/12/2026, então ainda não há uso real para medir.

### Tarefas frequentes, passo a passo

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

### Tipo de cada grupo de telas

O tipo de cada rota está na coluna "Tipo" da seção 5. **Vitrine:** `/auth`, `/forgot-password`, `/reset-password`, `/verificar`, `/verificar/:code`, página 404 e celebrações. **Todas as outras são tela de trabalho**, inclusive loja, ligas e jogos, porque são usadas todo dia.

### Referência de proporção (não de cópia)

Informação tirada dos resultados de busca, sem leitura completa de cada página.

* **Shopify Polaris** (administração de loja): títulos de 14, 20 e 24 px e grade de 4 px. https://polaris-react.shopify.com/tokens/text
* **Atlassian** (trabalho em equipe): mínimo de 12 px, estilo próprio para métrica. https://atlassian.design/foundations/typography/applying-typography
* **Carbon, da IBM** (tabelas): linhas de 24, 32, 40 ou 48 px com texto de 14 px. https://carbondesignsystem.com/components/data-table/style
* **BambooHR e Workhuman** (reconhecimento e prêmios): mural, saldo sempre visível ao lado do catálogo e histórico. https://www.bamboohr.com/platform/recognition-and-rewards/ · https://www.workhuman.com/blog/employee-points-reward-system/

## 3. Inventário em números e linha de base

Código: 1.044 arquivos de `src/`, sem testes, histórias do catálogo e tipos gerados. Tela: 92 rotas em 1366×768, salvo indicação.

### Linha de base: quanto já está no padrão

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

### Os 14 temas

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

## 4. Tamanho e proporção

### Os 30 maiores textos do código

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

### Título, cabeçalho e primeiro conteúdo por rota (1366×768)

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

### Controles, janelas e menu

* **Botões:** 1.778 medidos; 44 px em 1.101, 48 em 131, 24 em 114, 34 em 98, 28 em 92, 40 em 57. O componente obriga 44 px até no mouse, por isso 66 botões que pedem altura menor não mudam. → E083
* **Campos:** 40 px em 205 de 345; campo e botão da mesma linha têm alturas diferentes.
* **Janelas:** 99, das quais 70 com largura própria, em cerca de 20 especificações. → E090
* **Menu lateral:** 280 px aberto, com 245 px de altura gastos no bloco do usuário e 5 itens visíveis em 1366×768. Fica no backlog.
* **Páginas mais longas:** /profile 19.731 px, /pergunta-do-dia/admin 8.792, / 8.021, /roleta/admin 6.705, /chefao 6.659, /engajamento/diagnostico 6.632.

## 5. Espaços vazios e quebras, tela por tela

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

### Resumo das quebras medidas

| Situação | Telas |
| --- | --- |
| Cortam conteúdo em 375 px com dado normal | 41 de 92 |
| Rolagem lateral em 1366 px com texto extremo | 6: `/minhas-missoes` (+338 px), `/memoria` (+305 px), `/tabuleiro` (+264 px), `/pdi` (+237 px), `/mentoria` (+214 px), `/planos-acao` (+7 px) |
| Rolagem lateral com dado normal, em qualquer largura | 0 |
| Conteúdo encosta nas duas bordas em 1920 px | 16: `/missoes/admin`, `/admin`, `/engajamento/diagnostico`, `/guerra-departamentos`, `/engajamento/nr1`, `/minhas-missoes`, `/minhas-tarefas`, `/previsoes`, `/raspadinha`, `/relampago`, `/chefao`, `/engajamento/opinioes`, `/planos-acao`, `/previsoes/admin`, `/torneios`, `/competencias/admin` |
| Tela em branco | 2: `/` (primeira tela, 1366 e 1920) e `/surveys` (sem pesquisa pendente) |

## 6. Percurso das tarefas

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

## 7. As 10 heurísticas de Nielsen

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

## 8. Estados de cada tela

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

## 9. Cobertura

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

### Biblioteca de interface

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

### Compartilhados fora da biblioteca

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

### Duplicatas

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

## 10. Fora de escopo

Defeitos de funcionamento achados no caminho. Não viraram etapa e nada foi corrigido.

### Graves

1. **Repetição sem fim de consultas.** `src/lib/syncEntreAbas.ts` (`publicarMudanca`) com `src/components/Providers.tsx`: a sincronização entre abas dispara novas buscas que disparam novas sincronizações. Em /loja, em 8 segundos, foram 16 pedidos com o canal desligado e 4.619 com ele ligado, em ambiente simulado com resposta instantânea. No servidor real o ritmo é menor, mas o ciclo é o mesmo: consome cota do banco e bateria do celular.
2. **Tela "Algo deu errado" por canal repetido.** `src/hooks/useNotifications.ts:104` usa um nome fixo de canal, e a tela o abre duas vezes (`src/pages/Notifications.tsx:40` e `src/components/notifications/ListaDeNotificacoes.tsx:29`; no celular, a barra inferior e o sino). O mesmo em `src/hooks/useLeagues.ts:43`. Visto em `/` e `/loja` a 375 px e em `/notificacoes` e `/leagues` a 1366 px, em ambiente simulado. Desde quando ocorre: NÃO VERIFICADO.

### Demais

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

## 11. Não verificado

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

## 12. Método

* As telas foram abertas no pacote publicado em produção, com um navegador automático e respostas simuladas a partir dos tipos do banco. Foram 8 varreduras de 92 rotas, sem nenhum pedido chegando ao banco real nas varreduras usadas aqui. Numa versão inicial do simulador, alguns pedidos de leitura saíram com credencial falsa e foram recusados (401); nada foi lido nem gravado.
* Medidas (tamanho, contraste, corte, altura, alvo) saem do navegador, não de estimativa. O contraste segue a fórmula WCAG.
* Nove revisores independentes: 6 por grupo de telas, com as imagens abertas, e 3 por tema. 297 achados, 32 repetidos fundidos.
* Toda evidência `arquivo:linha` foi conferida por programa, e cada comando de aceite foi executado e ainda acusa o defeito.
* Contagens marcadas "cerca de" vêm de varredura automática e podem ter falso positivo.

