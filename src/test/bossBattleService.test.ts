import { describe, it, expect, beforeEach, vi } from "vitest";

const h = vi.hoisted(() => {
  const state: any = { rpc: new Map(), rpcArgs: [], error: null, batalha: null, erroBatalha: null };
  return { state };
});

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: (n: string, args: unknown) => {
      h.state.rpcArgs.push({ n, args });
      return Promise.resolve({ data: h.state.rpc.get(n) ?? null, error: h.state.error });
    },
    from: () => {
      const b: any = {
        select() { return b; },
        eq() { return b; },
        lte() { return b; },
        gte() { return b; },
        order() { return b; },
        limit() { return b; },
        maybeSingle() { return Promise.resolve({ data: h.state.batalha, error: h.state.erroBatalha }); },
        then(f: any) { return Promise.resolve({ data: [], error: null }).then(f); },
      };
      return b;
    },
  },
}));
vi.mock("@/services/loggingService", () => ({ logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn() } }));

describe("bossBattleService.dealDamage", () => {
  let svc: typeof import("@/services/bossBattleService").bossBattleService;
  beforeEach(async () => {
    h.state.rpc.clear();
    h.state.rpcArgs.length = 0;
    h.state.error = null;
    h.state.batalha = null;
    h.state.erroBatalha = null;
    svc = (await import("@/services/bossBattleService")).bossBattleService;
  });

  it("envia dedupe, origem e multiplicador padrão", async () => {
    h.state.rpc.set("deal_boss_damage", { applied: 50, wasted: 0, defeated: false, duplicate: false });

    const r = await svc.dealDamage({ battleId: "b1", source: "trail_completion", dedupeKey: "l1" });

    expect(r).toEqual({ applied: 50, wasted: 0, defeated: false, duplicate: false, reason: undefined });
    expect(h.state.rpcArgs[0].args).toMatchObject({ _battle_id: "b1", _source: "trail_completion", _dedupe_key: "l1", _multiplier: 1 });
  });

  it("repetição do mesmo evento não soma dano de novo", async () => {
    h.state.rpc.set("deal_boss_damage", { applied: 0, wasted: 0, defeated: false, duplicate: true });

    const r = await svc.dealDamage({ battleId: "b1", source: "trail_completion", dedupeKey: "l1" });

    expect(r.duplicate).toBe(true);
    expect(r.applied).toBe(0);
  });

  it("dano excedente é contabilizado como desperdiçado", async () => {
    h.state.rpc.set("deal_boss_damage", { applied: 20, wasted: 80, defeated: true });

    const r = await svc.dealDamage({ battleId: "b1", source: "task_score", dedupeKey: "q1", amount: 100 });

    expect(r).toMatchObject({ applied: 20, wasted: 80, defeated: true });
  });

  it("recusa do banco devolve o motivo", async () => {
    h.state.rpc.set("deal_boss_damage", { applied: 0, reason: "battle_finished" });

    const r = await svc.dealDamage({ battleId: "b1", source: "trail_completion", dedupeKey: "l1" });

    expect(r.reason).toBe("battle_finished");
    expect(r.applied).toBe(0);
  });

  it("resposta vazia vira dano zero, não estoura", async () => {
    h.state.rpc.set("deal_boss_damage", null);
    const r = await svc.dealDamage({ battleId: "b1", source: "trail_completion", dedupeKey: "l1" });
    expect(r).toMatchObject({ applied: 0, wasted: 0, defeated: false });
  });

  it("erro de transporte propaga", async () => {
    h.state.error = { message: "fora do ar" };
    await expect(svc.dealDamage({ battleId: "b1", source: "trail_completion", dedupeKey: "l1" })).rejects.toBeTruthy();
  });
});

describe("bossBattleService.settle", () => {
  let svc: typeof import("@/services/bossBattleService").bossBattleService;
  beforeEach(async () => {
    h.state.rpc.clear();
    h.state.rpcArgs.length = 0;
    h.state.error = null;
    h.state.batalha = null;
    h.state.erroBatalha = null;
    svc = (await import("@/services/bossBattleService")).bossBattleService;
  });

  it("devolve a premiação apurada no banco", async () => {
    h.state.rpc.set("settle_boss_battle", { coins: 100, xp: 500, already_settled: false });

    await expect(svc.settle("b1")).resolves.toEqual({ coins: 100, xp: 500, alreadySettled: false });
  });

  it("apuração repetida não paga de novo", async () => {
    h.state.rpc.set("settle_boss_battle", { coins: 0, xp: 0, already_settled: true });

    await expect(svc.settle("b1")).resolves.toEqual({ coins: 0, xp: 0, alreadySettled: true });
  });

  it("resposta vazia vira zeros sem estourar", async () => {
    await expect(svc.settle("b1")).resolves.toEqual({ coins: 0, xp: 0, alreadySettled: false });
  });
});

describe("bossBattleService.leaderboard", () => {
  let svc: typeof import("@/services/bossBattleService").bossBattleService;
  beforeEach(async () => {
    h.state.rpc.clear();
    h.state.rpcArgs.length = 0;
    h.state.error = null;
    h.state.batalha = null;
    h.state.erroBatalha = null;
    svc = (await import("@/services/bossBattleService")).bossBattleService;
  });

  it("converte as linhas do banco para o formato da tela", async () => {
    h.state.rpc.set("get_boss_battle_leaderboard", [
      { user_id: "u1", display_name: "Ana", avatar_url: null, total_damage: "300", hits: "5", share: "0.75" },
      { user_id: "u2", display_name: null, total_damage: null, hits: null, share: null },
    ]);

    const r = await svc.leaderboard("b1");

    expect(r[0]).toEqual({ userId: "u1", displayName: "Ana", avatarUrl: null, damage: 300, hits: 5, share: 0.75 });
    expect(r[1]).toEqual({ userId: "u2", displayName: null, avatarUrl: null, damage: 0, hits: 0, share: 0 });
  });

  it("ranking vazio devolve lista vazia", async () => {
    await expect(svc.leaderboard("b1")).resolves.toEqual([]);
  });

  it("erro propaga para a tela poder avisar", async () => {
    h.state.error = { message: "sem permissão" };
    await expect(svc.leaderboard("b1")).rejects.toBeTruthy();
  });
});

describe("registrarDanoNoChefao", () => {
  let registrar: typeof import("@/services/bossBattleService").registrarDanoNoChefao;
  beforeEach(async () => {
    h.state.rpc.clear();
    h.state.rpcArgs.length = 0;
    h.state.error = null;
    h.state.batalha = null;
    h.state.erroBatalha = null;
    registrar = (await import("@/services/bossBattleService")).registrarDanoNoChefao;
  });

  it("acha a batalha em andamento e golpeia com dedupe do evento", async () => {
    h.state.batalha = { id: "b1" };
    h.state.rpc.set("deal_boss_damage", { applied: 25, wasted: 0, defeated: false, duplicate: false });

    const r = await registrar({ source: "trail_completion", sourceId: "m1" });

    expect(r?.applied).toBe(25);
    expect(h.state.rpcArgs[0].args).toMatchObject({
      _battle_id: "b1",
      _source: "trail_completion",
      _dedupe_key: "trail_completion:m1",
      _source_id: "m1",
    });
  });

  it("sem batalha em andamento não chama a RPC", async () => {
    const r = await registrar({ source: "quiz", sourceId: "q1" });

    expect(r).toBeNull();
    expect(h.state.rpcArgs).toHaveLength(0);
  });

  it("falha do chefe não derruba a conclusão que gerou o golpe", async () => {
    h.state.erroBatalha = { message: "offline" };

    await expect(registrar({ source: "attendance", sourceId: "a1" })).resolves.toBeNull();
  });
});
