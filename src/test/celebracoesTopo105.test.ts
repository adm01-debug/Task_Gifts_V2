import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const fonte = readFileSync(resolve(process.cwd(), "src/components/CelebrationsBanner.tsx"), "utf8");

describe("E105 — celebrações não empurram o resto da home", () => {
  it("só duas celebrações aparecem fechadas, com botão para ver o resto", () => {
    expect(fonte).toContain("const CELEBRACOES_VISIVEIS = 2;");
    expect(fonte).toContain("visibleCelebrations.slice(0, CELEBRACOES_VISIVEIS)");
    expect(fonte).toContain("celebrationsNaTela.map");
    expect(fonte).toContain("Ver mais ${ocultas}");
    expect(fonte).toContain("aria-expanded={expandido}");
  });

  it("a faixa colorida dá lugar a um cartão neutro", () => {
    expect(fonte).not.toContain("bg-gradient-to-r ${\n");
    expect(fonte).toContain("rounded-lg border border-border bg-card p-3");
    expect(fonte).not.toContain("CELEBRATION_COLORS");
  });

  it("nenhum texto branco sobra no componente", () => {
    expect(fonte).not.toContain("text-white");
    expect(fonte).not.toContain("bg-white");
  });

  it("o título encolhe e o texto longo pode quebrar sem estourar a largura", () => {
    expect(fonte).toContain('<div className="min-w-0 flex-1">');
    expect(fonte).toContain('<h3 className="text-bloco truncate">');
    expect(fonte).toContain("line-clamp-2 break-words");
  });

  it("as recompensas são legíveis", () => {
    expect(fonte).toContain("formatNumber(celebration.xp_reward)");
    expect(fonte).toContain("formatNumber(celebration.coin_reward)} moedas");
    expect(fonte).not.toContain("Coins</span>");
  });
});