import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AccessibilityProvider } from "@/components/accessibility/AccessibilityProvider";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Shop from "@/pages/Shop";

/**
 * Etapa 9 do plano de UX: cada resgate leva uma chave de operacao. Repetir o
 * clique (ou recarregar e confirmar de novo) reenvia a MESMA chave, para o
 * servidor devolver a compra original em vez de cobrar duas vezes.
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
vi.mock("@/components/shop/PurchaseHistory", () => ({ PurchaseHistory: () => null }));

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

function confirmar() {
  fireEvent.click(screen.getAllByText(/Resgatar/i)[0]);
  fireEvent.click(screen.getByRole("button", { name: /CONFIRMAR/i }));
}

beforeEach(() => {
  mutate.mockReset();
  window.localStorage.clear();
});

describe("resgate da loja", () => {
  it("manda uma chave de operacao junto com a recompensa", () => {
    montar();
    confirmar();

    expect(mutate).toHaveBeenCalledTimes(1);
    const payload = mutate.mock.calls[0][0] as { rewardId: string; requestId: string };
    expect(payload.rewardId).toBe("r1");
    expect(payload.requestId).toMatch(/[0-9a-f-]{36}/);
  });

  it("manda o total que o diálogo mostrou, para o banco não cobrar acima dele", () => {
    montar();
    confirmar();

    expect(mutate.mock.calls[0][0].totalExibido).toBe(50);
  });

  it("recarregar a pagina e tentar de novo reusa a mesma chave", () => {
    const primeira = montar();
    confirmar();
    const chave1 = mutate.mock.calls[0][0].requestId;
    primeira.unmount();

    montar();
    confirmar();
    const chave2 = mutate.mock.calls[1][0].requestId;

    expect(chave2).toBe(chave1);
  });

  it("depois do sucesso a proxima compra usa outra chave", () => {
    const primeira = montar();
    confirmar();
    const chave1 = mutate.mock.calls[0][0].requestId;
    mutate.mock.calls[0][1].onSuccess({ purchase: { id: "p1", status: "pending", total_coins: 10 }, alreadyProcessed: false });
    mutate.mock.calls[0][1].onSettled();
    primeira.unmount();

    montar();
    confirmar();
    const chave2 = mutate.mock.calls[1][0].requestId;

    expect(chave2).not.toBe(chave1);
  });
});
