import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

// Etapa 86 do PLANO-200-ETAPAS: vocabulario de copy PT-BR.
const RAIZ = path.resolve(__dirname, "..", "..");

function arquivos(dir: string, saida: string[] = []): string[] {
  for (const e of fs.readdirSync(path.join(RAIZ, dir), { withFileTypes: true })) {
    const rel = `${dir}/${e.name}`;
    if (e.isDirectory()) arquivos(rel, saida);
    else if (/\.(ts|tsx)$/.test(e.name) && !/(^|\/)(test|tests|stories)\//.test(rel)) saida.push(rel);
  }
  return saida;
}

const fonte = (rel: string) =>
  fs
    .readFileSync(path.join(RAIZ, rel), "utf-8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "");

const com = (termo: RegExp) => arquivos("src").filter((rel) => termo.test(fonte(rel)));

describe("copy de botoes e mensagens", () => {
  it("nao usa Abortar nem SINCRONIZANDO na interface", () => {
    expect(com(/\b(Abortar|SINCRONIZANDO)\b/)).toEqual([]);
  });

  it("usa Cancelar como rotulo de acao de saida", () => {
    expect(com(/>\s*Cancelar\s*</).length).toBeGreaterThan(0);
  });

  it("retry em frase e Tente novamente, nao Tentar novamente", () => {
    expect(com(/[.!?…]\s+Tentar novamente/)).toEqual([]);
  });
});
