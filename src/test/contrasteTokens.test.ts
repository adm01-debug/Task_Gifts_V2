import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/** Bloco de tokens de um seletor (:root ou .dark) do src/index.css. */
function bloco(seletor: string): Record<string, string> {
  const css = readFileSync(path.resolve(process.cwd(), "src/index.css"), "utf8");
  const abre = css.indexOf(`${seletor} {`);
  expect(abre).toBeGreaterThan(-1);
  const corpo = css.slice(abre, css.indexOf("}", abre));
  const tokens: Record<string, string> = {};
  for (const m of corpo.matchAll(/--([\w-]+):\s*([\d.]+)\s+([\d.]+)%\s+([\d.]+)%/g)) {
    tokens[m[1]] = `${m[2]} ${m[3]}% ${m[4]}%`;
  }
  return tokens;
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

describe("contraste dos tokens de cor", () => {
  // O tema escuro e o padrao (useTheme), e branco sobre laranja/verde/azul
  // dava 1,77 a 3,49:1 no texto dos botoes primarios.
  for (const fundo of ["primary", "success", "secondary", "destructive", "accent"]) {
    it(`.dark: ${fundo}-foreground sobre ${fundo} da pelo menos 4,5:1`, () => {
      const tema = bloco(".dark");
      expect(contraste(tema[`${fundo}-foreground`], tema[fundo])).toBeGreaterThanOrEqual(4.5);
    });
  }
});
