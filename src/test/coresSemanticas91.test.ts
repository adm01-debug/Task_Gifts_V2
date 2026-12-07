import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Etapa 91: cores de estado saem de tokens (success/warning/destructive/medal),
 * nunca da paleta crua do Tailwind. Verde, vermelho, ambar, laranja, esmeralda,
 * lima e rosa sao proibidos; rosa e roxo de "social" e "raridade" continuam
 * como paleta de decoracao (nao comunicam estado).
 */
const FAMILIAS_PROIBIDAS =
  /(?:bg|text|border|ring|from|via|to|fill|stroke|shadow|outline|decoration)-(?:green|red|amber|yellow|orange|emerald|lime|rose)-\d{2,3}/;

function arquivos(dir: string, extensoes: RegExp): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entrada) => {
    const caminho = join(dir, entrada.name);
    if (entrada.isDirectory()) return arquivos(caminho, extensoes);
    return extensoes.test(entrada.name) ? [caminho] : [];
  });
}

describe("cores semanticas (etapa 91)", () => {
  const raiz = resolve(process.cwd(), "src");

  it("nenhum arquivo usa cor crua para estado", () => {
    const infratores = arquivos(raiz, /\.(ts|tsx)$/)
      .filter((arquivo) => !arquivo.replace(/\\/g, "/").includes("/test/"))
      .filter((arquivo) => FAMILIAS_PROIBIDAS.test(readFileSync(arquivo, "utf8")))
      .map((arquivo) => arquivo.slice(raiz.length + 1));
    expect(infratores).toEqual([]);
  });

  it("os tokens de medalha existem e sao usados", () => {
    const css = readFileSync(resolve(process.cwd(), "src/index.css"), "utf8");
    const config = readFileSync(resolve(process.cwd(), "tailwind.config.ts"), "utf8");
    for (const token of ["--medal-ouro", "--medal-ouro-forte", "--medal-bronze"]) {
      expect(css).toContain(token);
      expect(config).toContain(token);
    }
  });
});
