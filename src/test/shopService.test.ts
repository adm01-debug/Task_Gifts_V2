import { beforeEach, describe, expect, it, vi } from "vitest";
import { shopService } from "@/services/shopService";
import { auditService } from "@/services/auditService";
import { notificationsService } from "@/services/notificationsService";

const db = vi.hoisted(() => {
  const state: any = { filas: new Map<string, any[]>(), calls: [] as any[], rpcRes: { data: null, error: null } };
  const responder = (chave: string) => {
    const fila = state.filas.get(chave);
    if (fila && fila.length > 0) return fila.shift();
    return { data: null, error: null };
  };
  const builder = (tabela: string) => {
    const b: any = {};
    for (const op of ["select", "eq", "in", "order", "limit", "range", "insert", "update", "delete", "lte", "gt"]) {
      b[op] = (...a: any[]) => { state.calls.push({ op, args: a, tabela }); return b; };
    }
    b.maybeSingle = async () => responder(tabela);
    b.single = async () => responder(tabela);
    b.then = (ok: any, err: any) => Promise.resolve(responder(tabela)).then(ok, err);
    return b;
  };
  return {
    state,
    from: (t: string) => builder(t),
    rpc: (nome: string, args: any) => {
      state.calls.push({ op: "rpc", args: [nome, args] });
      return Promise.resolve(state.rpcRes);
    },
    ler: (t: string, ...rs: any[]) => state.filas.set(t, rs),
  };
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: db.from, rpc: db.rpc } }));
vi.mock("@/services/auditService", () => ({ auditService: { log: vi.fn(async () => {}) } }));
vi.mock("@/services/notificationsService", () => ({ notificationsService: { create: vi.fn(async () => {}) } }));
vi.mock("@/services/loggingService", () => ({ logger: { apiError: vi.fn(), warn: vi.fn() } }));

const compra = { id: "p1", user_id: "u1", reward_id: "r1", quantity: 1, total_coins: 100, status: "pending" };

beforeEach(() => {
  db.state.filas.clear();
  db.state.calls.length = 0;
  db.state.rpcRes = { data: null, error: null };
  vi.clearAllMocks();
});

describe("shopService — catálogo", () => {
  it("getRewards só traz ativas, ordenadas por raridade e preço", async () => {
    db.ler("shop_rewards", { data: [{ id: "r1" }], error: null });

    const r = await shopService.getRewards();

    expect(r).toHaveLength(1);
    expect(db.state.calls.find((c: any) => c.op === "eq").args).toEqual(["is_active", true]);
    const orders = db.state.calls.filter((c: any) => c.op === "order").map((c: any) => c.args);
    expect(orders[0][0]).toBe("rarity");
    expect(orders[1]).toEqual(["price_coins", { ascending: true }]);
  });

  it("getRewards devolve [] com data null", async () => {
    db.ler("shop_rewards", { data: null, error: null });
    await expect(shopService.getRewards()).resolves.toEqual([]);
  });

  it("getRewardsByCategory filtra categoria", async () => {
    db.ler("shop_rewards", { data: null, error: null });

    await shopService.getRewardsByCategory("experience");

    const eqs = db.state.calls.filter((c: any) => c.op === "eq").map((c: any) => c.args);
    expect(eqs).toContainEqual(["category", "experience"]);
  });

  it("getUserPurchases ordena do mais recente", async () => {
    db.ler("shop_purchases", { data: [compra], error: null });

    const r = await shopService.getUserPurchases("u1");

    expect(r[0].id).toBe("p1");
    expect(db.state.calls.find((c: any) => c.op === "order").args).toEqual(["created_at", { ascending: false }]);
  });

  it("getUserPurchases pagina e nao pede todas as colunas (etapa 132)", async () => {
    db.ler("shop_purchases", { data: [compra], error: null });

    await shopService.getUserPurchases("u1");

    const faixa = db.state.calls.find((c: any) => c.op === "range");
    expect(faixa.args).toEqual([0, 49]);
    const select = db.state.calls.find((c: any) => c.op === "select");
    // `*` + reward:* repetia todas as colunas da recompensa em cada linha.
    expect(select.args[0]).not.toContain("*,");
    expect(select.args[0]).toContain("reward:shop_rewards(");
  });

  it("getAllPurchasesAdmin pagina a listagem (etapa 132)", async () => {
    db.ler("shop_purchases", { data: [compra], error: null });
    db.state.rpcRes = { data: [{ id: "u1", email: "a@b.c" }], error: null };

    await shopService.getAllPurchasesAdmin();

    expect(db.state.calls.find((c: any) => c.op === "range").args).toEqual([0, 49]);
    const select = db.state.calls.find((c: any) => c.op === "select" && c.tabela === "shop_purchases");
    expect(select.args[0]).not.toContain('"*"');
    expect(select.args[0]).not.toMatch(/select\(\*\*/);
    // Campos que a tela de pedidos realmente usa continuam no SELECT.
    for (const campo of ["requires_dual_approval", "first_approver_id", "risk_level", "notes"]) {
      expect(select.args[0]).toContain(campo);
    }
  });

  it("getAllPurchasesAdmin filtra o status e pede a página no servidor (etapa 132)", async () => {
    db.ler("shop_purchases", { data: [], error: null });

    await shopService.getAllPurchasesAdmin({ status: "pending", inicio: 50 });

    expect(db.state.calls.find((c: any) => c.op === "eq").args).toEqual(["status", "pending"]);
    expect(db.state.calls.find((c: any) => c.op === "range").args).toEqual([50, 99]);
  });

  it("countPurchasesAdmin conta sem trazer linhas e propaga erro (etapa 132)", async () => {
    db.ler("shop_purchases", { count: 7, error: null }, { count: null, error: new Error("negado") });

    await expect(shopService.countPurchasesAdmin("pending")).resolves.toBe(7);
    expect(db.state.calls.find((c: any) => c.op === "select").args[1]).toEqual({ count: "exact", head: true });
    await expect(shopService.countPurchasesAdmin()).rejects.toThrow("negado");
  });

  it("getUserPurchases propaga erro", async () => {
    db.ler("shop_purchases", { data: null, error: new Error("negado") });
    await expect(shopService.getUserPurchases("u1")).rejects.toThrow("negado");
  });
});

describe("shopService — compra", () => {
  it("purchaseReward usa a RPC com quantidade e chave de idempotência", async () => {
    db.state.rpcRes = { data: [{ purchase_id: "p1", total_coins: 100 }], error: null };
    db.ler("shop_rewards", { data: { name: "Caneca" }, error: null });
    db.ler("shop_purchases", { data: compra, error: null });

    const r = await shopService.purchaseReward("u1", "r1", 2, "req-1");

    expect(r.purchase.id).toBe("p1");
    expect(r.alreadyProcessed).toBe(false);
    expect(db.state.calls.find((c: any) => c.op === "rpc").args).toEqual([
      "purchase_shop_reward",
      { p_reward_id: "r1", p_quantity: 2, p_request_id: "req-1" },
    ]);
    expect(auditService.log).toHaveBeenCalledWith(expect.objectContaining({
      action: "coins_spent", entity_id: "p1",
    }));
    expect(notificationsService.create).toHaveBeenCalledWith(expect.objectContaining({
      message: "Você resgatou: Caneca",
    }));
  });

  it("purchaseReward sem requestId envia null", async () => {
    db.state.rpcRes = { data: { purchase_id: "p1", total_coins: 10 }, error: null };
    db.ler("shop_rewards", { data: { name: "X" }, error: null });
    db.ler("shop_purchases", { data: compra, error: null });

    await shopService.purchaseReward("u1", "r1");

    expect(db.state.calls.find((c: any) => c.op === "rpc").args[1].p_request_id).toBeNull();
    expect(db.state.calls.find((c: any) => c.op === "rpc").args[1].p_quantity).toBe(1);
  });

  it("purchaseReward repetida não duplica auditoria nem notificação", async () => {
    db.state.rpcRes = { data: [{ purchase_id: "p1", total_coins: 100, already_processed: true }], error: null };
    db.ler("shop_rewards", { data: { name: "Caneca" }, error: null });
    db.ler("shop_purchases", { data: compra, error: null });

    const r = await shopService.purchaseReward("u1", "r1", 1, "req-1");

    expect(r.alreadyProcessed).toBe(true);
    expect(auditService.log).not.toHaveBeenCalled();
    expect(notificationsService.create).not.toHaveBeenCalled();
  });

  it("purchaseReward monta a compra quando a linha não volta do banco", async () => {
    db.state.rpcRes = { data: { purchase_id: "p9", total_coins: 30 }, error: null };
    db.ler("shop_rewards", { data: { name: "X" }, error: null });
    db.ler("shop_purchases", { data: null, error: null });

    const r = await shopService.purchaseReward("u1", "r1", 3);

   expect(r.purchase).toMatchObject({ id: "p9", quantity: 3, total_coins: 30, status: "pending" });
  });

  it("purchaseReward falha quando a RPC não devolve purchase_id", async () => {
    db.state.rpcRes = { data: [], error: null };
    await expect(shopService.purchaseReward("u1", "r1")).rejects.toThrow("Não foi possível registrar o resgate");
  });

  it("purchaseReward traduz 'coins insuficientes'", async () => {
    db.state.rpcRes = { data: null, error: { message: "coins insuficientes para esta compra" } };
    await expect(shopService.purchaseReward("u1", "r1")).rejects.toThrow("Moedas insuficientes.");
  });

  it("purchaseReward traduz estoque esgotado", async () => {
    db.state.rpcRes = { data: null, error: { message: "estoque insuficiente" } };
    await expect(shopService.purchaseReward("u1", "r1")).rejects.toThrow("Estoque insuficiente.");
  });

  it("purchaseReward esconde erro de infraestrutura", async () => {
    db.state.rpcRes = { data: null, error: { message: "function purchase_shop_reward does not exist" } };
    await expect(shopService.purchaseReward("u1", "r1")).rejects.toThrow("Não foi possível concluir o resgate.");
  });

  it("purchaseReward mantém mensagem de regra desconhecida", async () => {
    db.state.rpcRes = { data: null, error: { message: "limite de resgates atingido" } };
    await expect(shopService.purchaseReward("u1", "r1")).rejects.toThrow("limite de resgates atingido");
  });

  it("purchaseReward não quebra quando a auditoria falha", async () => {
    (auditService.log as any).mockRejectedValueOnce(new Error("auditoria fora"));
    db.state.rpcRes = { data: { purchase_id: "p1", total_coins: 10 }, error: null };
    db.ler("shop_rewards", { data: { name: "X" }, error: null });
    db.ler("shop_purchases", { data: compra, error: null });

    await expect(shopService.purchaseReward("u1", "r1")).resolves.toBeTruthy();
    expect(notificationsService.create).toHaveBeenCalled();
  });
});

describe("shopService — configuração visual", () => {
  it("getRarityConfig cobre as 4 raridades", () => {
    for (const r of ["common", "rare", "epic", "legendary"] as const) {
      expect(shopService.getRarityConfig(r).label).toBeTruthy();
    }
    expect(shopService.getRarityConfig("legendary").label).toBe("Lendário");
  });

  it("getCategoryConfig cobre as 3 categorias", () => {
    expect(shopService.getCategoryConfig("product").label).toBe("Produto");
    expect(shopService.getCategoryConfig("benefit").icon).toBe("🌟");
    expect(shopService.getCategoryConfig("experience").label).toBe("Experiência");
  });
});

describe("shopService — promoções", () => {
  it("getActivePromotions filtra a janela de vigência", async () => {
    db.ler("shop_promotions", { data: null, error: null });

    await expect(shopService.getActivePromotions()).resolves.toEqual([]);

    const eqs = db.state.calls.filter((c: any) => c.op === "eq").map((c: any) => c.args);
    expect(eqs).toContainEqual(["is_active", true]);
    expect(db.state.calls.some((c: any) => c.op === "lte" && c.args[0] === "starts_at")).toBe(true);
    expect(db.state.calls.some((c: any) => c.op === "gt" && c.args[0] === "ends_at")).toBe(true);
  });

  it("getAllPromotionsAdmin traz todas, mais recentes primeiro", async () => {
    db.ler("shop_promotions", { data: [{ id: "pr1" }], error: null });

    const r = await shopService.getAllPromotionsAdmin();

    expect(r).toHaveLength(1);
    expect(db.state.calls.some((c: any) => c.op === "eq")).toBe(false);
    expect(db.state.calls.find((c: any) => c.op === "order").args).toEqual(["created_at", { ascending: false }]);
  });

  it("createPromotion exige retorno da linha", async () => {
    db.ler("shop_promotions", { data: null, error: null });
    await expect(shopService.createPromotion({ title: "X" } as any)).rejects.toThrow("Não foi possível criar a promoção");
  });

  it("createPromotion devolve a promoção criada", async () => {
    db.ler("shop_promotions", { data: { id: "pr1", title: "X" }, error: null });
    const r = await shopService.createPromotion({ title: "X" } as any);
    expect(r.id).toBe("pr1");
  });

  it("updatePromotion lança quando a promoção não existe", async () => {
    db.ler("shop_promotions", { data: null, error: null });
    await expect(shopService.updatePromotion("pr1", { title: "Y" } as any)).rejects.toThrow("Promoção não encontrada.");
  });

  it("deletePromotion propaga erro e resolve sem erro", async () => {
    db.ler("shop_promotions", { data: null, error: new Error("fk") });
    await expect(shopService.deletePromotion("pr1")).rejects.toThrow("fk");

    db.ler("shop_promotions", { data: null, error: null });
    await expect(shopService.deletePromotion("pr1")).resolves.toBeUndefined();
  });

  it("getDiscountedPrice aplica desconto em moedas antes do percentual", () => {
    expect(shopService.getDiscountedPrice(100, 50, 30)).toBe(70);
  });

  it("getDiscountedPrice com 0 em moedas não aplica o percentual, como o banco", () => {
    expect(shopService.getDiscountedPrice(100, 20, 0)).toBe(100);
  });

  it("getDiscountedPrice arredonda o percentual", () => {
    expect(shopService.getDiscountedPrice(99, 15, null)).toBe(84);
    expect(shopService.getDiscountedPrice(100, 33, null)).toBe(67);
  });

  it("getDiscountedPrice não fica negativo", () => {
    expect(shopService.getDiscountedPrice(10, null, 50)).toBe(0);
  });

  it("getDiscountedPrice sem desconto mantém o preço", () => {
    expect(shopService.getDiscountedPrice(100, null, null)).toBe(100);
    expect(shopService.getDiscountedPrice(100, 0, 0)).toBe(100);
  });
});

describe("shopService — admin de recompensas", () => {
  it("getAllRewardsAdmin traz inativas também", async () => {
    db.ler("shop_rewards", { data: [{ id: "r1" }], error: null });

    const r = await shopService.getAllRewardsAdmin();

    expect(r).toHaveLength(1);
    expect(db.state.calls.some((c: any) => c.op === "eq")).toBe(false);
  });

  it("createReward exige retorno da linha", async () => {
    db.ler("shop_rewards", { data: null, error: null });
    await expect(shopService.createReward({ name: "X" } as any)).rejects.toThrow("Não foi possível criar a recompensa");
  });

  it("createReward devolve a recompensa criada", async () => {
    db.ler("shop_rewards", { data: { id: "r1", name: "X" }, error: null });
    await expect(shopService.createReward({ name: "X" } as any)).resolves.toMatchObject({ id: "r1" });
  });

  it("updateReward lança quando não existe", async () => {
    db.ler("shop_rewards", { data: null, error: null });
    await expect(shopService.updateReward("r1", { price_coins: 5 } as any)).rejects.toThrow("Recompensa não encontrada.");
  });

  it("updateReward envia o patch e filtra por id", async () => {
    db.ler("shop_rewards", { data: { id: "r1", price_coins: 5 }, error: null });

    const r = await shopService.updateReward("r1", { price_coins: 5 } as any);

    expect(r.price_coins).toBe(5);
    expect(db.state.calls.find((c: any) => c.op === "update").args[0]).toEqual({ price_coins: 5 });
    expect(db.state.calls.find((c: any) => c.op === "eq").args).toEqual(["id", "r1"]);
  });

  it("deleteReward propaga erro", async () => {
    db.ler("shop_rewards", { data: null, error: new Error("tem compras") });
    await expect(shopService.deleteReward("r1")).rejects.toThrow("tem compras");
  });

  it("getAllPurchasesAdmin devolve [] com data null", async () => {
    db.ler("shop_purchases", { data: null, error: null });
    await expect(shopService.getAllPurchasesAdmin()).resolves.toEqual([]);
  });
});
