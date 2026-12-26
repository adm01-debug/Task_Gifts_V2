import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

// A barra Cancelar/Criar assinatura gruda no rodapé. O `bottom-4` deixava um
// buraco por onde o último campo aparecia, e em 375 px os dois botões não
// cabiam lado a lado.
const ARQUIVO = "src/pages/WebhookSubscriptionNew.tsx";

describe("barra de ação da nova assinatura", () => {
  const texto = readFileSync(resolve(process.cwd(), ARQUIVO), "utf-8");

  it("gruda no rodapé, sem buraco", () => {
    expect(texto).toContain("sticky bottom-0");
    expect(texto).not.toContain("sticky bottom-4");
  });

  it("empilha os botões no celular e alinha à direita a partir de sm", () => {
    expect(texto).toContain("flex flex-col-reverse items-stretch");
    expect(texto).toContain("sm:flex-row sm:items-center sm:justify-end");
  });

  it("a barra fica acima do conteúdo rolado", () => {
    expect(texto).toContain("z-10");
  });
});
