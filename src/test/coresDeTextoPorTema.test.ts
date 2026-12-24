import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(path.resolve(process.cwd(), "src/index.css"), "utf8");
const tailwind = readFileSync(path.resolve(process.cwd(), "tailwind.config.ts"), "utf8");

/** Tokens do bloco que abre com `seletor {` (o primeiro fecha em `}`). */
function bloco(seletor: string): Record<string, string> {
  const abre = css.search(new RegExp(`\\n\\s*${seletor} \\{`));
  expect(abre).toBeGreaterThan(-1);
  const corpo = css.slice(abre, css.indexOf("}", abre));
  const tokens: Record<string, string> = {};
  for (const m of corpo.matchAll(/--([\w-]+):\s*([\d.]+)\s+([\d.]+)%\s+([\d.]+)%/g)) {
    tokens[m[1]] = `${m[2]} ${m[3]}% ${m[4]}%`;
  }
  return tokens;
}

const claro = bloco(":root");
const escuro = bloco(".dark");

function luminancia(hsl: string): number {
  const [h, s, l] = hsl.split(" ").map((n) => parseFloat(n));
  const c = (1 - Math.abs(2 * (l / 100) - 1)) * (s / 100);
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l / 100 - c / 2;
  const [r, g, b] =
    h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  const canal = (v: number) => {
    const srgb = v + m;
    return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * canal(r) + 0.7152 * canal(g) + 0.0722 * canal(b);
}

function contraste(a: string, b: string): number {
  const [claro_, escuro_] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
  return (claro_ + 0.05) / (escuro_ + 0.05);
}

describe("cores de texto por tema (E065/E067 do PLANO-150)", () => {
  it("laranja como texto passa 4,5:1 sobre card e muted nos dois temas", () => {
    for (const tema of [claro, escuro]) {
      expect(tema["primary-text"]).toBeTruthy();
      for (const fundo of ["card", "muted"]) {
        expect(contraste(tema["primary-text"], tema[fundo])).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it("azul como texto passa 4,5:1 sobre card e muted nos dois temas", () => {
    for (const tema of [claro, escuro]) {
      expect(tema["secondary-text"]).toBeTruthy();
      for (const fundo of ["card", "muted"]) {
        expect(contraste(tema["secondary-text"], tema[fundo])).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

<<<<<<< HEAD
  it("vermelho como texto passa 4,5:1 sobre card e muted nos dois temas", () => {
    for (const tema of [claro, escuro]) {
      expect(tema["destructive-text"]).toBeTruthy();
      for (const fundo of ["card", "muted"]) {
        expect(contraste(tema["destructive-text"], tema[fundo])).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it("text-primary, text-secondary e text-destructive leem a variante -text, e não a cor de fundo", () => {
    const textColor = tailwind.slice(tailwind.indexOf("textColor: {"));
    expect(textColor).toMatch(/textColor:\s*\{[\s\S]*?primary:\s*"hsl\(var\(--primary-text\)\)"/);
    expect(textColor).toMatch(/textColor:\s*\{[\s\S]*?secondary:\s*"hsl\(var\(--secondary-text\)\)"/);
    expect(textColor).toMatch(/textColor:\s*\{[\s\S]*?destructive:\s*"hsl\(var\(--destructive-text\)\)"/);
    expect(tailwind).toMatch(/primary:\s*\{\s*DEFAULT:\s*"hsl\(var\(--primary\)\)"/);
    expect(tailwind).toMatch(/secondary:\s*\{\s*DEFAULT:\s*"hsl\(var\(--secondary\)\)"/);
    expect(tailwind).toMatch(/destructive:\s*\{\s*DEFAULT:\s*"hsl\(var\(--destructive\)\)"/);
=======
  it("text-primary e text-secondary leem a variante -text, e não a cor de fundo", () => {
    const textColor = tailwind.slice(tailwind.indexOf("textColor: {"));
    expect(textColor).toMatch(/textColor:\s*\{[\s\S]*?primary:\s*"hsl\(var\(--primary-text\)\)"/);
    expect(textColor).toMatch(/textColor:\s*\{[\s\S]*?secondary:\s*"hsl\(var\(--secondary-text\)\)"/);
    expect(tailwind).toMatch(/primary:\s*\{\s*DEFAULT:\s*"hsl\(var\(--primary\)\)"/);
    expect(tailwind).toMatch(/secondary:\s*\{\s*DEFAULT:\s*"hsl\(var\(--secondary\)\)"/);
>>>>>>> origin/main
  });
});
