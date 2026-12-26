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
    // ...e o detector funciona: o texto sem a tag precisa ser acusado, e com a
    // tag nao. Sem esta prova, a guarda passaria verde mesmo sem ler nada.
    expect(TAG_AUTODOCS.test("const meta = { title: 'X' };")).toBe(false);
    expect(TAG_AUTODOCS.test("const meta = { tags: [\"autodocs\"] };")).toBe(true);
  });

  it("nao sobrou pasta duplicada de fundamento (E150)", () => {
    expect(stories("src/stories").filter((c) => c.includes("design-system"))).toEqual([]);
  });
});
