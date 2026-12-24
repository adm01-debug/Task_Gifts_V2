import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const ler = (rel: string) => readFileSync(resolve(process.cwd(), rel), "utf8");

describe("E113 · conquistas chegam mais rapido ao topo", () => {
  const pagina = ler("src/pages/Achievements.tsx");
  const grade = ler("src/components/achievements/AchievementGrid.tsx");

  it("nao sobrou nenhum dos enfeites grandes do resumo", () => {
    for (const padrao of [/text-5xl/, /w-48 h-48/, /w-20 h-20/, /opacity-40 grayscale/, /ID: /]) {
      expect(`${pagina}\n${grade}`).not.toMatch(padrao);
    }
  });

  it("o resumo usa padding e espacamento enxutos", () => {
    expect(pagina).toMatch(/<CardContent className="relative p-4 md:p-6">/);
    expect(pagina).toMatch(/items-center justify-between gap-6 lg:flex-row/);
    expect(pagina).not.toMatch(/gap-10/);
    expect(pagina).not.toMatch(/p-8 relative/);
  });

  it("o numero de conquistas e o anel ficam em tamanho de leitura", () => {
    expect(pagina).toMatch(/text-metrica text-foreground/);
    expect(pagina).toMatch(/flex h-24 w-24 items-center justify-center/);
    expect(pagina).toMatch(/viewBox="0 0 192 192"/);
    expect(pagina).toMatch(/text-bloco font-semibold tabular-nums/);
    expect(pagina).not.toMatch(/animate-pulse/);
  });

  it("o card da conquista cabe em ate 150 px: sem padding grande nem icone de 80 px", () => {
    expect(grade).toMatch(/<CardContent className="relative z-10 p-4">/);
    expect(grade).toMatch(/flex items-start gap-4/);
    expect(grade).toMatch(/h-12 w-12 items-center justify-center rounded-lg border-2 text-2xl/);
  });

  it("a conquista bloqueada perde a opacidade e so o icone fica em cinza", () => {
    expect(grade).toMatch(/isUnlocked \? config\.glow : ""/);
    expect(grade).toMatch(/bg-muted grayscale/);
    expect(grade).not.toMatch(/bg-black\/40/);
  });

  it("o botao de compartilhar tem area de toque de 32 px", () => {
    expect(grade).toMatch(/flex h-8 w-8 items-center justify-center rounded text-muted-foreground/);
  });

  it("a grade mostra mais conquistas por tela", () => {
    expect(grade).toMatch(/grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3/);
    expect(ler("src/components/BehavioralBadgesWidget.tsx")).toMatch(/lg:grid-cols-4/);
  });
});