import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AccessibilityProvider } from "@/components/accessibility/AccessibilityProvider";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Shop from "@/pages/Shop";

/**
 * Etapa 176 do plano de UX: o link compartilhado da busca global e das
 * notificacoes chega como ?reward=<id>. A loja abre a recompensa e passa a
 * usar o nome canonico ?item=<id>; fechar limpa a URL.
 */

const toast = vi.hoisted(() => vi.fn());
vi.mock("@/components/ui/sonner", () => ({ toast }));
vi.mock("@/hooks/useShop", () => ({
  useShopRewards: () => ({
    data: [{
      id: "r1", name: "Caneca", description: "Caneca", category: "product",
      price_coins: 50, stock: 10, image_url: null, rarity: "common", is_active: true,
    }],
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useActivePromotions: () => ({ data: [] }),
  usePurchaseReward: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock("@/hooks/useProfiles", () => ({
  useProfile: () => ({ data: { id: "u1", coins: 500, level: 3 }, isLoading: false }),
}));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u1" } }) }));
vi.mock("@/hooks/useSoundEffects", () => ({
  useSoundEffects: () => ({ playEpicCelebrationSound: vi.fn(), playLegendaryCelebrationSound: vi.fn() }),
}));
vi.mock("@/hooks/useScrollHeader", () => ({ useScrollHeader: () => false }));
vi.mock("@/hooks/useSEO", () => ({ useSEO: () => ({}) }));
vi.mock("@/components/shop/PurchaseHistory", () => ({ PurchaseHistory: () => null }));

/** Etapa 176: link compartilhado `?reward=` chega a busca global e as notificacoes. */
function Sonda() {
  const location = useLocation();
  return <output data-testid="url">{location.pathname + location.search}</output>;
}

function montar(entrada: string) {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[entrada]}>
        <AccessibilityProvider>
          <Shop />
          <Sonda />
        </AccessibilityProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  toast.mockReset();
  window.localStorage.clear();
});

describe("link compartilhado de recompensa (?reward=)", () => {
  it("abre a recompensa pedida no link", async () => {
    montar("/loja?reward=r1");
    await waitFor(() => expect(screen.getByRole("dialog")).toBeInTheDocument());
    expect(screen.getAllByText("Caneca").length).toBeGreaterThan(0);
  });

  it("link com recompensa inexistente avisa e limpa a URL", async () => {
    montar("/loja?reward=nao-existe");
    await waitFor(() => expect(toast).toHaveBeenCalled());
    expect(screen.queryByRole("dialog")).toBeNull();
    await waitFor(() => expect(screen.getByTestId("url")).toHaveTextContent(/^\/loja$/));
  });
});
