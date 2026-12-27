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

  it("ao sair do 404 o titulo deixa de ser segurado", async () => {
    const { unmount } = render(arvore("/rota-que-nao-existe"));
    unmount();
    document.title = "Loja | Task Gifts";
    await new Promise((resolver) => setTimeout(resolver, 0));
    expect(document.title).toBe("Loja | Task Gifts");
  });
});
