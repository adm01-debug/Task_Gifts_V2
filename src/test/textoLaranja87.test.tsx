import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

/**
 * E087 do PLANO-150: sobre o laranja (`bg-primary`) o texto e o branco de
 * `text-primary-foreground` em todo tema. O `dark:text-background` que existia
 * aqui puxava o quase-preto do fundo e derrubava o contraste para 3,31:1.
 */

const RAIZ = path.resolve(__dirname, "..", "..", "src");

function arquivosTsx(dir: string, saida: string[] = []): string[] {
  for (const entrada of fs.readdirSync(dir, { withFileTypes: true })) {
    const completo = path.join(dir, entrada.name);
    if (entrada.isDirectory()) arquivosTsx(completo, saida);
    else if (entrada.name.endsWith(".tsx")) saida.push(completo);
  }
  return saida;
}

describe("E087 texto sobre o laranja", () => {
  it("nao sobrou dark:text-background em .tsx", () => {
    const ofensores = arquivosTsx(RAIZ)
      .filter((arquivo) => fs.readFileSync(arquivo, "utf8").includes("dark:text-background"))
      .map((arquivo) => path.relative(RAIZ, arquivo));
    expect(ofensores).toEqual([]);
  });

  it("quem usa bg-primary mantem um texto legivel ao lado", () => {
    const semTexto: string[] = [];
    for (const arquivo of arquivosTsx(RAIZ)) {
      if (/\.test\./.test(arquivo)) continue;
      for (const linha of fs.readFileSync(arquivo, "utf8").split("\n")) {
        if (!linha.includes("bg-primary")) continue;
        if (linha.includes("text-primary-foreground") || linha.includes("text-white")) continue;
        semTexto.push(`${path.relative(RAIZ, arquivo)}: ${linha.trim().slice(0, 90)}`);
      }
    }
    expect(semTexto).toEqual([]);
  });
});
