import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const mobile = vi.hoisted(() => ({ valor: true }));

vi.mock("@/hooks/use-mobile", () => ({
  useIsMobile: () => mobile.valor,
  useMobile: () => mobile.valor,
  useIsMobileWithHydration: () => ({ isMobile: mobile.valor, isHydrated: true }),
  useBreakpoint: () => "mobile",
}));
vi.mock("@/hooks/useHaptics", () => ({
  useHapticFeedback: () => ({ buttonPress: vi.fn(), trigger: vi.fn() }),
  triggerHaptic: vi.fn(),
}));
vi.mock("@/hooks/useSoundFeedback", () => ({ playSound: vi.fn(), useSoundFeedback: () => ({ playSound: vi.fn() }) }));
vi.mock("@/contexts/BreadcrumbLabelContext", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/contexts/BreadcrumbLabelContext")>();
  return {
    ...real,
    useBreadcrumbLabels: () => ({ registrados: {}, registrar: vi.fn(), remover: vi.fn() }),
  };
});
vi.mock("@/components/MobileHeader", () => ({ MobileHeader: () => null }));

import { PageShell } from "@/components/navigation/PageShell";

function montar(rota: string) {
  const cliente = new QueryClient();
  return render(
    <QueryClientProvider client={cliente}>
      <MemoryRouter initialEntries={[rota]}>
        <PageShell title="Campanha de fim de ano">
          <p>conteudo</p>
        </PageShell>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe("trilha de contexto no celular (etapa 33)", () => {
  it("mostra o pai imediato como link acima do titulo", () => {
    mobile.valor = true;
    montar("/campanhas/123");

    const link = screen.getByRole("link", { name: /voltar para campanhas/i });
    // Um nivel acima, nao o historico: o link aponta para a listagem.
    expect(link.getAttribute("href")).toBe("/campanhas");
    // Alvo de toque minimo de 44px.
    expect(link.className).toContain("min-h-11");
  });

  it("no desktop nao repete o link (o breadcrumb completo ja mostra a trilha)", () => {
    mobile.valor = false;
    montar("/campanhas/123");

    // O unico "Campanhas" e o do breadcrumb completo, que nao fala "Voltar para".
    const voltar = screen.queryAllByRole("link", { name: /voltar para campanhas/i });
    expect(voltar).toHaveLength(0);
  });
});
