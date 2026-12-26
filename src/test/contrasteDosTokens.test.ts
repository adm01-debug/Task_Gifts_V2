import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * E148 do PLANO-150: o teste existente (`altoContrastePorTokens`) cobre so o
 * modo de alto contraste. Os dois temas usados no dia a dia nunca foram
 * conferidos — uma troca de token podia deixar texto ilegivel sem ninguem ver.
 * Aqui cada token de texto e medido sobre as quatro superficies em que ele
 * aparece (background, card, popover e muted), pelo criterio WCAG AA 4,5:1.
 */
const css = readFileSync(path.resolve(process.cwd(), "src/index.css"), "utf8");

const TOKEN = /--([\w-]+):\s*([\d.]+)\s+([\d.]+)%\s+([\d.]+)%/g;
const SUPERFICIES = ["background", "card", "popover", "muted"];

function bloco(inicio: number, fim: number): Record<string, string> {
  const corpo = css.slice(inicio, fim);
  const tokens: Record<string, string> = {};
  for (const m of corpo.matchAll(TOKEN)) tokens[m[1]] = `${m[2]} ${m[3]}% ${m[4]}%`;
  return tokens;
}

function tema(nome: "claro" | "escuro"): Record<string, string> {
  if (nome === "claro") {
    const abre = css.indexOf(":root {");
    expect(abre).toBeGreaterThan(-1);
    return bloco(abre, css.indexOf(".dark {", abre));
  }
  const abre = css.indexOf(".dark {");
  expect(abre).toBeGreaterThan(-1);
  return bloco(abre, css.indexOf("@layer", abre) > abre ? css.indexOf("@layer", abre) : css.length);
}

function luminancia(hsl: string): number {
  const [h, s, l] = hsl.split(" ").map((n) => parseFloat(n));
  const sat = s / 100;
  const luz = l / 100;
  const c = (1 - Math.abs(2 * luz - 1)) * sat;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = luz - c / 2;
  const [r, g, b] =
    h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  const canal = (v: number) => {
    const srgb = v + m;
    return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * canal(r) + 0.7152 * canal(g) + 0.0722 * canal(b);
}

function contraste(a: string, b: string): number {
  const [claro, escuro] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
  return (claro + 0.05) / (escuro + 0.05);
}

/** Tokens que carregam texto (o sufixo -foreground, -text e os nomes que a tela usa como texto). */
function tokensDeTexto(t: Record<string, string>): string[] {
  return Object.keys(t).filter(
    (k) =>
      (k.endsWith("-foreground") || k.endsWith("-text") || k === "foreground" || k === "link" || k === "nav-label") &&
      !k.includes("gradient"),
  );
}

describe("E148 — contraste dos tokens nos dois temas do dia a dia", () => {
  for (const nome of ["claro", "escuro"] as const) {
    const t = tema(nome);

    it(`tema ${nome}: lê as superfícies e os tokens`, () => {
      expect(Object.keys(t).length).toBeGreaterThan(30);
      for (const s of SUPERFICIES) expect(t[s]).toBeDefined();
    });

    it(`tema ${nome}: todo token de texto tem 4,5:1 sobre as quatro superfícies`, () => {
      const falhas: string[] = [];
      for (const texto of tokensDeTexto(t)) {
        for (const superficie of SUPERFICIES) {
          const razao = contraste(t[texto], t[superficie]);
          if (razao < 4.5) {
            falhas.push(`${texto} sobre ${superficie} = ${razao.toFixed(2)}:1`);
          }
        }
      }
      expect(falhas).toEqual([]);
    });
  }
});
