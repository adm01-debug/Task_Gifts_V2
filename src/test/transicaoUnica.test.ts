import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Etapa 72: uma unica animacao de pagina. O App envolve cada rota e o
 * PageShell (60 telas) embrulhava de novo — conteudo piscava duas vezes e
 * animava blur. Com movimento reduzido nao ha deslocamento nem blur.
 */
const raiz = resolve(__dirname, "../..");
const ler = (caminho: string) => readFileSync(resolve(raiz, caminho), "utf8");

describe("transicao de pagina unica (etapa 72)", () => {
  it("existe um unico arquivo PageTransition no repositorio", async () => {
    const { globSync } = await import("node:fs");
    const arquivos = globSync("src/**/PageTransition.tsx", { cwd: raiz });
    expect(arquivos).toEqual(["src/components/navigation/PageTransition.tsx"]);
  });

  it("o PageShell nao embrulha o conteudo em PageTransition", () => {
    const shell = ler("src/components/navigation/PageShell.tsx");
    expect(shell).not.toMatch(/<PageTransition/);
    expect(shell).not.toMatch(/import\s*\{[^}]*PageTransition/);
  });

  it("com movimento reduzido a rota nao desliza nem desfoca", () => {
    const transicao = ler("src/components/navigation/PageTransition.tsx");
    expect(transicao).toMatch(/useReducedMotion/);
    // Etapa 132: em movimento reduzido a transicao vira um fade curto, sem
    // deslocamento (nada de `x` no estado inicial).
    expect(transicao).toMatch(/initial=\{semMovimento \? \{ opacity: 0 \}/);
    expect(transicao).not.toMatch(/filter:\s*"blur/);
  });
});
