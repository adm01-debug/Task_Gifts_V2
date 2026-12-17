# Escala tipográfica (etapa 110)

Uma escala só, aplicada da tela para o card. Antes o catálogo e as missões
disputavam o mesmo peso: nome de produto em `font-black italic uppercase` e
descrição em caixa-alta de 11px, sem degrau nenhum entre título e corpo.

## Degraus

| Nível | Onde | Classes | Tamanho |
| --- | --- | --- | --- |
| Título de página | `PageShell` (h1) | `text-3xl md:text-4xl font-bold` | 30–36px |
| Título de seção | h2 de bloco/painel | `text-xl md:text-2xl font-semibold` | 20–24px |
| Título de card | nome do produto, missão, liga | `text-lg font-semibold leading-snug` (+ `line-clamp-2`) | 18px |
| Corpo | descrição, instrução | `text-sm leading-relaxed` | 14px |
| Legenda | metadado, contador | `text-caption` (token de 12px) | 12px |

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
