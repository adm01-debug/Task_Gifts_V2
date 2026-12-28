import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const ler = (p: string) => readFileSync(resolve(__dirname, "..", p), "utf8");
const card = ler("components/goals/GoalCard.tsx");
const bi = ler("components/bi/BIDepartmentsTab.tsx");
const relatorio = ler("pages/ExecutiveMonthlyReport.tsx");

describe("meta de equipe com barra acess\u00edvel e vazio explicado", () => {
  it("barra da meta usa Progress com r\u00f3tulo lido por leitor de tela", () => {
    expect(card).toContain("<Progress");
    expect(card).toContain("aria-label={`Progresso da meta de equipe ${goal.progress_percent}%`}");
    expect(card).not.toContain("animate-shimmer");
  });

  it("sem resultado vinculado mostra orienta\u00e7\u00e3o em vez de caixa vazia", () => {
    expect(card).toContain("Nenhum resultado vinculado");
    expect(card).toContain('Use "Adicionar resultado"');
    expect(card).toContain("<EmptyState");
  });

  it("telas de relat\u00f3rio continuam em portugu\u00eas e com n\u00famero formatado", () => {
    expect(bi).toContain('name="Miss\u00f5es"');
    expect(bi).toContain(">Pontua\u00e7\u00e3o</TableHead>");
    expect(bi).toContain("formatNumber(dept.nivelMedio, 1)");
    expect(relatorio).toContain(">Tempo de resolu\u00e7\u00e3o</TableHead>");
    expect(relatorio).toContain('<span className="sr-only">A\u00e7\u00f5es</span>');
  });
});
