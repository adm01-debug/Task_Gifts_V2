import { readFileSync } from "fs";
import { resolve } from "path";
import { describe, expect, it } from "vitest";

const indexCss = readFileSync(resolve(__dirname, "../index.css"), "utf8");
const semComentarios = indexCss.replace(/\/\*[\s\S]*?\*\//g, "");

describe("Foco visível em cores forçadas (etapa 96)", () => {
  it("nunca usa outline none no :focus-visible global", () => {
    const bloco = semComentarios.slice(
      semComentarios.indexOf(":focus-visible {"),
    );
    const regraBase = bloco.slice(0, bloco.indexOf("}"));
    expect(regraBase).not.toMatch(/outline:\s*none/);
    expect(regraBase).toMatch(/outline:\s*2px solid transparent/);
  });

  it("declara contorno de sistema dentro de forced-colors", () => {
    const indice = semComentarios.indexOf("@media (forced-colors: active)");
    expect(indice).toBeGreaterThan(-1);
    const bloco = semComentarios.slice(indice);
    expect(bloco.slice(0, bloco.indexOf("}\n  }"))).toMatch(
      /outline:\s*2px solid Highlight/,
    );
  });

  it("mantém o anel interno em containers que cortam o anel externo", () => {
    expect(semComentarios).toMatch(/\[data-clip\][\s\S]*?outline-offset:\s*-2px/);
  });

  it("regras de foco específicas não vêm depois do override de cores forçadas", () => {
    const indiceForced = semComentarios.indexOf("@media (forced-colors: active)");
    expect(semComentarios.indexOf("button:focus-visible")).toBeLessThan(indiceForced);
    expect(semComentarios.indexOf("input:focus-visible")).toBeLessThan(indiceForced);
  });
});
