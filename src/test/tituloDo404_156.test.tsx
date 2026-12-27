import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { render, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { useRouteTitle } from "@/hooks/useRouteTitle";
import { definirMarcaApp } from "@/lib/routes";
import NotFound from "@/pages/NotFound";

/** Plano 190 n.156: o titulo do 404 sobrevive ao useRouteTitle do App. */

const org = vi.hoisted(() => ({ data: null as { name: string } | null }));
vi.mock("@/hooks/useOrganization", () => ({
  useOrganization: () => ({ data: org.data }),
}));

function TituloDaAba() {
  useRouteTitle();
  return null;
}

const arvore = (rota: string) => (
  <MemoryRouter initialEntries={[rota]}>
    <TituloDaAba />
    <NotFound />
  </MemoryRouter>
);

describe("titulo do 404", () => {
  beforeEach(() => {
    org.data = null;
    definirMarcaApp("Task Gifts");
  });
  afterAll(() => definirMarcaApp("Task Gifts"));

  it.each(["/rota-que-nao-existe", "/loja/nao-existe"])(
    "%s: continua apos a organizacao carregar, com a marca dela",
    async (rota) => {
      const { rerender } = render(arvore(rota));
      await waitFor(() => expect(document.title).toBe("Página não encontrada | Task Gifts"));

      org.data = { name: "Promo Brindes" };
      definirMarcaApp(org.data.name);
      rerender(arvore(rota));

      await waitFor(() => expect(document.title).toBe("Página não encontrada | Promo Brindes"));
    },
  );

  // O navegador colapsa espacos ao ler document.title: comparar com o nome cru
  // fazia o observador regravar sem parar e congelar a aba.
  it("nome com espaco duplo e tab nao entra em laco", async () => {
    const nativo = Object.getOwnPropertyDescriptor(Document.prototype, "title")!;
    let gravacoes = 0;
    Object.defineProperty(document, "title", {
      configurable: true,
      get: () => nativo.get!.call(document),
      // Teto: sem a correcao o laco prenderia o proprio teste.
      set: (valor: string) => {
        if (++gravacoes <= 50) nativo.set!.call(document, valor);
      },
    });
    try {
      definirMarcaApp("Promo  Brindes\tLtda");
      render(arvore("/rota-que-nao-existe"));
      document.title = "Outra tela";
      await new Promise((resolver) => setTimeout(resolver, 0));

      expect(document.title).toBe("Página não encontrada | Promo Brindes Ltda");
      expect(gravacoes).toBeLessThan(10);
    } finally {
      delete (document as { title?: string }).title;
    }
  });

  it("ao sair do 404 o titulo deixa de ser segurado", async () => {
    const { unmount } = render(arvore("/rota-que-nao-existe"));
    unmount();
    document.title = "Loja | Task Gifts";
    await new Promise((resolver) => setTimeout(resolver, 0));
    expect(document.title).toBe("Loja | Task Gifts");
  });
});
