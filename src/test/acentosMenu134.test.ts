import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const fonte = readFileSync(resolve(__dirname, "..", "lib", "routes.ts"), "utf8");

describe("E134 — menu, trilha e abas em português correto", () => {
  it("nenhum rótulo de rota ficou sem acento", () => {
    expect(fonte).not.toMatch(
      /abel: "[^"]*(Estatis|Chefao|Previsoes|previsoes|issoes|[Ll]eilao|Album|relampago|memoria|sequencia|Opinioes|acao|Relatorios|Permissoes|Seguranca)/
    );
  });

  it.each([
    "Estatísticas",
    "Chefão",
    "Previsões",
    "Leilão",
    "Álbum de figurinhas",
    "Quiz relâmpago",
    "Jogo da memória",
    "Jogo da sequência",
    "Minhas missões",
    "Opiniões",
    "Planos de ação",
    "Relatórios",
    "Permissões",
    "Segurança",
  ])("o rótulo %s está acentuado", (rotulo) => {
    expect(fonte).toContain(`"${rotulo}"`);
  });

  it("os grupos do menu também estão acentuados", () => {
    expect(fonte).toContain('gamificacao: "Gamificação"');
    expect(fonte).toContain('operacoes: "Operações"');
  });

  it("as chaves e os caminhos não mudaram", () => {
    for (const caminho of ['"/estatisticas"', '"/leilao"', '"/memoria"', '"/security"', '"/minhas-missoes"']) {
      expect(fonte).toContain(caminho);
    }
  });
});
