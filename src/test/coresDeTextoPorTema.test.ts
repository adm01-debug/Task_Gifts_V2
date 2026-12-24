import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, test } from "vitest";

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

  it("vermelho como texto passa 4,5:1 sobre card e muted nos dois temas", () => {
    for (const tema of [claro, escuro]) {
      expect(tema["destructive-text"]).toBeTruthy();
      for (const fundo of ["card", "muted"]) {
        expect(contraste(tema["destructive-text"], tema[fundo])).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it("verde de sucesso passa 4,5:1 no tema claro, inclusive sobre o fundo suave", () => {
    // fundo suave = success a 10% sobre o card branco (composicao em HSL de luminosidade)
    const suave = `150 70% ${parseFloat(claro["success"].split(" ")[2]) * 0.1 + 90}%`;
    for (const fundo of [claro["card"], claro["muted"], suave]) {
      expect(contraste(claro["success"], fundo)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("declara todas as cores usadas pelo codigo, nos dois temas (E069/E070)", () => {
    // xp/coins/streak sao usados so como icone e texto direto sobre o fundo da
    // pagina, nunca como fundo solido — por isso o contraste e medido contra o
    // card e o muted, nao contra eles mesmos.
    for (const tema of [claro, escuro]) {
      for (const token of ["xp", "coins", "streak"]) {
        expect(tema[token], token).toBeTruthy();
        for (const fundo of [tema["card"], tema["muted"]]) {
          expect(contraste(tema[token], fundo), token).toBeGreaterThanOrEqual(4.5);
        }
      }
      // prata e bronze sao fundo do podio: o texto por cima precisa passar.
      for (const token of ["silver", "bronze", "xp", "coins", "streak"]) {
        expect(tema[token], token).toBeTruthy();
        expect(contraste(tema[`${token}-foreground`], tema[token]), token).toBeGreaterThanOrEqual(4.5);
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

    // E072: azul de informacao existe com nome semantico e usa a mesma
    // variante -text de secondary, para nao voltar a ser azul cru.
    expect(tailwind).toMatch(/info:\s*\{\s*DEFAULT:\s*"hsl\(var\(--secondary\)\)"/);
    expect(textColor).toMatch(/info:\s*"hsl\(var\(--secondary-text\)\)"/);
  });
});

test("E075: nao sobrou sombra fora dos tres niveis", async () => {
  const fontes = execSync(
    "grep -rlE 'shadow-(xl|2xl|3xl|inner)' src --include=*.tsx || true",
  ).toString();
  expect(fontes.trim()).toBe("");
});

test("E076: nao ha camada numerica solta", async () => {
  const fontes = execSync(
    "grep -rnE 'z-\\[[0-9]+\\]' src --include=*.tsx || true",
  ).toString();
  expect(fontes.trim()).toBe("");
});
