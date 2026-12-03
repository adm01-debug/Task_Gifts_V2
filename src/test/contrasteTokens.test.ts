import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import { getContrastRatio } from "@/utils/colorContrast";

/**
 * Trava o contraste dos tokens de cor de src/index.css contra WCAG 2.2 AA.
 * O botão primário (ui/button.tsx, variante default) usa bg-primary com
 * text-primary-foreground no claro e dark:text-background no escuro.
 */
const css = readFileSync(resolve(__dirname, "../index.css"), "utf8");

function tokens(bloco: ":root" | ".dark"): Record<string, string> {
  const inicio = css.indexOf(`${bloco} {`);
  expect(inicio).toBeGreaterThan(-1);
  const fim = css.indexOf("}", inicio);
  const corpo = css.slice(inicio, fim);
  const mapa: Record<string, string> = {};
  for (const [, nome, valor] of corpo.matchAll(/--([a-z-]+):\s*(\d+(?:\.\d+)?\s+\d+(?:\.\d+)?%\s+\d+(?:\.\d+)?%)\s*;/g)) {
    mapa[nome] = valor;
  }
  return mapa;
}

const claro = tokens(":root");
const escuro = tokens(".dark");

describe("contraste dos tokens de cor (WCAG 2.2 AA)", () => {
  it("tema claro: texto do botão primário tem 4,5:1 sobre o primário", () => {
    expect(getContrastRatio(claro["primary-foreground"], claro.primary)).toBeGreaterThanOrEqual(4.5);
  });

  it("tema claro: text-primary (links) tem 4,5:1 sobre background e card", () => {
    expect(getContrastRatio(claro.primary, claro.background)).toBeGreaterThanOrEqual(4.5);
    expect(getContrastRatio(claro.primary, claro.card)).toBeGreaterThanOrEqual(4.5);
  });

  it("tema escuro: botão primário tem 4,5:1 entre o texto e o fundo", () => {
    expect(getContrastRatio(escuro["primary-foreground"], escuro.primary)).toBeGreaterThanOrEqual(4.5);
  });

  it("tema escuro: os três stops do gradiente hero passam com o texto do botão", () => {
    for (const stop of ["primary", "accent", "secondary"] as const) {
      expect(getContrastRatio(escuro["primary-foreground"], escuro[stop])).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("botão primário e hero não trocam a cor do texto por tema (a superfície deixou de ser clara)", () => {
    const botao = readFileSync(resolve(__dirname, "../components/ui/button.tsx"), "utf8");
    expect(botao).not.toMatch(/bg-primary[^"]*dark:text-background/);
    expect(botao).not.toMatch(/text-white dark:text-background/);
  });

  it("tema escuro: o texto de link usa --link, 4,5:1 sobre background e card", () => {
    expect(escuro.link).toBeDefined();
    expect(claro.link).toBeDefined();
    expect(getContrastRatio(escuro.link, escuro.background)).toBeGreaterThanOrEqual(4.5);
    expect(getContrastRatio(escuro.link, escuro.card)).toBeGreaterThanOrEqual(4.5);
    expect(getContrastRatio(claro.link, claro.background)).toBeGreaterThanOrEqual(4.5);
    expect(css).toMatch(/\.dark a:not\(\[class\*="bg-"\]\)[^{]*\{\s*color: hsl\(var\(--link\)\);/);
  });

  it("texto do botão de sucesso tem 4,5:1 nos dois temas", () => {
    expect(getContrastRatio(claro["success-foreground"], claro.success)).toBeGreaterThanOrEqual(4.5);
    expect(getContrastRatio(escuro["success-foreground"], escuro.success)).toBeGreaterThanOrEqual(4.5);
  });

  it("placeholder não usa opacidade reduzida (era 2,98:1 no claro)", () => {
    const css = readFileSync(resolve(__dirname, "../index.css"), "utf8");
    expect(css).not.toMatch(/placeholder:text-muted-foreground\/\d+/);
    expect(css).not.toMatch(/\.text-low-contrast \{\s*@apply text-muted-foreground\/\d+/);
  });

  it("os dois temas mantêm --ring alinhado ao --primary", () => {
    expect(claro.ring).toBe(claro.primary);
    expect(escuro.ring).toBe(escuro.primary);
  });
});
