import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(path.resolve(process.cwd(), "src/styles/accessibility.css"), "utf8");

/** Tokens do primeiro bloco de alta luminosidade da classe (`.high-contrast` ou `.dark.high-contrast`). */
function bloco(seletor: string): Record<string, string> {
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

describe("alto contraste por tokens (etapa 105)", () => {
  it("não usa filter nem !important em bordas", () => {
    expect(css).not.toMatch(/filter:\s*contrast/);
    expect(css).not.toMatch(/\[class\*="border"\]/);
  });

  it.each([
    ["claro", ".high-contrast"],
    ["escuro", ".dark.high-contrast"],
  ])("texto principal, apoio e controles passam de 7:1 no tema %s", (_tema, seletor) => {
    const t = bloco(seletor);
    expect(t.background).toBeDefined();

    for (const alvo of ["foreground", "muted-foreground"]) {
      for (const fundo of ["background", "card", "muted"]) {
        const razao = contraste(t[alvo], t[fundo]);
        expect(razao, `${alvo} sobre ${fundo}`).toBeGreaterThanOrEqual(7);
      }
    }

    for (const [cor, texto] of [
      ["primary", "primary-foreground"],
      ["secondary", "secondary-foreground"],
      ["success", "success-foreground"],
      ["accent", "accent-foreground"],
      ["destructive", "destructive-foreground"],
    ]) {
      expect(contraste(t[texto], t[cor]), `${texto} sobre ${cor}`).toBeGreaterThanOrEqual(7);
    }

    expect(contraste(t["muted-foreground"], t.muted), "aviso sobre trilho").toBeGreaterThanOrEqual(7);
  });
});
