import { render, screen, fireEvent, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AccessibilityProvider } from "@/components/accessibility/AccessibilityProvider";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TooltipProvider } from "@/components/ui/tooltip";
import Shop from "@/pages/Shop";

/**
 * Etapa 158 do plano de UX: o card de resgate barra o clique antes de abrir o
 * dialogo quando falta saldo ou conexao, dizendo o motivo e (sem saldo) o
 * caminho para ganhar moedas.
 */

const estado = { moedas: 300, preco: 450, offline: false, pendente: false };

vi.mock("@/hooks/useShop", () => ({
  useShopRewards: () => ({
    data: [{
      id: "r1", name: "Fone bluetooth", description: "Fone", category: "product",
      price_coins: estado.preco, stock: 10, image_url: null, rarity: "common", is_active: true,
    }],
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useActivePromotions: () => ({ data: [] }),
  usePurchaseReward: () => ({ mutate: vi.fn(), isPending: estado.pendente }),
}));
vi.mock("@/hooks/useOnlineStatus", () => ({
  useOnlineStatus: () => ({
    isOnline: !estado.offline,
    isOffline: estado.offline,
    wasOffline: false,
    resetWasOffline: vi.fn(),
  }),
}));
vi.mock("@/hooks/useProfiles", () => ({
  useProfile: () => ({ data: { id: "u1", coins: estado.moedas, level: 3 }, isLoading: false }),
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
        <TooltipProvider><AccessibilityProvider>
          <Shop />
        </AccessibilityProvider></TooltipProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  estado.moedas = 300;
  estado.preco = 450;
  estado.offline = false;
  estado.pendente = false;
});

describe("resgate barrado no card (etapa 158)", () => {
  it("com saldo curto o card diz quanto falta, trava o resgate e leva as quests", async () => {
    montar();

    const resgatar = await screen.findByRole("button", { name: /Resgatar/i });
    expect(resgatar).toBeDisabled();
    expect(screen.getByText(/faltam 150 moedas/i)).toBeInTheDocument();
    // O aviso fica ligado ao botao que o leitor de tela vai anunciar.
    expect(resgatar).toHaveAttribute("aria-describedby");
    fireEvent.click(resgatar);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("sem conexao o card diz sem conexao e trava o resgate", async () => {
    estado.offline = true;
    montar();

    const resgatar = await screen.findByRole("button", { name: /Sem conexão/i });
    expect(resgatar).toBeDisabled();
    expect(screen.getByText(/sem conexão: resgate indisponível/i)).toBeInTheDocument();
    fireEvent.click(resgatar);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("conexao cai com o dialogo aberto: confirmar fica bloqueado e explica", async () => {
    estado.moedas = 600;
    const { rerender } = montar();

    fireEvent.click(await screen.findByRole("button", { name: /Resgatar/i }));
    const dialogo = await screen.findByRole("dialog");
    expect(within(dialogo).getByRole("button", { name: /Confirmar resgate/i })).toBeEnabled();

    estado.offline = true;
    rerender(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter>
          <TooltipProvider><AccessibilityProvider>
            <Shop />
          </AccessibilityProvider></TooltipProvider>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    const confirmar = await screen.findByRole("button", { name: /Sem conexão/i });
    expect(confirmar).toBeDisabled();
    expect(screen.getByText(/o resgate volta a funcionar quando a internet retornar/i)).toBeInTheDocument();
  });

  it("com saldo suficiente o resgate abre o dialogo", async () => {
    estado.moedas = 600;
    montar();

    const resgatar = await screen.findByRole("button", { name: /Resgatar/i });
    expect(resgatar).toBeEnabled();
    fireEvent.click(resgatar);
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
  });
});
