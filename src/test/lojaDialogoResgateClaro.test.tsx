import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AccessibilityProvider } from "@/components/accessibility/AccessibilityProvider";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Toaster } from "sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import Shop from "@/pages/Shop";

/**
 * Etapa 142: o dialogo de resgate (fluxo que gasta moeda) fala claro, tem
 * contraste e tamanho legiveis, nao fecha com Esc durante o envio e devolve o
 * foco ao card que o abriu. Saldo insuficiente vira aviso ligado ao botao.
 */

const estado = { moedas: 500, estoque: 10, pendente: false, promocoes: [] as unknown[] };
const mutate = vi.fn();

vi.mock("@/hooks/useShop", () => ({
  useShopRewards: () => ({
    data: [{
      id: "r1", name: "Caneca", description: "Caneca", category: "product",
      price_coins: 50, stock: estado.estoque, image_url: null, rarity: "common", is_active: true,
    }],
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useActivePromotions: () => ({ data: estado.promocoes }),
  usePurchaseReward: () => ({ mutate, isPending: estado.pendente }),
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
          <Toaster />
        </AccessibilityProvider></TooltipProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function abrirDialogo() {
  const botao = screen.getAllByRole("button", { name: /Resgatar/i })[0];
  botao.focus();
  fireEvent.click(botao);
  return botao;
}

beforeEach(() => {
  mutate.mockReset();
  estado.moedas = 500;
  estado.estoque = 10;
  estado.pendente = false;
  estado.promocoes = [];
  window.localStorage.clear();
});

describe("diálogo de confirmação de resgate", () => {
  it("diz quantas moedas serão gastas e o saldo que sobra", async () => {
    montar();
    abrirDialogo();
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText(/Você vai usar 50 moedas para resgatar Caneca/)).toBeInTheDocument();
    expect(screen.getByText(/Saldo depois do resgate: 450 moedas/)).toBeInTheDocument();
  });

  it("não usa jargão nem texto de 10px", async () => {
    montar();
    abrirDialogo();
    const dialogo = await screen.findByRole("dialog");
    expect(dialogo.textContent).not.toMatch(/ativos digitais|Protocolo/i);
    expect(dialogo.innerHTML).not.toMatch(/text-\[10px\]/);
    expect(dialogo.innerHTML).not.toMatch(/uppercase tracking-\[0\.4em\]/);
  });

  it("botões falam Cancelar e Confirmar resgate", async () => {
    montar();
    abrirDialogo();
    expect(await screen.findByRole("button", { name: "Cancelar" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Confirmar resgate" })).toBeInTheDocument();
  });

  it("sem saldo, o card do prêmio já explica quanto falta e por quê", async () => {
    estado.moedas = 20;
    montar();
    const card = screen.getAllByRole("button", { name: /Resgatar/i })[0] as HTMLButtonElement;
    expect(card.disabled).toBe(true);
    const motivo = card.getAttribute("aria-describedby");
    expect(motivo).toBeTruthy();
    expect(document.getElementById(motivo!)?.textContent ?? "").toMatch(/faltam 30 moedas/i);
  });

  it("com saldo suficiente o botão de confirmar está ativo", async () => {
    montar();
    abrirDialogo();
    const confirmar = await screen.findByRole("button", { name: "Confirmar resgate" });
    expect((confirmar as HTMLButtonElement).disabled).toBe(false);
  });

  it("Esc não fecha o diálogo durante o envio", async () => {
    estado.pendente = true;
    montar();
    abrirDialogo();
    await screen.findByRole("dialog");
    fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.queryByRole("dialog")).toBeInTheDocument();
  });

  it("devolve o foco ao card que abriu, ao cancelar", async () => {
    montar();
    const card = abrirDialogo();
    fireEvent.click(await screen.findByRole("button", { name: "Cancelar" }));
    // O clique programático não move o foco; a página devolve ao card que abriu.
    await waitFor(() => expect(card.contains(document.activeElement)).toBe(true), { timeout: 2000 });
  });

  it("envia ao resgate o preço com a promoção, o mesmo que a tela mostra", async () => {
    estado.promocoes = [{ reward_id: "r1", is_active: true, discount_coins: 20, discount_percent: null }];
    montar();
    abrirDialogo();
    fireEvent.click(await screen.findByRole("button", { name: "Confirmar resgate" }));
    expect(mutate.mock.calls[0][0]).toMatchObject({ rewardId: "r1", precoUnitario: 30 });
  });

  it("durante o envio, o saldo já debitado não vira aviso de saldo nem de estoque", async () => {
    estado.moedas = 60;
    estado.estoque = 1;
    mutate.mockImplementation(() => {
      // O hook debita saldo e estoque no cache antes da resposta.
      estado.pendente = true;
      estado.moedas = 10;
      estado.estoque = 0;
    });
    montar();
    abrirDialogo();
    fireEvent.click(await screen.findByRole("button", { name: "Confirmar resgate" }));
    const dialogo = await screen.findByRole("dialog");
    expect(dialogo.textContent).toMatch(/Saldo depois do resgate: 10 moedas/);
    expect(dialogo.textContent).not.toMatch(/Saldo insuficiente|Sem estoque/);
  });
});
