import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Etapa 63: o loading das telas nao pode mais sair do PageShell. Antes o
 * return antecipado mostrava um spinner solto (ou esqueleto do AppShell) e o
 * titulo/breadcrumb so apareciam depois — a tela pulava.
 */
const raiz = resolve(__dirname, "../..");
const ler = (caminho: string) => readFileSync(resolve(raiz, caminho), "utf8");

const TELAS = [
  "src/pages/Profile.tsx",
  "src/pages/Duels.tsx",
  "src/pages/SeasonalEventDetail.tsx",
  "src/pages/Feedback.tsx",
  "src/pages/BIDashboard.tsx",
  "src/pages/Pdi.tsx",
  "src/pages/TrailDetail.tsx",
  "src/pages/Shop.tsx",
];

describe("esqueleto dentro do PageShell (etapa 63)", () => {
  it.each(TELAS)("%s nao tem spinner de tela cheia", (arquivo) => {
    const fonte = ler(arquivo);
    expect(fonte).not.toMatch(/rotate:\s*360[\s\S]{0,80}duration:\s*1[,}]/);
    expect(fonte).not.toMatch(/min-h-(?:screen|dvh)[^"]*items-center justify-center/);
  });

  it.each([
    ["src/pages/Profile.tsx", "loadingProfile"],
    ["src/pages/Duels.tsx", "if (loading)"],
    ["src/pages/BIDashboard.tsx", "if (isLoading)"],
    ["src/pages/TrailDetail.tsx", "if (trailLoading)"],
    ["src/pages/Pdi.tsx", "if (plansLoading)"],
  ])("%s mostra o PageShell no quadro de loading", (arquivo, marcador) => {
    const fonte = ler(arquivo);
    const inicio = fonte.indexOf(marcador);
    expect(inicio).toBeGreaterThan(-1);
    const bloco = fonte.slice(inicio, fonte.indexOf("</PageShell>", inicio));
    expect(bloco.length).toBeGreaterThan(0);
    expect(bloco).toMatch(/<PageShell/);
  });
});
