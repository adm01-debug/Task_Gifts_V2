# PADRÃO-ALVO — Task Gifts

> Fase 3. Decidido a partir do que já predomina no código (menor mudança para chegar à consistência).
> As contagens vêm do inventário de 2026-12-23 (1.044 arquivos de `src/`, sem testes, stories e tipos gerados), no commit `b0c7532`.
> Substitui os degraus de título de `docs/ux/escala-tipografica.md` (30–36 px) quando a etapa correspondente do plano for executada; até lá, aquele documento e o teste `src/test/escalaTipografica.test.ts` continuam valendo.

## 1. O que é regra comum e o que é só deste sistema

| Regra comum (serve para os outros sistemas) | Próprio do Task Gifts (não muda) |
| --- | --- |
| Escala de texto, espaço, raio, sombra, camada, movimento | Laranja de marca `--primary` 24 95% 34% e `--primary-vivid` 24 95% 52% |
| Alturas de controle, densidade de tabela, largura de página | Fontes Plus Jakarta Sans (interface) e Outfit (títulos) |
| Estados obrigatórios, contraste, alvo de toque | Tema escuro como padrão, tema claro e alto contraste |
| Formatos pt-BR | Medalhas ouro/prata/bronze, moedas, XP, sequência, kudos |
| Um termo por conceito | Vocabulário de `docs/agentes/regras-dominio.md` |

Duas camadas de token: **primitivo** (número em `src/index.css`) → **semântico** (nome em `tailwind.config.ts`). Camada de componente só onde já existe (`button.tsx`, `card.tsx`, `badge.tsx`, `toast.tsx`).

## 2. Texto — 8 papéis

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

## 3. Cor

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

## 4. Espaço

Grade de 4 px: **4, 8, 12, 16, 24, 32, 48, 64** (`1, 2, 3, 4, 6, 8, 12, 16`). `0.5` (2 px) fica só dentro de selo.

| Uso | Valor |
| --- | --- |
| Lateral da página | 16 px no celular, 24 px a partir de `md`, 32 px a partir de `xl` |
| Entre seções da página | 24 px |
| Dentro de card | 16 px no celular, 24 px a partir de `md`; card compacto 16 px sempre |
| Entre cards | 16 px |
| Entre campos de formulário | 16 px; rótulo → campo 8 px |
| Ícone → texto | 8 px |

## 5. Forma

| Tema | Alvo | Observação |
| --- | --- | --- |
| Raio | `rounded-sm` 8 px (item interno, aba) · `rounded-md` 12 px (campo, botão) · `rounded-lg` 16 px (card, modal, painel) · `rounded-full` | hoje os degraus dão 9,6 / 11,6 / 13,6 / 17,6 / 21,6 / 25,6 px |
| Sombra | `shadow-sm` (card) · `shadow-md` (menu, popover) · `shadow-lg` (modal) | brilho (`glow`) só em celebração |
| Borda | 1 px em `border-border`; campo e botão contornado em `border-input` | `border-2` só para item selecionado |
| Camada | `z-base` 0 · `z-raised` 10 · `z-sticky` 20 · `z-nav` 40 · `z-overlay` 50 · `z-toast` 60 · `z-skip` 70 | hoje vai de 0 a 9999 |

## 6. Controles

| Controle | Altura no mouse | Altura no toque | Texto |
| --- | --- | --- | --- |
| Botão e campo padrão | 40 px | 44 px | 14 px / 600 no botão, 14 px no campo (16 px no celular) |
| Botão pequeno (linha de tabela, barra de filtro) | 32 px | 44 px | 12 px |
| Botão grande (só vitrine) | 48 px | 48 px | 16 px |
| Botão de ícone | 40 px (32 px na linha de tabela) | 44 px | ícone 16–20 px |

Lateral do botão padrão 16 px. Campo e botão na mesma linha têm a mesma altura. Um botão primário por tela. Ícone ao lado de texto: 16 px (20 px em título); ícone solto até 24 px. Foco: anel de 2 px + afastamento de 2 px, sempre.

## 7. Layout

| Tema | Alvo |
| --- | --- |
| Largura da página | `padrao` 1280 px · `leitura` 768 px (texto e formulário de uma coluna) · `larga` 1536 px (painel e tabela com 8 ou mais colunas). Sempre via `PageContainer` (`src/components/navigation/PageContainer.tsx`) |
| Cabeçalho de página | até 96 px em 1366×768: trilha 12 px, título 24 px, subtítulo 14 px; sem a faixa vazia de 64 px acima |
| Menu lateral | 256 px aberto, 72 px recolhido |
| Modal | 400 px confirmação · 512 px formulário · 768 px conteúdo com tabela; nunca maior que o conteúdo pede |
| Primeiro dado útil | até 280 px do topo em 1366×768 |
| Fileira de cards | mesma altura (`h-full` no card, `items-stretch` na grade) |

## 8. Tabela

Cabeçalho de 40 px fixo, linha de 44 px (célula `px-4 py-2`), texto à esquerda, número à direita com `tabular-nums`, texto longo com `truncate` + `title`, linha inteira de "nenhum resultado" com a próxima ação, uma paginação só (`src/components/ui`). Em 1366×768, ao menos 8 linhas.

## 9. Formulário, retorno e movimento

* Rótulo sempre visível, erro abaixo do campo dizendo como corrigir, obrigatório com `*`.
* Toda busca de dados tem carregando (esqueleto do tamanho final), vazio (o que fazer em seguida) e erro (tentar de novo).
* Toda ação confirma sucesso ou falha; ação destrutiva cita o item no diálogo.
* Movimento: 150 ms (toque e cor), 200 ms (menu, aba), 250 ms (modal, página). Curva única `ease-smooth`. Animação infinita só em carregamento. Tudo para com `prefers-reduced-motion`.

## 10. Texto de interface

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

## 11. Trabalho × vitrine

**Vitrine:** `/auth`, `/forgot-password`, `/reset-password`, `/verificar`, `/verificar/:code`, a página 404 e as telas cheias de celebração. **Todas as outras rotas são tela de trabalho**, inclusive loja, ligas e conquistas: são jogo, mas usadas todo dia.

## 12. Migração — valor atual → token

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
