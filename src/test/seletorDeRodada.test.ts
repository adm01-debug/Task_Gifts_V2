import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

// Tabuleiro, guerra e chefe escolhem a rodada com uma fila de botões. A regra
// (backlog do PLANO-150) é a mesma nos três: 44 px de altura para o toque e
// texto alinhado à esquerda, senão o título longo centraliza e sai do botão.
const TELAS = [
  "src/pages/BoardTrailPage.tsx",
  "src/pages/BossBattlePage.tsx",
  "src/pages/DepartmentWarPage.tsx",
];

const REGRAS = ["min-h-[44px]", "max-w-full", "text-left"];

describe("seletor de rodada", () => {
  it.each(TELAS)("%s usa a altura e o alinhamento padrão", (arquivo) => {
    const texto = readFileSync(resolve(process.cwd(), arquivo), "utf-8");
    const seletores = [...texto.matchAll(/className=\{?"([^"]*min-h-\[44px\][^"]*)"/g)];
    expect(seletores.length, `${arquivo}: nenhum botão de rodada encontrado`).toBeGreaterThan(0);
    for (const [, classes] of seletores) {
      for (const regra of REGRAS) {
        expect(classes, `${arquivo}: falta ${regra}`).toContain(regra);
      }
    }
  });
});
