import { beforeEach, describe, expect, it, vi } from "vitest";
import { scratchCardService } from "@/services/scratchCardService";

const db = vi.hoisted(() => {
  const state: any = { filas: new Map<string, any[]>(), calls: [] as any[], rpcRes: { data: null, error: null } };
  const proxima = (tabela: string) => {
    const f = state.filas.get(tabela);
    if (f && f.length > 0) return f.shift();
    return { data: null, error: null };
  };
  const builder = (tabela: string) => {
    const b: any = { then: (ok: any, err: any) => Promise.resolve(proxima(tabela)).then(ok, err) };
    for (const op of ["select", "eq", "order", "limit"]) {
      b[op] = (...a: any[]) => { state.calls.push({ op, args: a, tabela }); return b; };
    }
    return b;
  };
  return {
    state,
    from: (t: string) => builder(t),
    rpc: (nome: string, args: any) => { state.calls.push({ op: "rpc", args: [nome, args] }); return Promise.resolve(state.rpcRes); },
    ler: (t: string, ...rs: any[]) => state.filas.set(t, rs),
    rpcs: () => state.calls.filter((c: any) => c.op === "rpc"),
    tabela: (t: string) => state.calls.filter((c: any) => c.tabela === t),
  };
});

const espiao = vi.hoisted(() => ({ error: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: db.from, rpc: db.rpc } }));
vi.mock("@/services/loggingService", () => ({ logger: { error: espiao.error } }));

beforeEach(() => {
  db.state.filas.clear();
  db.state.calls.length = 0;
  db.state.rpcRes = { data: null, error: null };
  espiao.error.mockReset();
});

describe("scratchCardService — listagem", () => {
  it("list ordena por criação e limita a 50", async () => {
    db.ler("scratch_cards", { data: [{ id: "c1" }], error: null });

    const r = await scratchCardService.list();

    expect(r).toHaveLength(1);
    const c = db.tabela("scratch_cards");
    expect(c.find((x: any) => x.op === "order").args).toEqual(["created_at", { ascending: false }]);
    expect(c.find((x: any) => x.op === "limit").args).toEqual([50]);
  });

  it("list devolve [] sem dado e propaga erro", async () => {
    db.ler("scratch_cards", { data: null, error: null });
    await expect(scratchCardService.list()).resolves.toEqual([]);

    db.ler("scratch_cards", { data: null, error: new Error("rls") });
    await expect(scratchCardService.list()).rejects.toThrow("rls");
    expect(espiao.error).toHaveBeenCalled();
  });
});

describe("scratchCardService — concessão", () => {
  it("grant sem referência não envia p_source_ref", async () => {
    db.state.rpcRes = { data: { success: true, card_id: "c1" }, error: null };

    const r = await scratchCardService.grant("manual");

    expect(r).toEqual({ success: true, card_id: "c1" });
    expect(db.rpcs()[0].args).toEqual(["grant_scratch_card", { p_source: "manual" }]);
  });

  it("grant com referência envia p_source_ref", async () => {
    db.state.rpcRes = { data: { success: true, replayed: true }, error: null };

    await scratchCardService.grant("quest", "q-1");

    expect(db.rpcs()[0].args).toEqual(["grant_scratch_card", { p_source: "quest", p_source_ref: "q-1" }]);
  });

  it("grant devolve success false sem dado e propaga erro", async () => {
    db.state.rpcRes = { data: null, error: null };
    await expect(scratchCardService.grant("task")).resolves.toEqual({ success: false });

    db.state.rpcRes = { data: null, error: new Error("sem carteira") };
    await expect(scratchCardService.grant("task")).rejects.toThrow("sem carteira");
  });
});

describe("scratchCardService — raspagem", () => {
  it("reveal devolve o prêmio já persistido pelo servidor", async () => {
    db.state.rpcRes = { data: { success: true, prize_label: "50 moedas", prize_type: "coins", amount: 50, rarity: "rare" }, error: null };

    const r = await scratchCardService.reveal("c1");

    expect(r).toMatchObject({ success: true, amount: 50, rarity: "rare" });
    expect(db.rpcs()[0].args).toEqual(["reveal_scratch_card", { p_card_id: "c1" }]);
  });

  it("reveal devolve motivos de recusa", async () => {
    db.state.rpcRes = { data: { success: false, reason: "race" }, error: null };

    const r = await scratchCardService.reveal("c1");

    expect(r.reason).toBe("race");
  });

  it("reveal devolve success false sem dado e propaga erro", async () => {
    db.state.rpcRes = { data: null, error: null };
    await expect(scratchCardService.reveal("c1")).resolves.toEqual({ success: false });

    db.state.rpcRes = { data: null, error: new Error("boom") };
    await expect(scratchCardService.reveal("c1")).rejects.toThrow("boom");
  });
});
