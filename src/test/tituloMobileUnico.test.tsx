import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Etapa 98 do plano de UX: no celular o nome da pagina aparecia no MobileHeader
 * e de novo no h1 grande do PageShell. Agora o MobileHeader e o unico titulo
 * visivel; o h1 do shell continua no DOM para leitor de tela.
 */
const tela = { mobile: true };
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => tela.mobile }));
vi.mock("@/hooks/useHaptics", () => ({
  useHapticFeedback: () => ({ trigger: vi.fn(), buttonPress: vi.fn() }),
}));
vi.mock("@/components/MobileHeader", () => ({
  MobileHeader: ({ title, context }: { title?: string; context?: string }) => (
    <header data-testid="mobile-header">
      {context && <span data-testid="contexto">{context}</span>}
      <h1>{title}</h1>
    </header>
  ),
}));
vi.mock("@/components/navigation/GlobalBreadcrumbs", () => ({ GlobalBreadcrumbs: () => null }));
vi.mock("@/components/navigation/CopiarLink", () => ({ CopiarLink: () => null }));
vi.mock("@/components/mobile/PullToRefresh", () => ({
  PullToRefresh: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

import { PageShell } from "@/components/navigation/PageShell";

const renderizar = (extra: { title?: string; subtitle?: string } = {}) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={["/loja/admin"]}>
      <PageShell title={extra.title ?? "Administrar loja"} subtitle={extra.subtitle}>
        <p>conteudo</p>
      </PageShell>
    </MemoryRouter>
    </QueryClientProvider>,
  );

describe("Titulo da pagina no celular (etapa 98)", () => {
  beforeEach(() => {
    tela.mobile = true;
  });

  it("o nome da tela aparece uma unica vez de forma visivel", () => {
    const { container } = renderizar();
    const h1 = container.querySelectorAll("h1");
    expect(h1).toHaveLength(2);
    const shell = container.querySelector("main")?.previousElementSibling;
    const h1DoShell = shell?.querySelector("h1");
    expect(h1DoShell?.className).toContain("sr-only");
    expect(screen.getByTestId("mobile-header").querySelector("h1")?.textContent).toBe(
      "Administrar loja",
    );
    expect(shell).not.toBeNull();
  });

  it("o header da pagina nao e sticky e nao mostra icone no celular", () => {
    const { container } = renderizar();
    const cabecalho = container.querySelector("header");
    expect(cabecalho?.className).not.toContain("sticky");
    const icone = container.querySelector("svg");
    expect(icone).toBeNull();
  });

  it("mostra a secao de cima como contexto no cabecalho", () => {
    renderizar();
    expect(screen.getByTestId("contexto").textContent).toBe("Loja");
  });

  it("desktop mantem o titulo grande visivel", () => {
    tela.mobile = false;
    const { container } = renderizar();
    const h1 = container.querySelector("h1");
    expect(h1?.className).not.toContain("sr-only");
    // E077: o titulo do cabecalho passou de text-3xl (30px) para text-titulo (24px).
    expect(h1?.className).toContain("text-titulo");
  });
});
