import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * Etapa 92 do PLANO-200-ETAPAS: --input é o contorno de controle (Input,
 * Select, Textarea), não decoração. A WCAG 2.2 (1.4.11) pede 3:1 contra a
 * superfície ao lado; medir só contra --background deixava passar reprovação
 * dentro de dialog (--popover) e de blocos --muted, onde metade dos formulários
 * de admin vive.
 */

const css = readFileSync(resolve(__dirname, "../../src/index.css"), "utf8");

function hsl(token: string, bloco: string): [number, number, number] {
  // \b impede que --input case com --input-foreground/--input-background.
  const trecho = bloco.slice(bloco.search(new RegExp(`--${token.replace(/^--/, "")}\\b`)));
  const m = trecho.match(/--[\w-]+:\s*(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)%\s+(\d+(?:\.\d+)?)%/);
  if (!m) throw new Error(`token ${token} ausente`);
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

function luminancia([h, s, l]: [number, number, number]): number {
  const sat = s / 100;
  const lum = l / 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = sat * Math.min(lum, 1 - lum);
  const f = (n: number) => lum - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  const canal = (v: number) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * canal(f(0)) + 0.7152 * canal(f(8)) + 0.0722 * canal(f(4));
}

function contraste(a: [number, number, number], b: [number, number, number]): number {
  const [x, y] = [luminancia(a), luminancia(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

const raiz = css.slice(0, css.indexOf("\n  .dark {"));
const escuro = css.slice(css.indexOf("\n  .dark {"));

describe("contraste do contorno de campo", () => {
  for (const [tema, bloco] of [
    ["claro", raiz],
    ["escuro", escuro],
  ] as const) {
    it(`--input atinge 3:1 em todas as superfícies (${tema})`, () => {
      const campo = hsl("--input", bloco);
      for (const superficie of ["--background", "--card", "--popover", "--muted"]) {
        const fundo = hsl(superficie, bloco);
        expect(contraste(campo, fundo), `${superficie} (${tema})`).toBeGreaterThanOrEqual(3);
      }
    });
  }

  it("--border segue suave, sem virar contorno pesado em cards", () => {
    expect(hsl("--border", raiz)[2]).toBeGreaterThan(70);
    expect(hsl("--border", escuro)[2]).toBeLessThan(30);
  });

  it("o campo com texto dentro usa fundo legível, não o contorno", () => {
    const campo = readFileSync("src/components/ui/input.tsx", "utf-8");
    expect(campo).toContain("bg-background");
    expect(campo).not.toMatch(/border-input[^"\n]*bg-input|bg-input/);
  });
});
