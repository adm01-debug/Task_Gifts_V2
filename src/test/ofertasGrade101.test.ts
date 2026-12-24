import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const fonte = readFileSync(resolve(process.cwd(), "src/components/FlashSalesBanner.tsx"), "utf8");

describe("E101 — ofertas relâmpago em grade", () => {
  it("as ofertas ficam em grade responsiva em vez de uma por linha", () => {
    expect(fonte).toContain(
      'grid grid-cols-1 items-stretch gap-4 md:grid-cols-2 xl:grid-cols-3'
    );
    expect(fonte).not.toMatch(/<div className="space-y-3">\s*\{promotions\.map/);
  });

  it("o card ocupa a altura da célula e perde a borda grossa", () => {
    expect(fonte).toContain('className="relative h-full"');
    expect(fonte).toContain("flex h-full flex-col overflow-hidden border border-warning/40");
    expect(fonte).not.toContain("border-2 border-warning/40");
  });

  it("mostra no máximo 6 ofertas com botão para ver todas", () => {
    expect(fonte).toContain("const OFERTAS_VISIVEIS = 6;");
    expect(fonte).toContain("promotionsVisiveis.map");
    expect(fonte).toContain("Ver todas as ofertas");
    expect(fonte).toContain("aria-expanded={expandido}");
  });

  it("o cabeçalho não repete o nome do prêmio", () => {
    expect(fonte).toContain("promotion.title !== promotion.reward.name");
    expect(fonte).toContain('"Oferta relâmpago"');
  });

  it("o ícone do prêmio é compacto e o título usa a escala do design system", () => {
    expect(fonte).not.toContain("w-16 h-16 rounded-xl");
    expect(fonte).toContain("flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-xl");
    expect(fonte).toContain('className="text-bloco line-clamp-2 break-words"');
  });
});