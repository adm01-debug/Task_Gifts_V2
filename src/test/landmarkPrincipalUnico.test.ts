import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

/**
 * Etapa 134 do plano de UX: rede de seguranca contra `main` aninhado.
 * O PageShell ja abre a regiao principal (<main id="main-content">), entao
 * qualquer pagina que o use nao pode abrir outro <main>. Tambem nao pode
 * haver mais de um <main> no mesmo arquivo de pagina.
 */

function arquivosTsx(dir: string, acc: string[] = []): string[] {
  for (const nome of readdirSync(dir)) {
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) arquivosTsx(caminho, acc);
    else if (nome.endsWith(".tsx")) acc.push(caminho);
  }
  return acc;
}

const paginas = arquivosTsx(join(process.cwd(), "src", "pages")).map((caminho) => ({
  caminho: caminho.replace(process.cwd(), ""),
  fonte: readFileSync(caminho, "utf8"),
}));

const ABRE_MAIN = /<main[\s>]/;
const USO_SHELL = /<PageShell[\s>]/;

describe("landmark principal nas paginas", () => {
  it("pagina que usa PageShell nao abre <main> proprio", () => {
    const violacoes = paginas
      .filter(({ fonte }) => USO_SHELL.test(fonte) && ABRE_MAIN.test(fonte))
      .map(({ caminho }) => caminho);
    expect(violacoes).toEqual([]);
  });

  it("nenhuma pagina abre mais de um <main>", () => {
    const violacoes = paginas
      .filter(({ fonte }) => (fonte.match(/<main[\s>]/g) ?? []).length > 1)
      .map(({ caminho }) => caminho);
    expect(violacoes).toEqual([]);
  });

  it("o <main> de cada pagina tem id=main-content", () => {
    const violacoes = paginas
      .filter(({ fonte }) => ABRE_MAIN.test(fonte) && !/<main[^>]*\sid="main-content"/.test(fonte))
      .map(({ caminho }) => caminho);
    expect(violacoes).toEqual([]);
  });
});
