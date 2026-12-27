import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

// O relatório executivo tem dois cabeçalhos que estouravam em 375 px: os dois
// botões ao lado do título, e o cartão "Período" com título + link de
// postmortem + seletor de largura fixa.
const ARQUIVO = "src/pages/ExecutiveMonthlyReport.tsx";

describe("relatório executivo no celular", () => {
  const texto = readFileSync(resolve(process.cwd(), ARQUIVO), "utf-8");

  it("os botões ocupam a linha inteira no celular", () => {
    expect(texto).toContain(
      "flex w-full flex-wrap items-center gap-2 sm:w-auto sm:flex-nowrap",
    );
  });

  it("o seletor de período não tem largura fixa no celular", () => {
    expect(texto).toContain("h-9 w-full sm:w-[220px]");
  });

  it("o cartão de período empilha no celular", () => {
    expect(texto).toContain(
      "flex flex-col items-start gap-3 pb-2 sm:flex-row sm:items-center sm:justify-between",
    );
  });

  // O indicador passou a usar o cartao unico (`ui/stat-card`), que desenha o
  // valor em `text-metrica` (28/32, etapa E063) e mantem a largura travada no
  // cartao. A garantia antiga era nao empurrar a variacao para fora da tela;
  // a nova e que o valor nao volte a ser desenhado a mao nem estoure o cartao.
  it("o valor do indicador usa o cartao unico, sem largura propria", () => {
    expect(texto).toContain("<StatCard");
    expect(texto).not.toMatch(/text-2xl font-semibold tabular-nums/);
    // Nenhuma largura fixa no indicador: `whitespace-nowrap` ou `min-w-` no
    // wrapper empurrariam a variacao para fora em 375 px.
    expect(texto).not.toMatch(/min-w-\[\d+px\]/);
  });

  it("o cartao unico quebra o valor em vez de estourar", () => {
    const cartao = readFileSync(resolve(process.cwd(), "src/components/ui/stat-card.tsx"), "utf-8");
    expect(cartao).toContain("text-metrica tabular-nums");
    expect(cartao).not.toMatch(/whitespace-nowrap[^"]*text-metrica/);
  });
});
