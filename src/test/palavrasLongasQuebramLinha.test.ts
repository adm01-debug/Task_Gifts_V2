import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/**
 * Nome de pessoa, trilha, desafio ou baralho vem do banco e pode ter uma
 * palavra comprida sem espaco (sobrenome, apelido, slug). Sem quebra, ele
 * empurra a tela em 375 px. Estes sao os pontos que exibem esse tipo de texto.
 */
const TELAS: Array<{ arquivo: string; trecho: string }> = [
  { arquivo: "src/pages/MemoryGamePage.tsx", trecho: "deck.title" },
  { arquivo: "src/pages/MemoryGamePage.tsx", trecho: "deck.description" },
  { arquivo: "src/pages/BossBattlePage.tsx", trecho: "activeBattle.title" },
  { arquivo: "src/pages/BoardTrailPage.tsx", trecho: "trail?.title" },
];

describe("palavras longas quebram linha", () => {
  for (const { arquivo, trecho } of TELAS) {
    it(`${arquivo} quebra a linha de ${trecho}`, () => {
      const fonte = readFileSync(arquivo, "utf-8");
      const posicao = fonte.indexOf(trecho);
      expect(posicao, `trecho ${trecho}`).toBeGreaterThan(-1);
      // a tag que exibe o texto comeca antes dele e termina no primeiro ">"
      const abertura = fonte.lastIndexOf("<", posicao);
      const tag = fonte.slice(abertura, fonte.indexOf(">", posicao));
      expect(tag).toMatch(/break-words|break-all/);
    });
  }
});
