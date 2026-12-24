import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { PageContainer } from "@/components/navigation/PageContainer";
import { LARGURAS_DA_PAGINA, MARGEM_LATERAL } from "@/lib/larguraDaPagina";

/**
 * Anexo A22: uma largura de pagina so. Telas de loja, quiz, mentoria e feed
 * usavam 5xl/6xl enquanto o resto usava 7xl, entao o conteudo nao alinhava
 * com o titulo do PageShell.
 */

const RAIZ = path.resolve(__dirname, "..", "..");

function arquivos(dir: string, saida: string[] = []): string[] {
  for (const e of fs.readdirSync(path.join(RAIZ, dir), { withFileTypes: true })) {
    const rel = `${dir}/${e.name}`;
    if (e.isDirectory()) arquivos(rel, saida);
    else if (/\.tsx$/.test(e.name)) saida.push(rel);
  }
  return saida;
}

describe("container unico de pagina (A22)", () => {
  it("declara a largura padrao num lugar so", () => {
    expect(LARGURAS_DA_PAGINA.padrao).toBe("max-w-7xl");
    expect(LARGURAS_DA_PAGINA.leitura).toBe("max-w-3xl");
    // E073: tela de panorama tem largura propria e o container poe a margem.
    expect(LARGURAS_DA_PAGINA.larga).toBe("max-w-screen-2xl");
  });

  it("renderiza o conteudo na largura padrao", () => {
    render(<PageContainer>conteudo</PageContainer>);
    const caixa = screen.getByText("conteudo");
    expect(caixa.className).toContain("max-w-7xl");
    expect(caixa.className).toContain("mx-auto");
    expect(caixa.className).toContain("w-full");
    // E073: a margem lateral mora no container, nao em cada tela.
    expect(caixa.className).toContain(MARGEM_LATERAL);
  });

  it("aceita a largura de leitura e classes da tela", () => {
    render(
      <PageContainer largura="leitura" className="p-4">
        leitura
      </PageContainer>,
    );
    const caixa = screen.getByText("leitura");
    expect(caixa.className).toContain("max-w-3xl");
    expect(caixa.className).toContain("p-4");
  });

  it("nenhuma tela usa largura 5xl ou 6xl para o container", () => {
    const infratores = arquivos("src/pages").filter((rel) =>
      /max-w-(5xl|6xl)/.test(fs.readFileSync(path.join(RAIZ, rel), "utf-8")),
    );
    expect(infratores).toEqual([]);
  });

  it("o cabecalho do PageShell usa o mesmo container", () => {
    const shell = fs.readFileSync(path.join(RAIZ, "src/components/navigation/PageShell.tsx"), "utf-8");
    expect(shell).toContain('import { PageContainer }');
    expect(shell).not.toMatch(/className="max-w-7xl mx-auto w-full"/);
  });
});

describe("E078: o conteudo da tela tambem passa pelo PageContainer", () => {
  it("PageShell envolve o main, entao nenhuma tela comeca no pixel 0", () => {
    const fonte = fs.readFileSync(path.join(RAIZ, "src/components/navigation/PageShell.tsx"), "utf8");
    expect(fonte).toMatch(/<main id="main-content"[\s\S]*?<PageContainer largura=\{largura\}>\{children\}<\/PageContainer>[\s\S]*?<\/main>/);
  });

  it("a largura larga existe e tem teto de 1536px", () => {
    expect(LARGURAS_DA_PAGINA.larga).toBe("max-w-screen-2xl");
  });
});
