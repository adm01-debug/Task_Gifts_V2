import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

/**
 * Card e botao sao usados em toda a aplicacao: o que esta na base vale em
 * centenas de telas. Estas regras travam o desenho calmo acordado —
 * elevacao por sombra (nao por deslocamento) e peso semibold no texto.
 */
const botao = readFileSync("src/components/ui/button.tsx", "utf-8");
const card = readFileSync("src/components/ui/card.tsx", "utf-8");

describe("botao base", () => {
  it("nao usa peso bold como padrao nem desloca ao passar o mouse", () => {
    expect(botao).toMatch(/text-sm font-semibold/);
    expect(botao).not.toMatch(/hover:-translate/);
    expect(botao).not.toMatch(/hover:scale/);
  });
});

describe("card base", () => {
  it("eleva por sombra, sem fazer o card pular", () => {
    expect(card).not.toMatch(/hover:-translate/);
  });

  it("usa respiro menor no celular e p-6 a partir de sm", () => {
    expect(card).toMatch(/p-4 sm:p-6/);
    expect(card).toMatch(/sm:pt-0/);
    expect(card).not.toMatch(/p-6 pt-0/);
  });
});
