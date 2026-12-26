import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

/**
 * A interface do Task Gifts nunca usa italico: o efeito cai mal no
 * minusculo e no numero, e aparecia em 58 pontos (selos, placares, XP).
 * O catalogo do Storybook (`src/stories`) e documentacao visual e nao
 * entra na regra.
 */
const EXTENSOES = /\.(tsx?|jsx?|css)$/;
const IGNORAR = /node_modules|dist|storybook-static|src\/test\/|src\/stories\//;

function arquivos(dir: string): string[] {
  return readdirSync(dir).flatMap((nome) => {
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) return arquivos(caminho);
    return EXTENSOES.test(nome) && !IGNORAR.test(caminho) ? [caminho] : [];
  });
}

/** Tokens `italic` de classe CSS (nao confunde com `not-italic` nem com texto). */
function italicos(texto: string): string[] {
  return [...texto.matchAll(/(?<![\w-])(italic)(?![\w-])/g)].map((m) => m[1]);
}

describe("italico fora da interface", () => {
  it("nenhum arquivo da interface aplica italic", () => {
    const comItalico = arquivos("src")
      .map((c) => [c, italicos(readFileSync(c, "utf-8"))] as const)
      .filter(([, achados]) => achados.length > 0);
    expect(comItalico).toEqual([]);
  });

  it("o detector reconhece italic e ignora not-italic", () => {
    expect(italicos('className="text-sm italic"')).toEqual(["italic"]);
    expect(italicos('className="not-italic"')).toEqual([]);
  });
});
