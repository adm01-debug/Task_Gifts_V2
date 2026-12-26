import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

/**
 * Guarda do catalogo visual do Storybook.
 *
 * `.storybook/main.ts` usa `docs.autodocs: "tag"`: a story so ganha a pagina
 * "Docs" se trouxer `tags: ['autodocs']`. Sem a tag ela aparece no menu e nao
 * explica nada. Este teste nasceu na etapa E150, quando as quatro paginas de
 * fundamento duplicadas foram fechadas em `Foundations` — a pasta nao pode
 * voltar e nenhuma story nova pode nascer sem documentacao.
 */
const TAG_AUTODOCS = /tags:\s*\[[^\]]*["']autodocs["']/;

function stories(dir: string): string[] {
  return readdirSync(dir).flatMap((nome) => {
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) return stories(caminho);
    return /\.stories\.tsx?$/.test(nome) ? [caminho] : [];
  });
}

/** Arquivos de story sem a tag — o que a guarda precisa acusar. */
function semDocumentacao(arquivos: string[]): string[] {
  return arquivos.filter((caminho) => !TAG_AUTODOCS.test(readFileSync(caminho, "utf-8")));
}

describe("catalogo visual do Storybook", () => {
  it("encontra as stories no disco", () => {
    expect(stories("src/stories").length).toBeGreaterThanOrEqual(28);
  });

  it("a configuracao liga a documentacao por tag", () => {
    expect(readFileSync(".storybook/main.ts", "utf-8")).toMatch(/autodocs:\s*["']tag["']/);
  });

  it("a guarda acusa uma story sem a tag", () => {
    const arquivos = stories("src/stories");
    const desprotegida = arquivos.filter((c) => !TAG_AUTODOCS.test(readFileSync(c, "utf-8")));
    // Nenhuma story do repositorio pode estar nessa lista...
    expect(desprotegida.map((c) => c.replace(/\\/g, "/"))).toEqual([]);
    // ...e o detector funciona: uma amostra sem a tag precisa ser acusada.
    expect(semDocumentacao(["amostra-sem-tag.stories.tsx"])).toHaveLength(1);
  });

  it("nao sobrou pasta duplicada de fundamento (E150)", () => {
    expect(stories("src/stories").filter((c) => c.includes("design-system"))).toEqual([]);
  });
});
