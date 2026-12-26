import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

/**
 * Guarda da configuracao do Storybook.
 *
 * `.storybook/main.ts` usa `docs.autodocs: "tag"`, ou seja: so a story marcada
 * com `tags: ['autodocs']` ganha pagina de documentacao. Sem ela, a story
 * aparece no menu e o link "Docs" nao existe — quem abria o catalogo para ver
 * o que o componente aceita nao encontrava nada. Metade das stories nasceu
 * sem a tag; esta guarda impede que a proxima nasça igual.
 */
function stories(dir: string): string[] {
  return readdirSync(dir).flatMap((nome) => {
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) return stories(caminho);
    return nome.endsWith(".stories.tsx") || nome.endsWith(".stories.ts") ? [caminho] : [];
  });
}

describe("catalogo visual do Storybook", () => {
  it("existe pelo menos uma story", () => {
    expect(stories("src/stories").length).toBeGreaterThan(20);
  });

  it("toda story tem a tag de documentacao", () => {
    const semDocs = stories("src/stories").filter(
      (caminho) => !/tags:\s*\[[^\]]*['"]autodocs['"]/.test(readFileSync(caminho, "utf-8")),
    );
    expect(semDocs).toEqual([]);
  });

  it("a configuracao liga a documentacao por tag", () => {
    expect(readFileSync(".storybook/main.ts", "utf-8")).toMatch(/autodocs:\s*["']tag["']/);
  });

  it("nao sobrou pasta duplicada de fundamento (E150)", () => {
    expect(stories("src/stories").filter((c) => c.includes("design-system"))).toEqual([]);
  });
});
