import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

function arquivosTsx(dir: string, saida: string[] = []): string[] {
  for (const item of readdirSync(dir)) {
    const caminho = join(dir, item);
    if (statSync(caminho).isDirectory()) arquivosTsx(caminho, saida);
    else if (caminho.endsWith(".tsx")) saida.push(caminho);
  }
  return saida;
}

const raiz = resolve(__dirname, "..");
const todos = arquivosTsx(raiz);

describe("brilhos e desfoques decorativos", () => {
  it("a casca das telas de trabalho nao usa brilho no icone do titulo", () => {
    const casca = readFileSync(resolve(raiz, "components/navigation/PageShell.tsx"), "utf8");
    expect(casca).not.toContain("text-primary shadow-glow-primary");
  });

  it("nenhum arquivo usa backdrop-blur-3xl, que nao existe na escala", () => {
    const culpados = todos
      .filter((arquivo) => readFileSync(arquivo, "utf8").includes("backdrop-blur-3xl"))
      .map((arquivo) => arquivo.replace(raiz, "src"));
    expect(culpados).toEqual([]);
  });
});
