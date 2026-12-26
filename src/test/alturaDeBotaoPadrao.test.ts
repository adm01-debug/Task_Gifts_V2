import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

/**
 * O `Button` ja tem `size` para cada altura (sm 32, default 40, lg/xl 48,
 * icones 40/32/48). Escrever `h-12` ou `h-14` no `className` fura a escala,
 * entao a mesma tela mostra botoes de alturas diferentes.
 */
const EXTENSOES = /\.(tsx?|jsx?)$/;
const IGNORAR = /node_modules|dist|storybook-static|src\/test\/|src\/stories\//;

function arquivos(dir: string): string[] {
  return readdirSync(dir).flatMap((nome) => {
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) return arquivos(caminho);
    return EXTENSOES.test(nome) && !IGNORAR.test(caminho) ? [caminho] : [];
  });
}

/** Alturas escritas a mao dentro do className de um `<Button ...>`. */
function alturasManuais(texto: string): string[] {
  const achados: string[] = [];
  for (const m of texto.matchAll(/<Button\b[^>]*?className=(?:"([^"]*)"|\{`([^`]*)`\})/g)) {
    const classes = m[1] ?? m[2] ?? "";
    for (const alt of classes.match(/\bh-(1[2-9]|2[0-9])\b/g) ?? []) achados.push(alt);
  }
  return achados;
}

describe("altura de botao vem do size, nao do className", () => {
  it("nenhuma tela escreve h-12/h-14/h-16 em Button", () => {
    const culpados = arquivos("src")
      .map((c) => [c, alturasManuais(readFileSync(c, "utf-8"))] as const)
      .filter(([, a]) => a.length > 0);
    expect(culpados).toEqual([]);
  });

  it("o detector encontra altura escrita a mao", () => {
    expect(alturasManuais('<Button className="h-12 gap-2">x</Button>')).toEqual(["h-12"]);
    expect(alturasManuais('<Button size="lg" className="gap-2">x</Button>')).toEqual([]);
  });
});
