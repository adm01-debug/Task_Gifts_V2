import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

// O aviso "Rotação pendente" listava TODOS os nomes de chave numa linha; com
// muitas chaves virava um paredão de texto que empurrava a tabela para fora da
// tela em 375 px.
const ARQUIVO = "src/pages/ApiKeysAdmin.tsx";

describe("aviso de rotação de chaves", () => {
  const texto = readFileSync(resolve(process.cwd(), ARQUIVO), "utf-8");

  it("mostra no máximo três nomes e resume o resto", () => {
    expect(texto).toContain("stale.slice(0, 3)");
    expect(texto).toContain("e mais ${stale.length - 3}");
  });

  it("guarda a lista completa no title e deixa o nome quebrar", () => {
    expect(texto).toContain('title={stale.map((k) => k.name).join(", ")}');
    expect(texto).toContain("break-words");
  });
});
