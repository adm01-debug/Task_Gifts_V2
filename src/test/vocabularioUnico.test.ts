import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { TERMS } from "@/lib/copy";

function arquivos(dir: string, extensoes: RegExp): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entrada) => {
    const caminho = join(dir, entrada.name);
    if (entrada.isDirectory()) return arquivos(caminho, extensoes);
    return extensoes.test(entrada.name) ? [caminho] : [];
  });
}

describe("vocabulario unico", () => {
  const raiz = resolve(process.cwd(), "src");

  it("fonte e marca nao usam vocabulario antigo nem marca trocada", () => {
    const alvos = /\bTokens\b|Tesouro Acumulado|\| Gamify|Gamify your work/;
    const infratores = arquivos(raiz, /\.(ts|tsx)$/)
      .filter((arquivo) => !arquivo.includes("/stories/"))
      .filter((arquivo) => !arquivo.endsWith("copy.ts"))
      .filter((arquivo) => !arquivo.includes("/test/"))
      .filter((arquivo) => alvos.test(readFileSync(arquivo, "utf8")))
      .map((arquivo) => arquivo.slice(raiz.length + 1));
    expect(infratores).toEqual([]);
  });

  it("telas de admin nao mostram role em ingles", () => {
    const infratores = arquivos(join(raiz, "components"), /\.tsx$/)
      .concat(arquivos(join(raiz, "pages"), /\.tsx$/))
      .filter((arquivo) => !arquivo.includes("/stories/"))
      .filter((arquivo) => {
        const texto = readFileSync(arquivo, "utf8")
          .replace(/\{[\s\S]*?\}/g, "")
          .replace(/className=[^ >]*/g, "")
          .replace(/\/\/[^\n]*/g, "")
          .replace(/^\s*(import|interface|export function|function)\b.*$/gm, "");
        return />[^<>]*\bRoles?\b/.test(texto);
      })
      .map((arquivo) => arquivo.slice(raiz.length + 1));
    expect(infratores).toEqual([]);
  });

  it("glossario publicado bate com o codigo", () => {
    const doc = readFileSync(resolve(process.cwd(), "docs/agentes/regras-dominio.md"), "utf8");
    expect(doc).toContain(TERMS.currency);
    expect(doc).toContain(TERMS.role);
    expect(doc).toContain(TERMS.appName);
  });
});
