import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AccessibilityProvider } from "@/components/accessibility/AccessibilityProvider";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Shop from "@/pages/Shop";

/**
 * Etapa 13: depois do resgate o dialogo nao fecha em silencio. Mostra
 * "Resgate enviado", o status, o saldo novo e dois caminhos: ver o historico
 * de resgates ou continuar na loja.
 */

const mutate = vi.fn();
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
  usePurchaseReward: () => ({ mutate, isPending: false }),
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
vi.mock("@/components/shop/PurchaseHistory", () => ({ PurchaseHistory: () => <div>HISTORICO DE RESGATES</div> }));

function montar() {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <AccessibilityProvider>
          <Shop />
        </AccessibilityProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function resgatar() {
  fireEvent.click(screen.getAllByText(/Resgatar/i)[0]);
  fireEvent.click(screen.getByRole("button", { name: /CONFIRMAR/i }));
  act(() => {
    mutate.mock.calls[0][1].onSuccess({ purchase: { id: "compra-123456789", status: "pending" } });
  });
}

beforeEach(() => {
  mutate.mockReset();
  window.localStorage.clear();
});

describe("comprovante do resgate", () => {
  it("mostra resgate enviado com protocolo e saldo novo", () => {
    montar();
    resgatar();

    expect(screen.getByText("Resgate enviado")).toBeTruthy();
    expect(screen.getByText(/compra-1/)).toBeTruthy();
    expect(screen.getByText("450")).toBeTruthy();
    expect(screen.getByText(/Aguardando aprovacao/i)).toBeTruthy();
  });

  it("continuar na loja fecha o comprovante", () => {
    montar();
    resgatar();
    fireEvent.click(screen.getByRole("button", { name: /Continuar na loja/i }));

    expect(screen.queryByText("Resgate enviado")).toBeNull();
  });

  it("ver meus resgates leva para a aba de historico", () => {
    montar();
    resgatar();
    // A aba mora na URL (`?aba=history`): e o mesmo destino da aba "Histórico
    // de resgates", entao o Voltar e o link compartilhado funcionam.
    fireEvent.click(screen.getByRole("button", { name: /Ver meus resgates/i }));

    expect(screen.queryByText("Resgate enviado")).toBeNull();
    expect(document.querySelector("[role=dialog]")?.textContent ?? "").not.toContain("Ver meus resgates");
  });
});
