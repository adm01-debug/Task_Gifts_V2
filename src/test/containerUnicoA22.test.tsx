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
  });

  it("renderiza o conteudo na largura padrao", () => {
    render(<PageContainer>conteudo</PageContainer>);
    const caixa = screen.getByText("conteudo");
    expect(caixa.className).toContain("max-w-7xl");
    expect(caixa.className).toContain("mx-auto");
    expect(caixa.className).toContain("w-full");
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
    expect(fonte).toMatch(/<main id="main-content"[\s\S]*?<PageContainer largura=\{largura\} margem=\{!margemPropria\}>\{children\}<\/PageContainer>[\s\S]*?<\/main>/);
  });

  // A PR 1039 (sombras) desfez a margem da 1033 sem querer e 33 telas passaram a
  // encostar na borda do celular; sem estes casos nada acusou.
  it("E073: o container poe a margem lateral", () => {
    render(<PageContainer>com margem</PageContainer>);
    expect(screen.getByText("com margem").className).toContain(MARGEM_LATERAL);
  });

  it("E073: container dentro de container nao soma a margem", () => {
    render(
      <PageContainer>
        <PageContainer>interno</PageContainer>
      </PageContainer>,
    );
    expect(screen.getByText("interno").className).not.toContain("px-4");
  });

  it("E073: com a tela trazendo a propria margem, o de fora nao poe e o de dentro sim", () => {
    render(
      <PageContainer margem={false}>
        <PageContainer>da tela</PageContainer>
      </PageContainer>,
    );
    const interno = screen.getByText("da tela");
    expect(interno.className).toContain(MARGEM_LATERAL);
    expect(interno.parentElement?.className).not.toContain("px-4");
  });

  it("a largura larga existe e tem teto de 1536px", () => {
    expect(LARGURAS_DA_PAGINA.larga).toBe("max-w-screen-2xl");
  });
});
