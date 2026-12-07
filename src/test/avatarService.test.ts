import { beforeEach, describe, expect, it, vi } from "vitest";
import { avatarService } from "@/services/avatarService";

const h = vi.hoisted(() => {
  const state: any = { filas: new Map<string, any[]>(), calls: [] as any[], rpcCalls: [] as any[], rpcResp: { error: null } as any, warns: [] as any[] };
  const proxima = (t: string) => {
    const f = state.filas.get(t);
    if (f && f.length > 0) return f.shift();
    return { data: null, error: null };
  };
  const builder = (t: string) => {
    const b: any = { then: (ok: any, err: any) => Promise.resolve(proxima(t)).then(ok, err) };
    for (const op of ["select", "eq", "order", "insert", "update"]) {
      b[op] = (...a: any[]) => { state.calls.push({ op, args: a, tabela: t }); return b; };
    }
    b.single = async () => proxima(t);
    b.maybeSingle = async () => proxima(t);
    return b;
  };
  return {
    state,
    from: (t: string) => builder(t),
    rpc: (nome: string, args?: any) => { state.rpcCalls.push({ nome, args }); return Promise.resolve(state.rpcResp); },
    warn: (...a: any[]) => state.warns.push(a),
    ler: (t: string, ...rs: any[]) => state.filas.set(t, rs),
    tabela: (t: string) => state.calls.filter((c: any) => c.tabela === t),
  };
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: h.from, rpc: h.rpc } }));
vi.mock("@/services/loggingService", () => ({
  logger: { warn: (...a: any[]) => h.warn(...a), error: vi.fn(), info: vi.fn(), apiError: vi.fn() },
}));

const item = (over: any = {}) => ({
  id: "i1", name: "Fundo Azul", description: null, category: "background", icon: "🎨",
  preview_color: "#00f", rarity: "common", unlock_type: "default", unlock_requirement: null,
  unlock_achievement_key: null, price_coins: null, is_active: true, created_at: "2026-01-01T00:00:00Z", ...over });

const config = (over: any = {}) => ({
  id: "cfg1", user_id: "u1", selected_background: null, selected_frame: null,
  selected_accessory: null, selected_effect: null, selected_badge_style: null,
  updated_at: "2026-01-01T00:00:00Z", ...over });

beforeEach(() => {
  h.state.filas.clear();
  h.state.calls.length = 0;
  h.state.rpcCalls.length = 0;
  h.state.warns.length = 0;
  h.state.rpcResp = { error: null };
});

describe("avatarService.getAllItems", () => {
  it("lista só itens ativos, por categoria e raridade", async () => {
    h.ler("avatar_items", { data: [item()], error: null });

    await avatarService.getAllItems();

    const c = h.tabela("avatar_items");
    expect(c.find((x: any) => x.op === "eq").args).toEqual(["is_active", true]);
    expect(c.filter((x: any) => x.op === "order").map((x: any) => x.args)).toEqual([["category"], ["rarity"]]);
  });

  it("sem itens devolve []", async () => {
    h.ler("avatar_items", { data: null, error: null });

    await expect(avatarService.getAllItems()).resolves.toEqual([]);
  });

  it("erro propaga", async () => {
    h.ler("avatar_items", { data: null, error: { message: "rls" } });

    await expect(avatarService.getAllItems()).rejects.toEqual({ message: "rls" });
  });
});

describe("avatarService.getUserOwnedItems", () => {
  it("filtra pelo usuário", async () => {
    h.ler("user_avatar_items", { data: [{ id: "o1", user_id: "u1", item_id: "i1", unlocked_at: "x" }], error: null });

    const r = await avatarService.getUserOwnedItems("u1");

    expect(h.tabela("user_avatar_items").find((x: any) => x.op === "eq").args).toEqual(["user_id", "u1"]);
    expect(r).toHaveLength(1);
  });

  it("sem itens devolve []", async () => {
    h.ler("user_avatar_items", { data: null, error: null });

    await expect(avatarService.getUserOwnedItems("u1")).resolves.toEqual([]);
  });
});

describe("avatarService.getUserConfig", () => {
  it("busca a configuração do usuário", async () => {
    h.ler("user_avatar_config", { data: config(), error: null });

    const r = await avatarService.getUserConfig("u1");

    expect(h.tabela("user_avatar_config").find((x: any) => x.op === "eq").args).toEqual(["user_id", "u1"]);
    expect(r?.id).toBe("cfg1");
  });

  it("sem configuração devolve null", async () => {
    h.ler("user_avatar_config", { data: null, error: null });

    await expect(avatarService.getUserConfig("u1")).resolves.toBeNull();
  });
});

describe("avatarService.getItemsWithOwnership", () => {
  const montar = async (itens: any[], donos: string[], nivel = 10, streak = 10) => {
    h.ler("avatar_items", { data: itens, error: null });
    h.ler("user_avatar_items", { data: donos.map((id) => ({ item_id: id })), error: null });
    return avatarService.getItemsWithOwnership("u1", nivel, streak);
  };

  it("marca item já possuído e não permite desbloquear de novo", async () => {
    const [r] = await montar([item()], ["i1"]);

    expect(r.owned).toBe(true);
    expect(r.canUnlock).toBe(false);
    expect(r.unlockReason).toBe("");
  });

  it("item padrão é gratuito e desbloqueável", async () => {
    const [r] = await montar([item()], []);

    expect(r.canUnlock).toBe(true);
    expect(r.unlockReason).toBe("Disponível gratuitamente");
  });

  it("item por nível libera ao atingir o requisito", async () => {
    const [ok] = await montar([item({ unlock_type: "level", unlock_requirement: 10 })], [], 10, 0);
    expect(ok.canUnlock).toBe(true);
    expect(ok.unlockReason).toBe("Desbloqueável agora!");

    h.state.filas.clear();
    h.state.calls.length = 0;
    const [nao] = await montar([item({ unlock_type: "level", unlock_requirement: 11 })], [], 10, 0);
    expect(nao.canUnlock).toBe(false);
    expect(nao.unlockReason).toBe("Necessário nível 11");
  });

  it("item por streak libera ao atingir o requisito", async () => {
    const [ok] = await montar([item({ unlock_type: "streak", unlock_requirement: 7 })], [], 0, 7);
    expect(ok.canUnlock).toBe(true);

    h.state.filas.clear();
    const [nao] = await montar([item({ unlock_type: "streak", unlock_requirement: 8 })], [], 0, 7);
    expect(nao.canUnlock).toBe(false);
    expect(nao.unlockReason).toBe("Necessário streak de 8 dias");
  });

  it("requisito ausente conta como zero", async () => {
    const [r] = await montar([item({ unlock_type: "level", unlock_requirement: null })], [], 0, 0);

    expect(r.canUnlock).toBe(true);
  });

  it("item de compra mostra o preço em moedas", async () => {
    const [r] = await montar([item({ unlock_type: "purchase", price_coins: 250 })], []);

    expect(r.canUnlock).toBe(true);
    expect(r.unlockReason).toBe("250 coins");
  });

  it("item de conquista não libera direto pela tela", async () => {
    const [r] = await montar([item({ unlock_type: "achievement", unlock_achievement_key: "x" })], []);

    expect(r.canUnlock).toBe(false);
    expect(r.unlockReason).toBe("Desbloqueie uma conquista especial");
  });

  it("item especial de evento não libera direto", async () => {
    const [r] = await montar([item({ unlock_type: "special" })], []);

    expect(r.canUnlock).toBe(false);
    expect(r.unlockReason).toBe("Item especial de evento");
  });

  it("preserva todos os itens na ordem recebida", async () => {
    const r = await montar([item({ id: "a" }), item({ id: "b" }), item({ id: "c" })], ["b"]);

    expect(r.map((x) => x.id)).toEqual(["a", "b", "c"]);
    expect(r.map((x) => x.owned)).toEqual([false, true, false]);
  });
});

describe("avatarService.unlockItem", () => {
  it("registra o item para o usuário", async () => {
    h.ler("user_avatar_items", { error: null });

    await avatarService.unlockItem("u1", "i1");

    expect(h.tabela("user_avatar_items").find((x: any) => x.op === "insert").args[0]).toEqual({ user_id: "u1", item_id: "i1" });
  });

  it("erro propaga", async () => {
    h.ler("user_avatar_items", { error: { message: "duplicado" } });

    await expect(avatarService.unlockItem("u1", "i1")).rejects.toEqual({ message: "duplicado" });
  });
});

describe("avatarService.purchaseItem", () => {
  it("debita as moedas no banco e libera o item", async () => {
    h.ler("user_avatar_items", { error: null });

    await avatarService.purchaseItem("u1", "i1", 250);

    expect(h.state.rpcCalls[0]).toEqual({ nome: "spend_coins", args: { p_user_id: "u1", p_amount: 250 } });
    expect(h.tabela("user_avatar_items").find((x: any) => x.op === "insert").args[0]).toEqual({ user_id: "u1", item_id: "i1" });
  });

  it("traduz saldo insuficiente para mensagem clara", async () => {
    h.state.rpcResp = { error: { message: "coins insuficientes" } };

    await expect(avatarService.purchaseItem("u1", "i1", 250)).rejects.toThrow("Coins insuficientes");
    expect(h.tabela("user_avatar_items")).toHaveLength(0);
  });

  it("outros erros do banco passam intactos", async () => {
    h.state.rpcResp = { error: { message: "sessão inválida" } };

    await expect(avatarService.purchaseItem("u1", "i1", 250)).rejects.toThrow("sessão inválida");
  });

  it("não libera o item quando o débito falha", async () => {
    h.state.rpcResp = { error: { message: "coins insuficientes" } };

    await expect(avatarService.purchaseItem("u1", "i1", 10)).rejects.toThrow();
    expect(h.tabela("user_avatar_items")).toHaveLength(0);
  });
});

describe("avatarService.updateConfig", () => {
  it.each([
    ["background", "selected_background"],
    ["frame", "selected_frame"],
    ["accessory", "selected_accessory"],
    ["effect", "selected_effect"],
    ["badge_style", "selected_badge_style"],
  ])("categoria %s grava na coluna %s", async (categoria, coluna) => {
    h.ler("user_avatar_config", { data: config(), error: null }, { data: config(), error: null });

    await avatarService.updateConfig("u1", categoria as any, "item-x");

    expect(h.tabela("user_avatar_config").find((x: any) => x.op === "update").args[0]).toEqual({ [coluna]: "item-x" });
  });

  it("atualiza a configuração existente", async () => {
    h.ler("user_avatar_config", { data: config(), error: null }, { data: config({ selected_frame: "f1" }), error: null });

    const r = await avatarService.updateConfig("u1", "frame", "f1");

    expect(h.tabela("user_avatar_config").find((x: any) => x.op === "eq").args).toEqual(["user_id", "u1"]);
    expect(r.selected_frame).toBe("f1");
  });

  it("cria a configuração quando ainda não existe", async () => {
    h.ler("user_avatar_config", { data: null, error: null }, { data: config({ selected_effect: "e1" }), error: null });

    await avatarService.updateConfig("u1", "effect", "e1");

    expect(h.tabela("user_avatar_config").find((x: any) => x.op === "insert").args[0]).toEqual({ user_id: "u1", selected_effect: "e1" });
  });

  it("permite limpar a seleção com null", async () => {
    h.ler("user_avatar_config", { data: config(), error: null }, { data: config(), error: null });

    await avatarService.updateConfig("u1", "frame", null);

    expect(h.tabela("user_avatar_config").find((x: any) => x.op === "update").args[0]).toEqual({ selected_frame: null });
  });

  it("erro ao atualizar propaga", async () => {
    h.ler("user_avatar_config", { data: config(), error: null }, { data: null, error: { message: "check" } });

    await expect(avatarService.updateConfig("u1", "frame", "f1")).rejects.toEqual({ message: "check" });
  });

  it("sem retorno na atualização falha com mensagem clara", async () => {
    h.ler("user_avatar_config", { data: config(), error: null }, { data: null, error: null });

    await expect(avatarService.updateConfig("u1", "frame", "f1")).rejects.toThrow("Não foi possível salvar o avatar.");
  });

  it("sem retorno na criação falha com mensagem clara", async () => {
    h.ler("user_avatar_config", { data: null, error: null }, { data: null, error: null });

    await expect(avatarService.updateConfig("u1", "frame", "f1")).rejects.toThrow("Não foi possível criar o avatar.");
  });
});

describe("avatarService.initializeDefaultItems", () => {
  it("libera os itens padrão que o usuário ainda não tem", async () => {
    h.ler("avatar_items", { data: [{ id: "a" }, { id: "b" }] });
    h.ler("user_avatar_items", { data: [{ item_id: "a" }] }, { error: null });

    await avatarService.initializeDefaultItems("u1");

    expect(h.tabela("avatar_items").find((x: any) => x.op === "eq").args).toEqual(["unlock_type", "default"]);
    expect(h.tabela("user_avatar_items").find((x: any) => x.op === "insert").args[0]).toEqual([{ user_id: "u1", item_id: "b" }]);
  });

  it("não faz nada quando não há itens padrão", async () => {
    h.ler("avatar_items", { data: [] });

    await avatarService.initializeDefaultItems("u1");

    expect(h.tabela("user_avatar_items").find((x: any) => x.op === "insert")).toBeUndefined();
  });

  it("não faz nada quando já possui todos", async () => {
    h.ler("avatar_items", { data: [{ id: "a" }] });
    h.ler("user_avatar_items", { data: [{ item_id: "a" }] });

    await avatarService.initializeDefaultItems("u1");

    expect(h.tabela("user_avatar_items").find((x: any) => x.op === "insert")).toBeUndefined();
  });

  it("falha ao liberar apenas registra aviso, sem quebrar o fluxo", async () => {
    h.ler("avatar_items", { data: [{ id: "a" }] });
    h.ler("user_avatar_items", { data: [] }, { error: { message: "duplicado" } });

    await expect(avatarService.initializeDefaultItems("u1")).resolves.toBeUndefined();
    expect(h.state.warns).toHaveLength(1);
  });
});
