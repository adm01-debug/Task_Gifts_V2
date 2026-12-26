import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

// O cabeçalho do resumo semanal junta 4 selos e o botão "Marcar como
// revisado". Em 375 px eles quebravam em duas linhas desalinhadas e o botão
// ficava sozinho; agora é grid de 2 colunas no celular e linha a partir de sm.
const ARQUIVO = "src/pages/SecurityDigests.tsx";

describe("cartão de resumo semanal", () => {
  const texto = readFileSync(resolve(process.cwd(), ARQUIVO), "utf-8");

  it("os selos formam grid no celular e linha a partir de sm", () => {
    expect(texto).toContain(
      "grid grid-cols-2 items-center gap-2 sm:flex sm:flex-wrap",
    );
  });

  it("o título pode quebrar linha sem estourar o cartão", () => {
    expect(texto).toContain('min-w-0');
    expect(texto).toContain('text-lg break-words');
  });

  it("o rótulo do botão não empurra o selo vizinho", () => {
    expect(texto).toContain('<span className="truncate">Marcar como revisado</span>');
  });
});
