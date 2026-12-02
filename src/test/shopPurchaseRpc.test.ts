import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * A compra passa a ser uma transação no banco (purchase_shop_reward). Enquanto
 * a migration não estiver aplicada em produção, a RPC não existe e o serviço
 * precisa seguir pelo caminho antigo — senão a loja para de vender.
 */
const chamadas: Array<{ nome: string; args: unknown }> = [];
const estado = vi.hoisted(() => ({
  rpc: null as null | ((nome: string, args: unknown) => Promise<{ data: unknown; error: unknown }>),
}));

vi.mock("@/integrations/supabase/client", () => {
  const tabela = (nome: string) => {
    const api = {
      select: () => api,
      insert: (valores: unknown) => { chamadas.push({ nome: `${nome}.insert`, args: valores }); return api; },
      update: (valores: unknown) => { chamadas.push({ nome: `${nome}.update`, args: valores }); return api; },
      eq: () => api,
      maybeSingle: async () => ({
        data: nome === "shop_rewards"
          ? { id: "r1", name: "Caneca", price_coins: 50, stock: 3 }
          : { id: "p1", user_id: "u1", reward_id: "r1", quantity: 1, total_coins: 50 },
        error: null,
      }),
      single: async () => ({ data: { id: "p1" }, error: null }),
    };
    return api;
  };
  return {
    supabase: {
      from: (nome: string) => tabela(nome),
      rpc: (nome: string, args: unknown) => {
        chamadas.push({ nome: `rpc:${nome}`, args });
        return estado.rpc!(nome, args);
      },
    },
  };
});
vi.mock("@/services/auditService", () => ({ auditService: { log: vi.fn().mockResolvedValue(undefined) } }));
vi.mock("@/services/notificationsService", () => ({ notificationsService: { create: vi.fn().mockResolvedValue(undefined) } }));
vi.mock("@/services/loggingService", () => ({ logger: { apiError: vi.fn() } }));

const { shopService } = await import("@/services/shopService");

describe("compra da loja", () => {
  beforeEach(() => { chamadas.length = 0; });

  it("usa a RPC transacional quando ela existe e ignora o preço do cliente", async () => {
    estado.rpc = async (nome) =>
      nome === "purchase_shop_reward"
        ? { data: [{ purchase_id: "p1", total_coins: 40, unit_price: 40, coins_restantes: 10 }], error: null }
        : { data: null, error: { code: "42883", message: "x" } };

    const compra = await shopService.purchaseReward("u1", "r1", 1, 999999);

    expect(compra.id).toBe("p1");
    const rpcs = chamadas.filter((c) => c.nome.startsWith("rpc:")).map((c) => c.nome);
    expect(rpcs).toEqual(["rpc:purchase_shop_reward"]);
    expect(rpcs).not.toContain("rpc:spend_coins");
    // nada de UPDATE de estoque nem INSERT de compra pelo cliente
    expect(chamadas.some((c) => c.nome === "shop_rewards.update")).toBe(false);
    expect(chamadas.some((c) => c.nome === "shop_purchases.insert")).toBe(false);
  });

  it("cai no caminho antigo quando a função ainda não existe no banco", async () => {
    estado.rpc = async (nome) =>
      nome === "purchase_shop_reward"
        ? { data: null, error: { code: "42883", message: 'function public.purchase_shop_reward(uuid, integer) does not exist' } }
        : { data: null, error: null };

    const compra = await shopService.purchaseReward("u1", "r1", 1);

    expect(compra.id).toBe("p1");
    const rpcs = chamadas.filter((c) => c.nome.startsWith("rpc:")).map((c) => c.nome);
    expect(rpcs).toEqual(["rpc:purchase_shop_reward", "rpc:spend_coins"]);
    expect(chamadas.some((c) => c.nome === "shop_purchases.insert")).toBe(true);
  });

  it("erro de negócio da RPC vira mensagem em português, sem cair no caminho antigo", async () => {
    estado.rpc = async () => ({ data: null, error: { code: "P0001", message: "coins insuficientes" } });
    await expect(shopService.purchaseReward("u1", "r1", 1)).rejects.toThrow("Moedas insuficientes.");
    expect(chamadas.filter((c) => c.nome === "rpc:spend_coins")).toHaveLength(0);
  });

  it("estoque insuficiente também é traduzido", async () => {
    estado.rpc = async () => ({ data: null, error: { code: "P0001", message: "estoque insuficiente" } });
    await expect(shopService.purchaseReward("u1", "r1", 1)).rejects.toThrow("Estoque insuficiente.");
  });
});
