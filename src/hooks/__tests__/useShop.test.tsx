import "@testing-library/jest-dom/vitest";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor, act } from "@testing-library/react";
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

/**
 * Etapa 178 — a loja de moedas não tinha teste de hook. O que quebra de
 * verdade aqui é o resgate: saldo que não atualiza na tela depois de comprar,
 * moeda debitada duas vezes quando a RPC falha e aviso que não diz o saldo.
 */

const getRewards = vi.fn();
const getRewardsByCategory = vi.fn();
const getUserPurchases = vi.fn();
const purchaseReward = vi.fn();
const toastSuccess = vi.fn();
const toastError = vi.fn();
const toastInfo = vi.fn();

let usuarioAtual: { id: string } | null = { id: "u1" };

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ user: usuarioAtual }),
}));

vi.mock("@/services/shopService", () => ({
  shopService: {
    getRewards: (...a: unknown[]) => getRewards(...a),
    getRewardsByCategory: (...a: unknown[]) => getRewardsByCategory(...a),
    getUserPurchases: (...a: unknown[]) => getUserPurchases(...a),
    purchaseReward: (...a: unknown[]) => purchaseReward(...a),
  },
}));

vi.mock("sonner", () => ({
  toast: {
    success: (...a: unknown[]) => toastSuccess(...a),
    error: (...a: unknown[]) => toastError(...a),
    info: (...a: unknown[]) => toastInfo(...a),
  },
}));

const { useShopRewards, useUserPurchases, usePurchaseReward } = await import("@/hooks/useShop");

const montar = <T,>(hook: () => T) => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return { ...renderHook(hook, { wrapper }), queryClient };
};

const recompensa = {
  id: "r1",
  name: "Caneca",
  price_coins: 120,
  stock: 10,
};

beforeEach(() => {
  vi.clearAllMocks();
  usuarioAtual = { id: "u1" };
  getRewards.mockResolvedValue([recompensa]);
  getUserPurchases.mockResolvedValue([]);
});

describe("useShopRewards", () => {
  it("busca a lista de recompensas", async () => {
    const { result } = montar(() => useShopRewards());
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(getRewards).toHaveBeenCalledTimes(1);
    expect(result.current.data).toEqual([recompensa]);
  });
});

describe("useUserPurchases", () => {
  it("não busca sem usuário autenticado", async () => {
    usuarioAtual = null;
    const { result } = montar(() => useUserPurchases());
    expect(result.current.fetchStatus).toBe("idle");
    expect(getUserPurchases).not.toHaveBeenCalled();
  });

  it("busca com o id do usuário quando há sessão", async () => {
    const { result } = montar(() => useUserPurchases());
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(getUserPurchases).toHaveBeenCalledWith("u1", 0, 50);
  });
});

describe("usePurchaseReward", () => {
  const montarResgate = () => {
    const { result, queryClient } = montar(() => usePurchaseReward());
    const invalidar = vi.spyOn(queryClient, "invalidateQueries");
    return { result, queryClient, invalidar };
  };

  it("sucesso invalida loja e perfis, e o aviso mostra o saldo e o próximo passo", async () => {
    purchaseReward.mockResolvedValue({
      purchase: { total_coins: 120, reward: { name: "Caneca" }, status: "approved" },
      alreadyProcessed: false,
    });
    const { result, queryClient, invalidar } = montarResgate();
    // Saldo antes do resgate, como a tela de loja mantém em cache.
    queryClient.setQueryData(["profiles", "detail", "u1"], { coins: 500 });

    await act(async () => {
      await result.current.mutateAsync({ rewardId: "r1", quantity: 1 });
    });

    expect(purchaseReward).toHaveBeenCalledWith("u1", "r1", 1, undefined, undefined);
    const chaves = invalidar.mock.calls.map((c) => JSON.stringify(c[0]!.queryKey));
    expect(chaves).toContain(JSON.stringify(["shop"]));
    expect(chaves).toContain(JSON.stringify(["profiles"]));
    expect(toastSuccess).toHaveBeenCalledTimes(1);
    const [titulo, opcoes] = toastSuccess.mock.calls[0]!;
    expect(titulo).toBe("Caneca resgatado");
    expect((opcoes as { description: string }).description).toContain("Saldo: 380 moedas");
  });

  it("repetição do mesmo resgate avisa sem cobrar de novo", async () => {
    purchaseReward.mockResolvedValue({
      purchase: { total_coins: 0, reward: { name: "Caneca" }, status: "approved" },
      alreadyProcessed: true,
    });
    const { result } = montarResgate();
    await act(async () => {
      await result.current.mutateAsync({ rewardId: "r1" });
    });
    expect(toastInfo).toHaveBeenCalledWith(
      "Este resgate ja foi registrado. Nenhuma moeda a mais foi debitada.",
    );
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it("erro devolve o saldo debitado na hora e avisa", async () => {
    purchaseReward.mockRejectedValue(new Error("coins insuficientes"));
    const { result, queryClient } = montarResgate();
    queryClient.setQueryData(["profiles", "detail", "u1"], { coins: 500 });

    await act(async () => {
      await result.current.mutateAsync({ rewardId: "r1", quantity: 1 }).catch(() => undefined);
    });

    // 500 - 120 debitado no onMutate, devolvido no onError.
    expect(queryClient.getQueryData<{ coins: number }>(["profiles", "detail", "u1"])?.coins).toBe(500);
    expect(toastError).toHaveBeenCalledTimes(1);
    expect(toastError.mock.calls[0]![0]).toContain("Saldo insuficiente");
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it("recusa do servidor refaz também as promoções da tela", async () => {
    purchaseReward.mockRejectedValue(new Error("O preço mudou desde que você abriu o resgate."));
    const { result, queryClient } = montarResgate();
    const chavePromocoes = ["shop", "promotions", "active"];
    queryClient.setQueryData(chavePromocoes, []);

    await act(async () => {
      await result.current.mutateAsync({ rewardId: "r1", totalExibido: 96 }).catch(() => undefined);
    });

    expect(purchaseReward).toHaveBeenCalledWith("u1", "r1", 1, undefined, 96);
    expect(queryClient.getQueryState(chavePromocoes)?.isInvalidated).toBe(true);
    expect(toastError.mock.calls[0]![0]).toContain("suas moedas foram devolvidas");
    expect(toastError.mock.calls[0]![1]).toMatchObject({
      description: "O preço mudou desde que você abriu o resgate.",
    });
  });
});
