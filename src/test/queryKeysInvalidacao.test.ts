import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * invalidateQueries com uma chave que nenhuma query usa não dá erro nenhum:
 * o TanStack Query simplesmente não encontra nada para invalidar. A tela
 * continua mostrando o valor velho (XP, moedas, nível) até o usuário recarregar.
 */
const raiz = resolve(__dirname, "../..");

function arquivos(dir: string): string[] {
  return readdirSync(dir).flatMap((nome) => {
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) {
      return ["stories", "test", "tests"].includes(nome) ? [] : arquivos(caminho);
    }
    return /\.tsx?$/.test(nome) ? [caminho] : [];
  });
}

const fontes = arquivos(join(raiz, "src")).map((f) => ({ f, txt: readFileSync(f, "utf8") }));

// Só conta como raiz de query o queryKey de uma LEITURA. Incluir as linhas de
// invalidateQueries/removeQueries aqui tornaria o teste circular: a chave errada
// validaria a si mesma.
const ESCRITA = /(invalidate|remove|cancel|reset|refetch)Queries\(/;
const raizesDeQuery = new Set<string>();
for (const { txt } of fontes) {
  for (const linha of txt.split("\n")) {
    if (ESCRITA.test(linha)) continue;
    for (const m of linha.matchAll(/queryKey:\s*\[\s*"([a-zA-Z0-9_-]+)"/g)) raizesDeQuery.add(m[1]);
    for (const m of linha.matchAll(/all:\s*\[\s*"([a-zA-Z0-9_-]+)"/g)) raizesDeQuery.add(m[1]);
  }
}

describe("chaves de invalidação do TanStack Query", () => {
  it("toda invalidateQueries aponta para uma raiz de query que existe", () => {
    const orfas: string[] = [];
    for (const { f, txt } of fontes) {
      txt.split("\n").forEach((linha, i) => {
        for (const m of linha.matchAll(/invalidateQueries\(\{\s*queryKey:\s*\[\s*"([a-zA-Z0-9_-]+)"/g)) {
          if (!raizesDeQuery.has(m[1])) {
            orfas.push(`${f.replace(`${raiz}/`, "")}:${i + 1} -> ["${m[1]}"]`);
          }
        }
      });
    }
    expect(orfas).toEqual([]);
  });

  it("a raiz das queries de perfil é a do profileKeys", () => {
    const useProfiles = readFileSync(join(raiz, "src/hooks/useProfiles.ts"), "utf8");
    expect(useProfiles).toMatch(/all:\s*\["profiles"\]/);
    expect(raizesDeQuery.has("profiles")).toBe(true);
  });
});
