import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { render, renderHook, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import type { ReactNode } from "react";
import { BreadcrumbLabelProvider, useBreadcrumbLabel } from "@/contexts/BreadcrumbLabelContext";
import { useRouteTitle } from "@/hooks/useRouteTitle";
import { routeManifest, tituloDaRota } from "@/lib/routes";

vi.mock("@/hooks/useOrganization", () => ({
  useOrganization: () => ({ data: null }),
}));

/** Uma rota por entrada do manifesto, com parametros preenchidos ("abc"). */
const caminhoReal = (padrao: string) => (padrao === "/" ? "/" : padrao.replace(/:\w+/g, "abc"));

describe("titulo da aba por rota", () => {
  afterEach(() => {
    window.history.replaceState({}, "", "/");
  });

  it("TODA rota do App.tsx abre com titulo proprio terminando na marca", () => {
    const raiz = resolve(__dirname, "../..");
    const app = readFileSync(join(raiz, "src/App.tsx"), "utf8");
    const registradas = [...app.matchAll(/path="([^"]+)"/g)]
      .map((m) => m[1])
      .filter((p) => p !== "*");

    for (const rota of registradas) {
      const titulo = tituloDaRota(caminhoReal(rota));
      const rotulo = routeManifest[rota]?.label;
      expect(titulo, rota).toBe(`${rotulo} | Task Gifts`);
    }
  });

  it("aplica o titulo ao navegar e troca quando a rota muda", async () => {
    const envolver = (inicial: string) => ({ children }: { children: ReactNode }) => (
      <MemoryRouter initialEntries={[inicial]}>
        <BreadcrumbLabelProvider>{children}</BreadcrumbLabelProvider>
      </MemoryRouter>
    );

    const { rerender } = renderHook(() => useRouteTitle(), { wrapper: envolver("/loja") });
    await waitFor(() => expect(document.title).toBe("Marketplace | Task Gifts"));

    rerender();
    expect(document.title).toBe("Marketplace | Task Gifts");

    const { unmount } = renderHook(() => useRouteTitle(), { wrapper: envolver("/admin") });
    unmount();
    await waitFor(() => expect(document.title).toBe(`${routeManifest["/admin"].label} | Task Gifts`));
  });

  it("usa o nome real registrado pela pagina de detalhe", async () => {
    const Pagina = () => {
      useBreadcrumbLabel("Campanha de Julho");
      useRouteTitle();
      return null;
    };

    // O registro do nome real usa window.location (como em producao); no jsdom a
    // rota do MemoryRouter nao muda a URL, entao ela e alinhada aqui.
    window.history.replaceState({}, "", "/campanhas");
    render(
      <MemoryRouter initialEntries={["/campanhas"]}>
        <BreadcrumbLabelProvider>
          <Routes>
            <Route path="/campanhas" element={<Pagina />} />
          </Routes>
        </BreadcrumbLabelProvider>
      </MemoryRouter>
    );

    await waitFor(() => expect(document.title).toBe("Campanha de Julho | Task Gifts"));
  });

  it("rota desconhecida (404) volta ao titulo padrao da marca", () => {
    expect(tituloDaRota("/tela-que-nao-existe")).toBe("Task Gifts - Gamificacao Corporativa");
  });
});
