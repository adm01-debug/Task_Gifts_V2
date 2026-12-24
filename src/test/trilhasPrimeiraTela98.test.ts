import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const ler = (p: string) => readFileSync(resolve(__dirname, "..", p), "utf8");
const arvore = ler("components/TrailDependencyTree.tsx");
const indicadores = ler("components/trails/TrailStatsCards.tsx");
const pagina = ler("pages/LearningTrails.tsx");

describe("trilhas no começo da página (E098)", () => {
  it("não reserva altura fixa quando não há dependências", () => {
    expect(arvore).not.toContain('className="h-[500px] pr-4"');
    expect(arvore).toContain('className={treeRoots.length === 0 ? "pr-4" : "h-[500px] pr-4"}');
    expect(arvore).toContain('<div className="text-center py-6 text-muted-foreground">');
  });

  it("indicador de trilha cabe em uma linha", () => {
    expect(indicadores).not.toContain("text-3xl font-black");
    expect(indicadores).not.toContain("p-5 flex flex-col");
    expect(indicadores).toContain('className="flex items-center gap-3 p-4"');
    expect(indicadores).toContain('className="text-metrica shrink-0"');
  });

  it("o título que repetia o do cartão sai e nada pisca fora do ícone", () => {
    expect(pagina).not.toContain("Recomendações para você");
    expect(pagina).not.toContain("animate-pulse");
    expect(pagina).not.toContain("Sparkles");
    expect(pagina).toContain('className="grid grid-cols-1 lg:grid-cols-12 gap-6 mt-6"');
  });
});