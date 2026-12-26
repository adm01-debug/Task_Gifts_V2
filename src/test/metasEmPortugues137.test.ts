import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const ler = (caminho: string) => readFileSync(resolve(__dirname, "..", caminho), "utf8");

describe("E137 — a tela Metas fala português simples", () => {
  it("não sobrou jargão militar ou termo em inglês", () => {
    const proibidos =
      /diretriz|protocolo|centro de opera|briefing|t[íi]tulo da opera|prioridade de campo|sincroniza|meus goals|pageName="Goals"|key results?|opera[çc][ãa]o finalizada|estado cr[íi]tico|TOKENS|anexar KR|autorizar registro|finalizar miss/i;
    expect(ler("pages/Goals.tsx")).not.toMatch(proibidos);
    expect(ler("components/goals/GoalCard.tsx")).not.toMatch(proibidos);
  });

  it.each([
    ["pages/Goals.tsx", 'title="Metas"'],
    ["pages/Goals.tsx", "Acompanhe seus objetivos e resultados-chave"],
    ["pages/Goals.tsx", "Metas ativas"],
    ["pages/Goals.tsx", "Metas concluídas"],
    ["pages/Goals.tsx", "Nova meta"],
    ["pages/Goals.tsx", "Minhas metas"],
    ["components/goals/GoalCard.tsx", "Resultados-chave"],
    ["components/goals/GoalCard.tsx", "Concluir meta"],
    ["components/goals/GoalCard.tsx", "Salvar resultado"],
    ["components/goals/GoalCard.tsx", "Concluída"],
  ])("%s mostra %s", (arquivo, texto) => {
    expect(ler(arquivo)).toContain(texto);
  });

  it("o rastreio de desempenho continua com nome de página", () => {
    expect(ler("pages/Goals.tsx")).toContain('pageName="Metas"');
  });
});
