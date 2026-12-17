import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const read = (p: string) => readFileSync(resolve(process.cwd(), p), "utf-8");

describe("GoalCard usa tokens de tema, não paleta dark-only", () => {
  const src = read("src/components/goals/GoalCard.tsx");

  it("não usa cores de texto fixas do tema escuro", () => {
    expect(src).not.toMatch(/text-slate-\d{2,3}/);
  });

  it("não usa cor de fundo fixa nem branco translúcido", () => {
    expect(src).not.toMatch(/bg-\[#0A0C10\]/);
    expect(src).not.toMatch(/\b(bg|text|border|ring|via|from|to)-white\//);
  });
});

describe("EngagementCharts rotula as recomendações estáticas", () => {
  const src = read("src/components/engagement/EngagementCharts.tsx");

  it("avisa que as recomendações não são análise deste relatório", () => {
    expect(src).toMatch(/não são uma análise dos dados deste relatório/i);
  });
});
