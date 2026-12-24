import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const ler = (p: string) => readFileSync(resolve(__dirname, "..", p), "utf8");
const card = ler("components/LeagueCard.tsx");
const pagina = ler("pages/Leagues.tsx");

describe("placar da liga com espaço útil (E097)", () => {
  it("não usa emblema, quadros e cards de benefício superdimensionados", () => {
    const padroes = [
      /text-4xl/,
      /p-5 rounded-3xl/,
      /text-3xl font-black italic/,
      /md:p-10 space-y-12/,
      /p-8 rounded-\[2rem\]/,
      /w-16 h-16 rounded-2xl/,
    ];
    for (const fonte of [card, pagina]) {
      for (const padrao of padroes) expect(fonte).not.toMatch(padrao);
    }
  });

  it("rótulo e número da posição e do XP ficam na mesma linha", () => {
    expect(card).toContain('className="rounded-lg bg-muted/60 border border-border p-3 flex items-center gap-3 group"');
    expect(card.match(/text-metrica shrink-0/g)?.length ?? 0).toBeGreaterThanOrEqual(2);
    expect(card).toContain("Sua posição");
    expect(card).toContain("XP da semana");
  });

  it("sai a linha animada e o emblema encolhe", () => {
    expect(card).not.toContain("Scanning Line Animation");
    expect(card).toContain('className="w-12 h-12 rounded-2xl flex items-center justify-center text-2xl');
  });

  it("a página tem título e espaçamento enxuto", () => {
    expect(pagina).not.toMatch(/\bhideHeader\b/);
    expect(pagina).toContain("p-4 md:p-6 space-y-6 pb-32");
    expect(pagina).toContain("relative pl-8 pb-4 border-l border-primary/20");
    expect(pagina).toContain("rounded-lg border border-border bg-card p-4 flex items-start gap-3");
  });
});