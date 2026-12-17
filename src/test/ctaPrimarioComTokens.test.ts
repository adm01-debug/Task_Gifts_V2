import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(resolve(process.cwd(), p), "utf-8");

/** Todas as paginas .tsx de src/pages (as superficies de tela cheia). */
function paginas(dir = "src/pages"): string[] {
  return readdirSync(resolve(process.cwd(), dir), { withFileTypes: true }).flatMap((entrada) => {
    const caminho = `${dir}/${entrada.name}`;
    if (entrada.isDirectory()) return paginas(caminho);
    return entrada.name.endsWith(".tsx") ? [caminho] : [];
  });
}

describe("CTA primario usa tokens de tema (etapa 71)", () => {
  // O tema claro e suportado: branco fixo com texto preto vira um retangulo
  // invisivel em fundo claro e ignora a cor de marca.
  it("o botao 'Novo objetivo' usa os tokens do primario", () => {
    const src = read("src/pages/Goals.tsx");
    const cta = src.match(/data-tour="create-goal-btn"[\s\S]{0,320}?>/)?.[0] ?? "";
    expect(cta).toContain("bg-primary text-primary-foreground");
    expect(cta).not.toMatch(/bg-white|text-black|zinc-\d{2,3}/);
  });

  it("nenhuma pagina reimplementa o primario com bg-white text-black", () => {
    const infratores = paginas().filter((arquivo) => /bg-white\s+text-black/.test(read(arquivo)));
    expect(infratores).toEqual([]);
  });
});