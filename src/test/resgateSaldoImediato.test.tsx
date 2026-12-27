import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Profile } from "@/services/profilesService";
import type { ShopReward } from "@/services/shopService";

/**
 * Etapa 65: o saldo exibido caia so depois do refetch. Com a API lenta o
 * colaborador via o saldo parado e clicava de novo. Agora debita na hora e
 * devolve com aviso se o servidor recusar.
 */
const comprar = vi.hoisted(() => ({ resposta: null as Promise<unknown> | null }));
const avisos = vi.hoisted(() => ({ erro: vi.fn(), sucesso: vi.fn(), info: vi.fn() }));

vi.mock("@/services/shopService", async (original) => {
  const real = await original<typeof import("@/services/shopService")>();
  return {
    ...real,
    shopService: {
      ...real.shopService,
      purchaseReward: vi.fn(() => comprar.resposta ?? Promise.resolve({})),
    },
  };
});
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u1" } }) }));
vi.mock("sonner", () => ({ toast: { error: avisos.erro, success: avisos.sucesso, info: avisos.info } }));

import { usePurchaseReward, shopKeys } from "@/hooks/useShop";
import { profileKeys } from "@/hooks/useProfiles";

const recompensa = { id: "r1", price_coins: 300, stock: 5 } as unknown as ShopReward;

function cenario() {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  cliente.setQueryData<Profile>(profileKeys.detail("u1"), { id: "u1", coins: 1200 } as Profile);
  cliente.setQueryData<ShopReward[]>(shopKeys.rewards(), [recompensa]);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={cliente}>{children}</QueryClientProvider>
  );
  const hook = renderHook(() => usePurchaseReward(), { wrapper });
  return { cliente, hook };
}

const saldo = (cliente: QueryClient) => cliente.getQueryData<Profile>(profileKeys.detail("u1"))?.coins;

beforeEach(() => {
  comprar.resposta = null;
  avisos.erro.mockReset();
  avisos.sucesso.mockReset();
});

describe("resgate da loja com saldo em tela (etapa 65)", () => {
  it("debita o saldo na hora, antes da resposta do servidor", async () => {
    let resolver: (v: unknown) => void = () => {};
    comprar.resposta = new Promise((r) => {
      resolver = r;
    });
    const { cliente, hook } = cenario();

    act(() => {
      hook.result.current.mutate({ rewardId: "r1", requestId: "k1" });
    });

    await waitFor(() => expect(saldo(cliente)).toBe(900));
    resolver({ purchase: { total_coins: 300 }, alreadyProcessed: false });
    await waitFor(() => expect(hook.result.current.isPending).toBe(false));
  });

  it("em erro devolve o saldo e avisa que as moedas voltaram", async () => {
    comprar.resposta = Promise.reject(new Error("Estoque esgotado"));
    const { cliente, hook } = cenario();

    act(() => {
      hook.result.current.mutate({ rewardId: "r1", requestId: "k1" });
    });

    await waitFor(() => expect(avisos.erro).toHaveBeenCalled());
    expect(saldo(cliente)).toBe(1200);
    expect(String(avisos.erro.mock.calls[0][0])).toMatch(/moedas foram devolvidas/i);
  });

  // Etapa 8 (plano 190): "Estoque insuficiente." contem "insuficiente" e caia no
  // aviso de saldo, mandando a pessoa conferir moedas que nao faltavam.
  it("estoque acabado avisa item esgotado, sem falar em saldo", async () => {
    comprar.resposta = Promise.reject(new Error("Estoque insuficiente."));
    const { hook } = cenario();

    act(() => {
      hook.result.current.mutate({ rewardId: "r1", requestId: "k1" });
    });

    await waitFor(() => expect(avisos.erro).toHaveBeenCalled());
    const [titulo, opcoes] = avisos.erro.mock.calls[0];
    expect(titulo).toBe("Item esgotado — suas moedas foram devolvidas.");
    expect(opcoes.description).toBe("O item aparece como esgotado na loja.");
  });

  it("moedas insuficientes continua avisando sobre o saldo", async () => {
    comprar.resposta = Promise.reject(new Error("Moedas insuficientes."));
    const { hook } = cenario();

    act(() => {
      hook.result.current.mutate({ rewardId: "r1", requestId: "k1" });
    });

    await waitFor(() => expect(avisos.erro).toHaveBeenCalled());
    expect(String(avisos.erro.mock.calls[0][0])).toMatch(/^Saldo insuficiente/);
  });

  // Plano 200, etapa 65: o cache debitava o preco cheio mesmo com oferta ativa,
  // e o estoque so mudava depois do refetch.
  it("debita o preço com promoção e baixa o estoque na hora; em erro devolve os dois", async () => {
    let recusar: (motivo: Error) => void = () => {};
    comprar.resposta = new Promise((_, rejeitar) => {
      recusar = rejeitar;
    });
    const { cliente, hook } = cenario();
    const estoque = () => cliente.getQueryData<ShopReward[]>(shopKeys.rewards())?.[0]?.stock;

    act(() => {
      hook.result.current.mutate({ rewardId: "r1", requestId: "k1", precoUnitario: 200 });
    });

    await waitFor(() => expect(saldo(cliente)).toBe(1000));
    expect(estoque()).toBe(4);

    recusar(new Error("Falha no servidor"));
    await waitFor(() => expect(avisos.erro).toHaveBeenCalled());
    expect(saldo(cliente)).toBe(1200);
    expect(estoque()).toBe(5);
  });
});
