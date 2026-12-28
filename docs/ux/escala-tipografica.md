# Escala tipográfica (etapa 110)

Uma escala só, aplicada da tela para o card. Antes o catálogo e as missões
disputavam o mesmo peso: nome de produto em `font-black italic uppercase` e
descrição em caixa-alta de 11px, sem degrau nenhum entre título e corpo.

## Degraus

Desde a etapa E063 os degraus não são mais classes utilitárias soltas
(`text-3xl font-bold`): são **papéis de texto** definidos em
`tailwind.config.ts` → `fontSize`. Cada papel já carrega tamanho, altura de
linha e peso, então a tela escreve só o papel e não pode divergir.

| Nível | Papel | Onde | Tamanho / peso |
| --- | --- | --- | --- |
| Vitrine | `text-vitrine` | abertura de campanha, login | 36px / 700 |
| Título de página | `text-titulo` | `PageShell` (h1) | 24px / 700 |
| Métrica | `text-metrica` | número de indicador (`ui/stat-card`) | 28px / 700 |
| Título de seção | `text-secao` | h2 de bloco/painel | 18px / 600 |
| Título de card | `text-bloco` | nome de produto, missão, liga | 16px / 600 |
| Corpo | `text-corpo` | descrição, instrução | 14px / 400 |
| Leitura | `text-leitura` | texto corrido longo | 16px / 400 |
| Legenda | `text-caption` | metadado, contador | 12px / 400 |
| Rótulo | `text-label` | rótulo de campo, eyebrow | 12px / 0,05em |

Onde os papéis são aplicados hoje (medido em 27/12/2026, `grep -ro "text-<papel>" src`):

| Papel | Usos |
| --- | --- |
| `text-caption` | 464 |
| `text-bloco` | 33 |
| `text-metrica` | 31 |
| `text-corpo` | 16 |
| `text-secao` | 12 |
| `text-titulo` | 4 |
| `text-vitrine`, `text-leitura`, `text-label` | 1 cada |

`text-caption` (12px) carrega a maior parte da tela porque legenda e metadado são o que mais aparece. `text-bloco` e `text-metrica` cobrem cartões e números. `text-titulo` fica no `PageShell` (h1) e nas telas técnicas que desenham o próprio cabeçalho, como métricas de incidentes. `text-vitrine` só na abertura de campanha e no login, e `text-leitura` só em texto corrido longo: o número baixo não é pendência, é onde o papel faz sentido.

Regra prática: **se a tela precisa escrever `text-xl font-semibold`, o papel
está faltando no `tailwind.config.ts`** — acrescente o papel em vez de
recompor classes na tela. Os degraus antigos por utilitário continuam
funcionando, mas não são o padrão.

O piso de 12px (etapa 87) continua valendo e é checado por
`src/test/escalaTipografica.test.ts`.

## Regras

1. `uppercase` + `tracking` só em **eyebrow**: até 2 palavras, 12px, acima do
   título. Exemplo na loja: `ELETRÔNICOS` sobre `Fone Bluetooth`.
2. Proibido `italic` e `font-black` em texto com **mais de 3 palavras**. Nome
   de produto longo vira `line-clamp-2` com `title` nativo para o texto
   completo no hover.
3. Descrição nunca em caixa-alta: caixa-alta em bloco de 2–3 linhas atrasa a
   leitura e pesa igual ao título.
4. Preço: `text-2xl font-bold`, sem itálico.
5. Botão: `font-semibold uppercase tracking-wide` no máximo — o texto do botão
   é rótulo curto, não título.

## Onde já está aplicado

- `src/components/shop/RewardCard.tsx` — eyebrow de categoria, nome em título
  de card, descrição em corpo, preço em `font-bold`.
- `src/components/DailyQuests.tsx` — cabeçalho e contadores em texto normal
  (antes `DAILY_OBJECTIVES_ACTIVE`, `_REMAINING`, `COMPLETED` em caixa-alta).

## Como conferir

```bash
bunx vitest run src/test/escalaTipografica.test.ts
```

O teste reprova qualquer `text-[8..11]px]` e afirma os tokens `text-caption` e
`text-label`, além de proibir `font-black`/`italic`/`uppercase` juntos no
título e na descrição do card da loja.
