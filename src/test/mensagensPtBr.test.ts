import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * getErrorMessage (src/lib/errorMessages.ts:58) devolve a mensagem original
 * quando ela é curta e sem termo técnico — então todo `throw new Error("...")`
 * de service/hook chega ao usuário dentro do toast, do jeito que foi escrito.
 * Num produto PT-BR, mensagem em inglês é bug de UI.
 */
const raiz = resolve(__dirname, "../..");
const PREFIXOS_EM_INGLES = /throw new Error\(\s*["'](Failed |User not |Not authenticated|No user|Invalid |Missing |Unauthorized|Cannot |Could not )/;

function arquivos(dir: string): string[] {
  return readdirSync(dir).flatMap((nome) => {
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) {
      return ["stories", "test", "tests"].includes(nome) ? [] : arquivos(caminho);
    }
    return /\.tsx?$/.test(nome) ? [caminho] : [];
  });
}

describe("mensagens de erro que chegam ao usuário", () => {
  it("services e hooks não lançam Error com texto em inglês", () => {
    const emIngles: string[] = [];
    for (const dir of ["src/services", "src/hooks"]) {
      for (const arquivo of arquivos(join(raiz, dir))) {
        readFileSync(arquivo, "utf8")
          .split("\n")
          .forEach((linha, i) => {
            if (PREFIXOS_EM_INGLES.test(linha)) {
              emIngles.push(`${arquivo.replace(`${raiz}/`, "")}:${i + 1} ${linha.trim().slice(0, 70)}`);
            }
          });
      }
    }
    expect(emIngles).toEqual([]);
  });
});
