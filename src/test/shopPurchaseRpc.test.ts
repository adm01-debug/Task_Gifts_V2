import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * A compra é uma transação no banco (purchase_shop_reward): preço, promoção,
 * estoque e débito são decididos no servidor. O cliente manda só recompensa e
 * quantidade — o caminho antigo (spend_coins + UPDATE de estoque + INSERT de
 * compra pelo browser) foi removido, porque com ele qualquer usuário autenticado
 * comprava pelo preço que quisesse.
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
          : { id: "p1", user_id: "u1", reward_id: "r1", quantity: 1, total_coins: 40 },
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

  it("usa a RPC transacional e manda só recompensa e quantidade", async () => {
    estado.rpc = async () => ({
      data: [{ purchase_id: "p1", total_coins: 40, unit_price: 40, coins_restantes: 10, promotion_id: null }],
      error: null,
    });

    const compra = await shopService.purchaseReward("u1", "r1", 1, "chave-123");

    expect(compra.purchase.id).toBe("p1");
    expect(compra.purchase.total_coins).toBe(40);
    expect(compra.alreadyProcessed).toBe(false);
    const rpc = chamadas.find((c) => c.nome === "rpc:purchase_shop_reward");
    expect(rpc?.args).toEqual({ p_reward_id: "r1", p_quantity: 1, p_request_id: "chave-123" });
    const rpcs = chamadas.filter((c) => c.nome.startsWith("rpc:")).map((c) => c.nome);
    expect(rpcs).not.toContain("rpc:spend_coins");
    expect(chamadas.some((c) => c.nome === "shop_rewards.update")).toBe(false);
    expect(chamadas.some((c) => c.nome === "shop_purchases.insert")).toBe(false);
  });

  it("sem a RPC no banco, a compra falha em vez de cair no caminho inseguro", async () => {
    estado.rpc = async () => ({
      data: null,
      error: { code: "42883", message: "function public.purchase_shop_reward(uuid, integer) does not exist" },
    });

    await expect(shopService.purchaseReward("u1", "r1", 1, "chave-123")).rejects.toThrow(/N.o foi poss.*concluir o resgate/);
    expect(chamadas.some((c) => c.nome === "rpc:spend_coins")).toBe(false);
    expect(chamadas.some((c) => c.nome === "shop_purchases.insert")).toBe(false);
  });

  it("erro de negócio da RPC vira mensagem em português", async () => {
    estado.rpc = async () => ({ data: null, error: { code: "P0001", message: "coins insuficientes" } });
    await expect(shopService.purchaseReward("u1", "r1", 1, "chave-123")).rejects.toThrow("Moedas insuficientes.");
  });

  it("estoque insuficiente também é traduzido", async () => {
    estado.rpc = async () => ({ data: null, error: { code: "P0001", message: "estoque insuficiente" } });
    await expect(shopService.purchaseReward("u1", "r1", 1, "chave-123")).rejects.toThrow("Estoque insuficiente.");
  });

  it("promocao esgotada e recusada, nunca cobrada pelo preco cheio", async () => {
    // A RPC (20261232090000) recusa quando current_claims + quantidade passa de
    // max_claims. Antes disso o SELECT da promocao nao achava nada e a compra
    // seguia pelo preco cheio — o cliente pagava mais do que a tela mostrou.
    estado.rpc = async () => ({
      data: null,
      error: { code: "22023", message: "promocao esgotada ou expirada" },
    });
    await expect(shopService.purchaseReward("u1", "r1", 1, "chave-123"))
      .rejects.toThrow("A promoção terminou. O desconto não está mais disponível.");
    expect(chamadas.some((c) => c.nome === "shop_purchases.insert")).toBe(false);
  });

  it("reconhece a repeticao da chave e nao repete efeitos colaterais", async () => {
    estado.rpc = async () => ({
      data: [{ purchase_id: "p1", total_coins: 40, unit_price: 40, coins_restantes: 10, promotion_id: null, already_processed: true }],
      error: null,
    });

    const resultado = await shopService.purchaseReward("u1", "r1", 1, "chave-123");

    expect(resultado.alreadyProcessed).toBe(true);
    expect(resultado.purchase.id).toBe("p1");
    // Sem nova notificacao: a primeira execucao ja registrou tudo.
    expect(chamadas.filter((c) => c.nome === "notifications.insert")).toHaveLength(0);
  });

  it("compra sem id de registro é tratada como falha", async () => {
    estado.rpc = async () => ({ data: [], error: null });
    await expect(shopService.purchaseReward("u1", "r1", 1, "chave-123")).rejects.toThrow(/N.o foi poss.*registrar o resgate/);
  });

  it("com o total exibido, pede ao banco que recuse cobrar acima dele", async () => {
    estado.rpc = async () => ({
      data: [{ purchase_id: "p1", total_coins: 40, unit_price: 40, coins_restantes: 10, promotion_id: null }],
      error: null,
    });

    await shopService.purchaseReward("u1", "r1", 1, "chave-123", 40);

    const rpcs = chamadas.filter((c) => c.nome.startsWith("rpc:"));
    expect(rpcs).toEqual([
      {
        nome: "rpc:purchase_shop_reward_com_teto",
        args: { p_reward_id: "r1", p_quantity: 1, p_request_id: "chave-123", p_total_maximo: 40 },
      },
    ]);
  });

  it("promoção vencida com o diálogo aberto: avisa o preço novo e não compra pelo cheio", async () => {
    estado.rpc = async () => ({ data: null, error: { code: "22023", message: "preco mudou" } });

    await expect(shopService.purchaseReward("u1", "r1", 1, "chave-123", 40))
      .rejects.toThrow("O preço mudou desde que você abriu o resgate.");

    expect(chamadas.filter((c) => c.nome.startsWith("rpc:")).map((c) => c.nome))
      .toEqual(["rpc:purchase_shop_reward_com_teto"]);
  });

  it.each(["PGRST202", "42883"])("banco sem a função nova (%s) cai na compra de sempre", async (code) => {
    estado.rpc = async (nome) =>
      nome === "purchase_shop_reward_com_teto"
        ? { data: null, error: { code, message: "função ausente" } }
        : { data: [{ purchase_id: "p1", total_coins: 40 }], error: null };

    const compra = await shopService.purchaseReward("u1", "r1", 1, "chave-123", 40);

    expect(compra.purchase.id).toBe("p1");
    expect(chamadas.find((c) => c.nome === "rpc:purchase_shop_reward")?.args)
      .toEqual({ p_reward_id: "r1", p_quantity: 1, p_request_id: "chave-123" });
  });
});
