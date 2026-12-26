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

describe("brilhos com variavel de cor valida", () => {
  it("nenhum arquivo usa --primary-rgb, que nao existe no tema", () => {
    const raiz = resolve(__dirname, "..");
    const culpados = arquivosTsx(raiz)
      .filter((arquivo) => readFileSync(arquivo, "utf8").includes("--primary-rgb"))
      .map((arquivo) => arquivo.replace(raiz, "src"));
    expect(culpados).toEqual([]);
  });

  it("o tema mantem o token de brilho usado no lugar", () => {
    const css = readFileSync(resolve(__dirname, "../index.css"), "utf8");
    expect(css).toContain("--shadow-glow-primary:");
  });
});
