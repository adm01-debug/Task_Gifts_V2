import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

function arquivosFonte(dir: string, saida: string[] = []): string[] {
  for (const nome of readdirSync(dir)) {
    const completo = join(dir, nome);
    if (statSync(completo).isDirectory()) {
      if (completo.startsWith("src/test")) continue;
      arquivosFonte(completo, saida);
    } else if (/\.(tsx?|jsx?)$/.test(nome)) {
      saida.push(completo);
    }
  }
  return saida;
}

const CSS = readFileSync("src/index.css", "utf8");
const FONTE = arquivosFonte("src").map((a) => readFileSync(a, "utf8")).join("\n");

function classesDeclaradas(): string[] {
  const nomes = new Set<string>();
  for (const linha of CSS.split("\n")) {
    if (!/^\s*(\.[a-zA-Z]|\.dark \.)/.test(linha)) continue;
    for (const m of linha.matchAll(/\.([a-zA-Z][\w-]*)/g)) nomes.add(m[1]);
  }
  return [...nomes].filter((n) => !["dark", "light"].includes(n));
}

function classesAplicadasNoCss(): Set<string> {
  const nomes = new Set<string>();
  for (const m of CSS.matchAll(/@apply\s+([^;]+);/g)) {
    for (const classe of m[1].split(/\s+/)) nomes.add(classe.replace(/^[\w-]+:/, ""));
  }
  return nomes;
}

describe("classes declaradas no CSS", () => {
  it("toda classe declarada em src/index.css tem uso no codigo ou e base de outra classe", () => {
    const aplicadas = classesAplicadasNoCss();
    const orfas = classesDeclaradas().filter(
      (nome) => !aplicadas.has(nome) && !new RegExp(`(?<![\\w-])${nome}(?![\\w-])`).test(FONTE),
    );
    expect(orfas).toEqual([]);
  });
});
