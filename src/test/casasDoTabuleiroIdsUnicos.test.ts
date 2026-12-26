import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

// Cada casa do tabuleiro é uma linha do editor. O id dos campos precisa conter
// a posição da linha: com id fixo todas as linhas repetiam board-tile-row-1 e o
// clique no rótulo "Tipo" focava sempre o campo da primeira casa.
const ARQUIVO = "src/components/board/BoardTileRow.tsx";

describe("editor de casa do tabuleiro", () => {
  const texto = readFileSync(resolve(process.cwd(), ARQUIVO), "utf-8");

  it("todo id e htmlFor usa a posição da linha", () => {
    const ids = [...texto.matchAll(/(?:id|htmlFor)="([^"]+)"/g)].map(([, v]) => v);
    expect(ids, "ids fixos voltaram").toEqual([]);
    const dinamicos = [...texto.matchAll(/(?:id|htmlFor)=\{`board-tile-\$\{[^}]+\}-\d`\}/g)];
    expect(dinamicos.length).toBe(10);
  });

  it("htmlFor de cada rótulo é igual ao id do seu campo", () => {
    const rotulos = [...texto.matchAll(/htmlFor=\{`([^`]+)`\}/g)].map(([, v]) => v);
    const campos = [...texto.matchAll(/(?<!htmlFor=)\bid=\{`([^`]+)`\}/g)].map(([, v]) => v);
    expect(rotulos.length).toBe(5);
    for (const r of rotulos) expect(campos).toContain(r);
  });
});
