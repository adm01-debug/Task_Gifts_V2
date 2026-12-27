import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

// Cada disparo de burn-rate tem selo de severidade, texto e duas ações. Em
// 375 px o título longo empurrava o selo para a linha de baixo e os três
// elementos ficavam desalinhados.
const ARQUIVO = "src/pages/BurnRate.tsx";

describe("lista de disparos do burn-rate", () => {
  const texto = readFileSync(resolve(process.cwd(), ARQUIVO), "utf-8");

  it("no celular o texto ocupa a linha inteira abaixo do selo", () => {
    expect(texto).toContain(
      "flex flex-wrap items-start gap-3 sm:flex-nowrap",
    );
    expect(texto).toContain(
      "order-last w-full min-w-0 text-sm sm:order-none sm:w-auto sm:flex-1",
    );
  });

  it("o selo e as ações não encolhem", () => {
    expect(texto).toContain("shrink-0 ${a.severity");
    expect(texto).toContain("flex shrink-0 flex-col gap-1");
  });
});
