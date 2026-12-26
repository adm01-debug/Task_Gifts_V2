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
    expect(texto).not.toContain("w-[220px]\">");
  });

  it("o cartão de período empilha no celular", () => {
    expect(texto).toContain(
      "flex flex-col items-start gap-3 pb-2 sm:flex-row sm:items-center sm:justify-between",
    );
  });

  it("o valor do indicador quebra em vez de empurrar a variação para fora", () => {
    expect(texto).toContain("mt-1 flex flex-wrap items-baseline gap-2");
    expect(texto).toContain("text-2xl font-semibold tabular-nums");
  });
});
