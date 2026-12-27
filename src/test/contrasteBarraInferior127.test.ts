import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Etapa 127: o rótulo inativo da barra inferior tinha 3,68:1 no tema claro —
 * `text-muted-foreground` (40% de luminância) reduzido a 75% de opacidade sobre
 * um card translúcido de 70%. Abaixo de 4,5:1 em 12 px, que é o mínimo para
 * texto pequeno.
 */
const fonte = (caminho: string) => readFileSync(resolve(process.cwd(), caminho), "utf-8");

/** Luminância relativa WCAG 2.1 de um hsl em graus/porcentagem. */
function hslParaRgb(h: number, s: number, l: number): [number, number, number] {
  const sat = s / 100;
  const lum = l / 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = sat * Math.min(lum, 1 - lum);
  const f = (n: number) => lum - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0), f(8), f(4)];
}

function luminancia(rgb: [number, number, number]): number {
  const [r, g, b] = rgb;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contraste(frente: [number, number, number], fundo: [number, number, number]): number {
  const a = luminancia(frente);
  const b = luminancia(fundo);
  const [claro, escuro] = a > b ? [a, b] : [b, a];
  return (claro + 0.05) / (escuro + 0.05);
}

/** Mistura `cor` sobre `base` com a opacidade informada (composição alfa). */
function misturar(
  cor: [number, number, number],
  base: [number, number, number],
  alfa: number,
): [number, number, number] {
  return [0, 1, 2].map((i) => cor[i] * alfa + base[i] * (1 - alfa)) as [number, number, number];
}

// Tokens de src/index.css (:root e .dark): card, muted-foreground e o novo
// --nav-label, que é a cor do rótulo inativo da barra.
const TEMAS = {
  claro: {
    card: hslParaRgb(0, 0, 100),
    pilula: () => misturar(hslParaRgb(24, 95, 34), hslParaRgb(0, 0, 100), 0.12),
    muted: hslParaRgb(225, 22, 18),
    legado: hslParaRgb(225, 22, 40),
  },
  escuro: {
    card: hslParaRgb(228, 30, 10),
    pilula: () => misturar(hslParaRgb(24, 95, 34), hslParaRgb(228, 30, 10), 0.12),
    muted: hslParaRgb(220, 18, 72),
    legado: hslParaRgb(220, 18, 70),
  },
};

describe("etapa 127 - contraste dos rótulos da barra inferior", () => {
  it("a barra usa card opaco (sem alpha) para o rótulo não herdar o fundo da página", () => {
    const nav = fonte("src/components/mobile/MobileBottomNav.tsx");
    expect(nav).not.toContain("bg-card/70");
    expect(nav).toContain('"bg-card",');
  });

  it("o rótulo inativo não é reduzido por opacidade", () => {
    const nav = fonte("src/components/mobile/MobileBottomNav.tsx");
    expect(nav).not.toMatch(/opacity:\s*active\s*\?\s*1\s*:\s*0\.\d+/);
  });

  it("o rótulo inativo usa o token --nav-label, não muted-foreground", () => {
    const nav = fonte("src/components/mobile/MobileBottomNav.tsx");
    expect(nav).toContain("text-muted-foreground-nav");
    expect(nav, "rótulo voltou ao muted-foreground (2,59:1 no claro)").not.toMatch(
      /"text-primary[^"]*"\s*:\s*"text-muted-foreground[^"-]/,
    );
    const css = fonte("src/index.css");
    expect(css).toContain("--nav-label: 225 22% 18%");
    expect(css).toContain("--nav-label: 220 18% 72%");
  });

  it.each(Object.entries(TEMAS))("o rótulo inativo chega a 4,5:1 no tema %s", (_, tema) => {
    const sobreCard = contraste(tema.muted, tema.card);
    expect(sobreCard, `sobre o card: ${sobreCard.toFixed(2)}:1`).toBeGreaterThanOrEqual(4.5);
    // o item ativo tem pílula bg-primary/12 e o rótulo inativo ao lado pode
    // cair sobre ela quando a barra aperta: o pior fundo claro do conjunto.
    const sobrePilula = contraste(tema.muted, tema.pilula());
    expect(sobrePilula, `sobre a pílula: ${sobrePilula.toFixed(2)}:1`).toBeGreaterThanOrEqual(4.5);
  });

  it("sem a correção, o claro ficava abaixo de 4,5:1 (rótulo a 75% sobre card a 70%)", () => {
    const cardSobrePagina = misturar(TEMAS.claro.card, hslParaRgb(40, 20, 97), 0.7);
    const rotuloAntigo = misturar(TEMAS.claro.legado, cardSobrePagina, 0.75);
    expect(contraste(rotuloAntigo, cardSobrePagina)).toBeLessThan(4.5);
  });
});
