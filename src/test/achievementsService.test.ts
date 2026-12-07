import { beforeEach, describe, expect, it, vi } from "vitest";
import { achievementsService } from "@/services/achievementsService";

const db = vi.hoisted(() => {
  const state: any = { filas: new Map<string, any[]>(), calls: [] as any[], rpcFilas: new Map<string, any[]>() };
  const responder = (chave: string) => {
    const fila = state.filas.get(chave);
    if (fila && fila.length > 0) return fila.shift();
    return { data: null, error: null, count: null };
  };
  const builder = (tabela: string) => {
    const b: any = {};
    for (const op of ["select", "eq", "in", "order", "limit", "not", "insert", "update"]) {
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
    rpc: (nome: string) => {
      state.calls.push({ op: "rpc", args: [nome] });
      const fila = state.rpcFilas.get(nome);
      return Promise.resolve(fila && fila.length ? fila.shift() : { data: null, error: null });
    },
    ler: (t: string, ...rs: any[]) => state.filas.set(t, rs),
    lerRpc: (n: string, ...rs: any[]) => state.rpcFilas.set(n, rs),
  };
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: db.from, rpc: db.rpc } }));

const conquista = (over: any = {}) => ({
  id: "a1", key: "combo_fogo_azul", name: "Fogo Azul",
  xp_reward: 50, coin_reward: 20, ...over,
});

beforeEach(() => {
  db.state.filas.clear();
  db.state.rpcFilas.clear();
  db.state.calls.length = 0;
});

describe("achievementsService", () => {
  it("getAllAchievements devolve [] quando o banco traz null", async () => {
    db.ler("achievements");
    await expect(achievementsService.getAllAchievements()).resolves.toEqual([]);
    expect(db.state.calls.some((c: any) => c.op === "order")).toBe(true);
  });

  it("getAllAchievements devolve a lista", async () => {
    db.ler("achievements", { data: [conquista()], error: null });
    const r = await achievementsService.getAllAchievements();
    expect(r).toHaveLength(1);
    expect(r[0].key).toBe("combo_fogo_azul");
  });

  it("getAllAchievements propaga erro", async () => {
    db.ler("achievements", { data: null, error: new Error("negado") });
    await expect(achievementsService.getAllAchievements()).rejects.toThrow("negado");
  });

  it("getUserAchievements filtra pelo usuário", async () => {
    db.ler("user_achievements", { data: [{ achievement_id: "a1" }], error: null });
    await expect(achievementsService.getUserAchievements("u1")).resolves.toHaveLength(1);
    expect(db.state.calls.find((c: any) => c.op === "eq").args).toEqual(["user_id", "u1"]);
  });

  it("getUserAchievements propaga erro", async () => {
    db.ler("user_achievements", { data: null, error: new Error("sem rls") });
    await expect(achievementsService.getUserAchievements("u1")).rejects.toThrow("sem rls");
  });

  it("hasAchievement devolve true/false", async () => {
    db.ler("user_achievements", { data: { id: "ua1" }, error: null });
    await expect(achievementsService.hasAchievement("u1", "combo")).resolves.toBe(true);

    db.ler("user_achievements", { data: null, error: null });
    await expect(achievementsService.hasAchievement("u1", "combo")).resolves.toBe(false);
  });

  it("unlockAchievement não duplica conquista já obtida", async () => {
    db.ler("user_achievements", { data: { id: "ua1" }, error: null });

    const r = await achievementsService.unlockAchievement("u1", "combo_fogo_azul");

    expect(r).toEqual({ success: false, alreadyUnlocked: true });
    expect(db.state.calls.some((c: any) => c.op === "insert")).toBe(false);
    expect(db.state.calls.some((c: any) => c.op === "rpc")).toBe(false);
  });

  it("unlockAchievement falha quando a conquista não existe", async () => {
    db.ler("user_achievements", { data: null, error: null });
    db.ler("achievements", { data: null, error: null });

    const r = await achievementsService.unlockAchievement("u1", "inexistente");

    expect(r).toEqual({ success: false });
    expect(db.state.calls.some((c: any) => c.op === "insert")).toBe(false);
  });

  it("unlockAchievement desbloqueia, credita XP e moedas e notifica", async () => {
    db.ler("user_achievements", { data: null, error: null }, { data: null, error: null });
    db.ler("achievements", { data: conquista(), error: null });
    db.ler("notifications", { data: null, error: null });

    const r = await achievementsService.unlockAchievement("u1", "combo_fogo_azul");

    expect(r.success).toBe(true);
    expect(r.achievement?.id).toBe("a1");

    const rpcs = db.state.calls.filter((c: any) => c.op === "rpc").map((c: any) => c.args[0]);
    expect(rpcs).toEqual(["add_xp", "add_coins"]);

    const notif = db.state.calls.find((c: any) => c.op === "insert" && c.tabela === "notifications");
    expect(notif.args[0].message).toContain("Fogo Azul");
    expect(notif.args[0].type).toBe("achievement_unlocked");
  });

  it("unlockAchievement não chama RPC quando as recompensas são zero", async () => {
    db.ler("user_achievements", { data: null, error: null }, { data: null, error: null });
    db.ler("achievements", { data: conquista({ xp_reward: 0, coin_reward: 0 }), error: null });
    db.ler("notifications", { data: null, error: null });

    const r = await achievementsService.unlockAchievement("u1", "combo_fogo_azul");

    expect(r.success).toBe(true);
    expect(db.state.calls.some((c: any) => c.op === "rpc")).toBe(false);
  });

  it("unlockAchievement falha se o crédito de XP falhar", async () => {
    db.ler("user_achievements", { data: null, error: null }, { data: null, error: null });
    db.ler("achievements", { data: conquista(), error: null });
    db.lerRpc("add_xp", { data: null, error: new Error("rpc ruim") });

    const r = await achievementsService.unlockAchievement("u1", "combo_fogo_azul");

    expect(r.success).toBe(false);
    expect(db.state.calls.some((c: any) => c.op === "insert" && c.tabela === "notifications")).toBe(false);
  });

  it("unlockAchievement falha se o insert do vínculo falhar", async () => {
    db.ler("user_achievements", { data: null, error: null }, { data: null, error: new Error("duplicado") });
    db.ler("achievements", { data: conquista(), error: null });

    const r = await achievementsService.unlockAchievement("u1", "combo_fogo_azul");

    expect(r.success).toBe(false);
    expect(db.state.calls.some((c: any) => c.op === "rpc")).toBe(false);
  });

  it("checkComboAchievements ignora multiplicador abaixo de 2", async () => {
    await expect(achievementsService.checkComboAchievements("u1", 1)).resolves.toBeNull();
    expect(db.state.calls).toHaveLength(0);
  });

  it("checkComboAchievements tenta o maior combo primeiro", async () => {
    db.ler("user_achievements", { data: { id: "ua" }, error: null });
    await achievementsService.checkComboAchievements("u1", 4);

    const eqs = db.state.calls.filter((c: any) => c.op === "eq" && c.args[0] === "achievements.key").map((c: any) => c.args[1]);
    expect(eqs).toEqual(["combo_inferno", "combo_fogo_azul", "combo_primeira_chama"]);
  });

  it("checkStreakAchievements devolve null abaixo de 3 dias", async () => {
    await expect(achievementsService.checkStreakAchievements("u1", 2)).resolves.toBeNull();
    expect(db.state.calls).toHaveLength(0);
  });

  it("checkStreakAchievements tenta o marco mais alto", async () => {
    db.ler("user_achievements", { data: { id: "ua" }, error: null });
    await achievementsService.checkStreakAchievements("u1", 30);

    const keys = db.state.calls.filter((c: any) => c.op === "eq" && c.args[0] === "achievements.key").map((c: any) => c.args[1]);
    expect(keys[0]).toBe("streak_30_days");
    expect(keys).not.toContain("streak_100_days");
  });

  it("checkTrailAchievements conta trilhas concluídas", async () => {
    db.ler("trail_enrollments", { data: null, error: null, count: 5 });
    db.ler("user_achievements", { data: { id: "ua" }, error: null });

    await achievementsService.checkTrailAchievements("u1");

    const notCall = db.state.calls.find((c: any) => c.op === "not");
    expect(notCall.args).toEqual(["completed_at", "is", null]);
    expect(db.state.calls.find((c: any) => c.op === "eq" && c.args[0] === "achievements.key").args)
      .toEqual(["achievements.key", "trail_5_complete"]);
  });

  it("checkKudosGivenAchievements usa from_user_id", async () => {
    db.ler("kudos", { data: null, error: null, count: 1 });
    db.ler("user_achievements", { data: { id: "ua" }, error: null });

    await achievementsService.checkKudosGivenAchievements("u1");

    expect(db.state.calls.find((c: any) => c.op === "eq" && c.tabela === "kudos").args)
      .toEqual(["from_user_id", "u1"]);
  });

  it("checkKudosReceivedAchievements usa to_user_id", async () => {
    db.ler("kudos", { data: null, error: null, count: 0 });
    await expect(achievementsService.checkKudosReceivedAchievements("u1")).resolves.toBeNull();

    expect(db.state.calls.find((c: any) => c.op === "eq" && c.tabela === "kudos").args)
      .toEqual(["to_user_id", "u1"]);
    expect(db.state.calls.some((c: any) => c.tabela === "user_achievements")).toBe(false);
  });

  it("checkQuestAchievements usa quests_completed do perfil", async () => {
    db.ler("profiles", { data: { quests_completed: 10 }, error: null });
    db.ler("user_achievements", { data: { id: "ua" }, error: null });

    await achievementsService.checkQuestAchievements("u1");

    expect(db.state.calls.find((c: any) => c.op === "eq" && c.args[0] === "achievements.key").args)
      .toEqual(["achievements.key", "quest_10_complete"]);
  });

  it("checkQuestAchievements sem perfil não tenta nada", async () => {
    db.ler("profiles", { data: null, error: null });
    await expect(achievementsService.checkQuestAchievements("u1")).resolves.toBeNull();
    expect(db.state.calls.some((c: any) => c.tabela === "user_achievements")).toBe(false);
  });

  it("listUnlockHistory descarta linhas sem conquista", async () => {
    db.ler("user_achievements", {
      data: [{ unlocked_at: "2026-01-01", achievements: null }, { unlocked_at: "2026-01-02", achievements: { name: "X" } }],
      error: null,
    });

    const r = await achievementsService.listUnlockHistory("u1");

    expect(r).toHaveLength(1);
    expect(r[0].unlocked_at).toBe("2026-01-02");
  });

  it("listUnlockHistory propaga erro", async () => {
    db.ler("user_achievements", { data: null, error: new Error("join falhou") });
    await expect(achievementsService.listUnlockHistory("u1")).rejects.toThrow("join falhou");
  });
});
