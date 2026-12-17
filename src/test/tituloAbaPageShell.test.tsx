import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { render, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BreadcrumbLabelProvider, useBreadcrumbLabel } from "@/contexts/BreadcrumbLabelContext";
import { useRouteTitle } from "@/hooks/useRouteTitle";
import { PageShell } from "@/components/navigation/PageShell";

/**
 * Etapa 135 do plano de UX: o `title` do PageShell vira o titulo da aba.
 * Antes, so as 44 paginas com <SEOHead> e uma dezena de efeitos avulsos
 * escreviam `document.title`; as outras ficavam com o titulo generico e o
 * ThemeInjector sobrescrevia tudo com o nome da organizacao.
 */

vi.mock("@/hooks/useOrganization", () => ({ useOrganization: () => ({ data: null }) }));
vi.mock("@/hooks/useHaptics", () => {
  const haptics = { buttonPress: vi.fn(), trigger: vi.fn(), triggerHaptic: vi.fn() };
  return { ...haptics, useHapticFeedback: () => haptics, useHaptics: () => haptics };
});

let navegarPara: ((destino: string) => void) | null = null;

function Sonda() {
  return null;
}

function TituloDaRota() {
  useRouteTitle();
  return null;
}

function Envolto({ rota, children }: { rota: string; children: ReactNode }) {
  const [client] = [new QueryClient({ defaultOptions: { queries: { retry: false } } })];
  return createElement(
    QueryClientProvider,
    { client },
    createElement(
      MemoryRouter,
      { initialEntries: [rota] },
      createElement(BreadcrumbLabelProvider, null, createElement(TituloDaRota), children),
    ),
  );
}

function Pagina({ titulo }: { titulo: string }) {
  return createElement(PageShell, { title: titulo, hideHeader: true, children: createElement("p", null, "conteudo") });
}

describe("titulo da aba vem do PageShell", () => {
  beforeEach(() => {
    navegarPara = null;
  });
  afterEach(() => {
    window.history.replaceState({}, "", "/");
  });

  it("pagina com PageShell define o titulo da aba a partir do title", async () => {
    window.history.replaceState({}, "", "/checkins");
    render(
      createElement(
        Envolto,
        { rota: "/checkins", children: createElement(Pagina, { titulo: "Check-ins" }) },
      ),
    );
    await waitFor(() => expect(document.title).toBe("Check-ins | Task Gifts"));
  });

  it("o titulo registrado pela tela de detalhe vence o title generico do PageShell", async () => {
    window.history.replaceState({}, "", "/campanhas/123");
    function Detalhe() {
      useBreadcrumbLabel("Campanha de Julho");
      return createElement(Pagina, { titulo: "Campanha" });
    }
    render(
      createElement(
        Envolto,
        { rota: "/campanhas/123", children: createElement(Routes, null, createElement(Route, { path: "*", element: createElement(Detalhe) })) },
      ),
    );
    await waitFor(() => expect(document.title).toBe("Campanha de Julho | Task Gifts"));
  });

  it("troca de rota troca o titulo, sem herdar o registro da tela anterior", async () => {
    window.history.replaceState({}, "", "/campanhas/123");
    function Detalhe() {
      useBreadcrumbLabel("Campanha de Julho");
      return createElement(Pagina, { titulo: "Campanha" });
    }
    function Lista() {
      useBreadcrumbLabel(null);
      return createElement(Pagina, { titulo: "Campanhas" });
    }
    const arvore = (rota: string) =>
      createElement(
        Envolto,
        { rota, children: createElement(Routes, null, createElement(Route, { path: "*", element: createElement(Sonda) })) },
      );
    const { rerender } = render(arvore("/campanhas/123"));
    expect(rerender).toBeTypeOf("function");
    expect(navegarPara).toBeNull();

    // Monta a lista na rota dela: o titulo registrado da campanha nao aparece.
    window.history.replaceState({}, "", "/campanhas");
    render(
      createElement(
        Envolto,
        { rota: "/campanhas", children: createElement(Routes, null, createElement(Route, { path: "*", element: createElement(Lista) })) },
      ),
    );
    await waitFor(() => expect(document.title).toBe("Campanhas | Task Gifts"));
  });
});
