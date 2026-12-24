import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const ler = (p: string) => readFileSync(resolve(__dirname, "..", p), "utf8");
const goals = ler("pages/Goals.tsx");
const card = ler("components/goals/GoalCard.tsx");

describe("lista de metas na primeira tela (E096)", () => {
  it("não usa maiúsculas, itálico, peso 900 nem espaçamento decorativo", () => {
    for (const fonte of [goals, card]) {
      expect(fonte).not.toMatch(/font-black/);
      expect(fonte).not.toMatch(/\bitalic\b/);
      expect(fonte).not.toMatch(/tracking-\[0\.[23]/);
    }
  });

  it("indicador fica na mesma linha, com ícone, rótulo e número", () => {
    expect(goals).toContain('className="p-4 relative z-10"');
    expect(goals).toContain('className="text-metrica shrink-0 text-foreground"');
    expect(goals).toContain("truncate text-caption text-muted-foreground");
    expect(goals).toContain('className="space-y-6 pt-6"');
  });

  it("faixa que repetia o título sai e sobra o botão alinhado à direita", () => {
    expect(goals).not.toContain("Centro de operações");
    expect(goals).not.toContain("Sistema de alinhamento estratégico");
    expect(goals).toContain('<div className="flex justify-end" data-tour="goals-header">');
    expect(goals).toContain('data-tour="create-goal-btn" size="sm"');
    expect(goals).not.toContain("h-14 px-8 rounded-2xl");
  });

  it("card de meta usa escala de texto do sistema e ocupa a altura da linha", () => {
    expect(card).toContain('className="text-bloco text-foreground');
    expect(card).toMatch(/text-bloco[^"]*line-clamp-2/);
    expect(card).toContain('"relative h-full overflow-hidden border border-border/60 bg-card');
  });
});