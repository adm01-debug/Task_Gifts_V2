import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

/**
 * PLANO-190 etapas 107 e 143: no celular, as telas com MobilePageLayout tinham
 * um <main> dentro do <main> do PageShell, e a barra fixa do MobileHeader cobria
 * o topo de toda tela PageShell.
 */
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => true }));
vi.mock("@/hooks/useHaptics", () => {
  const haptics = { buttonPress: vi.fn(), trigger: vi.fn(), triggerHaptic: vi.fn() };
  return { ...haptics, useHapticFeedback: () => haptics, useHaptics: () => haptics };
});
vi.mock("@/components/GlobalSearch", () => ({ GlobalSearch: () => null }));
vi.mock("@/components/MobileDrawer", () => ({ MobileDrawer: () => null }));
vi.mock("@/components/NotificationCenter", () => ({
  NotificationCenter: () => null,
  ContagemDeNaoLidas: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  BolinhaDeNaoLidas: () => null,
}));
vi.mock("@/components/navigation/GlobalBreadcrumbs", () => ({ GlobalBreadcrumbs: () => null }));
vi.mock("@/components/navigation/CopiarLink", () => ({ CopiarLink: () => null }));
vi.mock("@/components/mobile/PullToRefresh", () => ({
  PullToRefresh: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

import { PageShell } from "@/components/navigation/PageShell";
import { MobilePageLayout } from "@/components/mobile/MobilePageLayout";

const renderizar = (filhos: React.ReactNode) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={["/ponto"]}>{filhos}</MemoryRouter>
    </QueryClientProvider>,
  );

describe("celular: um main, um h1 e nada coberto pela barra fixa", () => {
  it("MobilePageLayout dentro do PageShell nao abre um segundo main", () => {
    const { container } = renderizar(
      <PageShell title="Controle de ponto" hideHeader>
        <MobilePageLayout title="Controle de ponto">
          <p>conteudo</p>
        </MobilePageLayout>
      </PageShell>,
    );
    expect(container.querySelectorAll("main")).toHaveLength(1);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  });

  it("o MobileHeader reserva a altura da barra e respeita o safe-area", () => {
    const { container } = renderizar(
      <PageShell title="Loja">
        <p>conteudo</p>
      </PageShell>,
    );
    const barra = container.querySelector("header[data-fixo]")!;
    expect(barra.className).toContain("safe-area-top");
    const espacador = barra.nextElementSibling!;
    expect(espacador.getAttribute("aria-hidden")).toBe("true");
    expect(espacador.className).toContain("h-[calc(3.5rem+env(safe-area-inset-top))]");
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  });
});
