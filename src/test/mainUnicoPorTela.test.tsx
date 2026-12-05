import { describe, it, expect, vi } from "vitest";
import { render } from "@testing-library/react";
import { createElement, useState } from "react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { PageShell } from "@/components/navigation/PageShell";
import NotFound from "@/pages/NotFound";

/**
 * Etapa 134 do plano de UX: cada tela expoe exatamente uma regiao principal.
 * Antes, 14 telas de gestor renderizavam um <main> dentro do <main> do
 * PageShell e o leitor de tela anunciava "regiao principal" duas vezes.
 */

vi.mock("@/hooks/useHaptics", () => {
  const haptics = { buttonPress: vi.fn(), trigger: vi.fn(), triggerHaptic: vi.fn() };
  return { ...haptics, useHapticFeedback: () => haptics, useHaptics: () => haptics };
});

vi.mock("@/components/SEOHead", () => ({ SEOHead: () => null }));

function Envolto({ children }: { children: React.ReactNode }) {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false } } }));
  return createElement(QueryClientProvider, { client }, createElement(MemoryRouter, null, children));
}

function contarMains(container: HTMLElement) {
  return container.querySelectorAll("main").length;
}

describe("um unico landmark principal por tela", () => {
  it("PageShell marca o main com nome acessivel vindo do titulo", () => {
    const { container } = render(
      createElement(Envolto, null, createElement(PageShell, { title: "Check-ins", children: createElement("p", null, "conteudo") })),
    );
    const main = container.querySelector("main");
    expect(main).not.toBeNull();
    expect(main!.id).toBe("main-content");
    expect(main!.getAttribute("aria-label")).toBe("Check-ins");
    expect(contarMains(container)).toBe(1);
  });

  it("o titulo do main acompanha o titulo da pagina", () => {
    const { container } = render(
      createElement(Envolto, null, createElement(PageShell, { title: "Relatorios", children: createElement("p", null, "conteudo") })),
    );
    expect(container.querySelector("main")!.getAttribute("aria-label")).toBe("Relatorios");
  });

  it("o 404 tambem e uma regiao principal unica", () => {
    const { container } = render(createElement(Envolto, null, createElement(NotFound)));
    const main = container.querySelector("main");
    expect(main).not.toBeNull();
    expect(main!.id).toBe("main-content");
    expect(contarMains(container)).toBe(1);
  });
});
