import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AccessibilityProvider } from "@/components/accessibility/AccessibilityProvider";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Shop from "@/pages/Shop";

/**
 * Etapa 47 do plano de UX: o item aberto na Loja vive em ?item=<id>, para o
 * link colado no Teams abrir a recompensa certa e o Voltar apenas fechar o
 * dialogo (sem sair da loja).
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

function Sonda() {
  const location = useLocation();
  return <output data-testid="url">{location.pathname + location.search}</output>;
}

function montar(entrada = "/loja") {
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

describe("item da loja na URL", () => {
  it("abre direto o item pedido no link", () => {
    montar("/loja?item=r1");
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getAllByText("Caneca").length).toBeGreaterThan(0);
    expect(screen.getByTestId("url")).toHaveTextContent("/loja?item=r1");
  });

  it("abrir uma recompensa grava o id na URL", async () => {
    montar();
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getAllByText(/Resgatar/i)[0]);
    await waitFor(() => expect(screen.getByTestId("url")).toHaveTextContent("/loja?item=r1"));
  });

  it("link com item inexistente avisa e limpa a URL", async () => {
    montar("/loja?item=nao-existe");
    await waitFor(() => expect(toast).toHaveBeenCalled());
    expect(toast.mock.calls[0][0].title).toMatch(/não encontrada/i);
    expect(screen.queryByRole("dialog")).toBeNull();
    await waitFor(() => expect(screen.getByTestId("url")).toHaveTextContent(/^\/loja$/));
  });
});
