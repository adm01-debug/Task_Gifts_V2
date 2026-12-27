import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const config = readFileSync(resolve(process.cwd(), "eslint.config.js"), "utf8");

describe("E147 — o lint barra cor crua e tamanho fora da escala", () => {
  it("declara no-restricted-syntax como erro", () => {
    expect(config).toContain('"no-restricted-syntax"');
    expect(config).toMatch(/"no-restricted-syntax":\s*\[\s*"error"/);
  });

  it.each([
    ["paleta crua do Tailwind", "blue-"],
    ["cor em hexadecimal", "#[0-9a-fA-F]"],
    ["tamanho fora da escala", "text-(3|4|5|6|7|8|9)xl"],
    ["tamanho arbitrario", "text-\\\\["],
    ["peso fora da escala", "font-black"],
    ["raio arbitrario", "rounded-\\\\["],
    ["sombra arbitraria", "shadow-\\\\["],
    ["camada arbitraria", "z-\\\\["],
  ])("cobre %s", (_nome, trecho) => {
    expect(config).toContain(trecho);
  });

  it("vale para literal e para template (className dinâmica)", () => {
    const paraLiteral = (config.match(/selector: "Literal\[/g) ?? []).length;
    const paraTemplate = (config.match(/selector: "TemplateElement\[/g) ?? []).length;
    expect(paraLiteral).toBeGreaterThanOrEqual(8);
    expect(paraTemplate).toBe(paraLiteral);
  });

  it("não se aplica a arquivos de teste, que montam className de propósito", () => {
    expect(config).toContain("ignores: TEST_FILES");
  });
});
