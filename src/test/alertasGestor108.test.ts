import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const ler = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8");

describe("Alertas do painel do gestor sem rolagem interna fixa (E108)", () => {
  const fonte = ler("src/components/manager/AICopilotDashboard.tsx");

  it("não há mais área de rolagem com 280 px fixos", () => {
    expect(fonte).not.toContain("h-[280px]");
    expect(fonte).not.toContain("ScrollArea");
  });

  it("cada listagem cresce com o conteúdo até 480 px", () => {
    expect(fonte.match(/max-h-\[480px\] overflow-y-auto/g)?.length).toBe(2);
  });

  it("os dois cartões alinham no topo, então o menor não estica", () => {
    expect(fonte).toContain('<div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2">');
    expect(fonte).not.toContain('grid md:grid-cols-2 gap-6');
  });

  it("não existem dois blocos com o mesmo título", () => {
    expect(fonte).not.toContain("Atenção necessária");
    expect(fonte).toContain("Para acompanhar");
    expect(fonte.match(/Boas notícias/g)?.length).toBe(1);
  });

  it("o cabeçalho usa escala e ícone de 20 px", () => {
    expect(fonte).toContain('<h2 className="text-secao flex items-center gap-2">');
    expect(fonte).not.toContain('text-2xl font-bold flex items-center gap-2');
    expect(fonte).toContain("h-5 w-5 text-primary");
  });
});