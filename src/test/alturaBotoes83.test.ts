import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const RAIZ = path.resolve(__dirname, "..", "..");
const ler = (rel: string) => fs.readFileSync(path.join(RAIZ, rel), "utf8");

/**
 * E083 do PLANO-150: o botao tem altura de desktop (40 / 32 px) para alinhar
 * com o campo de 40 px, e so cresce para 44 px em tela de toque.
 */
describe("E083: altura do botao por tipo de ponteiro", () => {
  const botao = ler("src/components/ui/button.tsx");
  // Recorta o bloco `size` para nao casar com o `default` do bloco `variant`.
  const inicio = botao.indexOf("size: {");
  const bloco = botao.slice(inicio, botao.indexOf("defaultVariants", inicio));
  const tamanho = (nome: string) => {
    const m = bloco.match(new RegExp(`"?${nome}"?:\\s*"([^"]+)"`));
    expect(m, `tamanho ${nome} nao encontrado`).not.toBeNull();
    return m![1];
  };

  it("desktop: padrao 40 px e sm 32 px", () => {
    expect(tamanho("default")).toContain("h-10");
    expect(tamanho("sm")).toContain("h-8");
    expect(tamanho("lg")).toContain("h-12");
    expect(tamanho("xl")).toContain("h-12");
  });

  it("icones: 40 px no padrao e 32 px nos pequenos", () => {
    expect(tamanho("icon")).toMatch(/h-10 w-10(?![\w-])/);
    expect(tamanho("icon-sm")).toMatch(/h-8 w-8(?![\w-])/);
    expect(tamanho("icon-xs")).toMatch(/h-8 w-8(?![\w-])/);
  });

  it("toque: todo tamanho sobe para 44 px", () => {
    for (const nome of ["default", "sm", "lg", "xl", "icon", "icon-sm", "icon-lg", "icon-xs"]) {
      expect(tamanho(nome), nome).toContain("pointer-coarse:h-11");
    }
    for (const nome of ["icon", "icon-sm", "icon-lg", "icon-xs"]) {
      expect(tamanho(nome), nome).toContain("pointer-coarse:w-11");
    }
  });

  it("o piso de 44 px saiu do desktop", () => {
    expect(botao).not.toMatch(/min-h-\[44px\]/);
    expect(botao).not.toMatch(/min-w-\[44px\]/);
  });

  it("a variante pointer-coarse existe no Tailwind e vira media de ponteiro", () => {
    const cfg = ler("tailwind.config.ts");
    expect(cfg).toContain('"pointer-coarse"');
    expect(cfg).toContain('"(pointer: coarse)"');
  });
});
