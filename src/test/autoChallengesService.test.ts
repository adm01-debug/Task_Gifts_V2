import { describe, it, expect, beforeEach, vi } from "vitest";

const h = vi.hoisted(() => {
  const state: any = { rows: new Map(), updates: [], error: null, updateError: null, updated: null };
  const builder = (table: string) => {
    const b: any = {
      select() { return b; },
      eq() { return b; },
      update(row: any) { state.updates.push({ table, row }); return b; },
      single() { return Promise.resolve({ data: state.updated, error: state.updateError }); },
      then(onFulfilled: any) {
        return Promise.resolve({ data: state.rows.get(table) ?? [], error: state.error }).then(onFulfilled);
      },
    };
    return b;
  };
  return { state, builder };
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: (t: string) => h.builder(t) } }));
vi.mock("@/services/loggingService", () => ({
  logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn(), apiError: vi.fn() },
}));

const desafio = (over: any = {}) => ({ id: "c1", current: 3, target: 5, is_active: true, xp_reward: 50, ...over });

describe("autoChallengesService.updateChallengeProgress", () => {
  let svc: any;
  beforeEach(async () => {
    h.state.rows.clear();
    h.state.updates.length = 0;
    h.state.error = null;
    h.state.updateError = null;
    h.state.updated = null;
    svc = (await import("@/services/autoChallengesService")).autoChallengesService;
  });

  it("sem desafio ativo não faz nada", async () => {
    const r = await svc.updateChallengeProgress("u1", "weekly", 1);
    expect(r).toEqual({ challenge: null, completed: false });
    expect(h.state.updates).toHaveLength(0);
  });

  it("ignora desafio já concluído ao escolher o próximo", async () => {
    h.state.rows.set("user_challenges", [desafio({ current: 5, target: 5 })]);
    const r = await svc.updateChallengeProgress("u1", "weekly", 1);
    expect(r).toEqual({ challenge: null, completed: false });
  });

  it("soma o incremento sem passar da meta", async () => {
    h.state.rows.set("user_challenges", [desafio()]);
    h.state.updated = desafio({ current: 5 });

    await svc.updateChallengeProgress("u1", "weekly", 10);

    expect(h.state.updates[0].row.current).toBe(5);
    expect(h.state.updates[0].row.completed_at).toBeTruthy();
    expect(h.state.updates[0].row.is_active).toBe(false);
  });

  it("marca concluído só ao atingir a meta", async () => {
    h.state.rows.set("user_challenges", [desafio()]);
    h.state.updated = desafio({ current: 4 });

    const r = await svc.updateChallengeProgress("u1", "weekly", 1);

    expect(r.completed).toBe(false);
    expect(h.state.updates[0].row.is_active).toBe(true);
    expect(h.state.updates[0].row.completed_at).toBeNull();
  });

  it("falha ao gravar não estoura na tela", async () => {
    h.state.rows.set("user_challenges", [desafio()]);
    h.state.updateError = { message: "fora do ar" };

    await expect(svc.updateChallengeProgress("u1", "weekly", 1)).resolves.toEqual({ challenge: null, completed: false });
  });
});

describe("autoChallengesService.getChallengeStats", () => {
  let svc: any;
  beforeEach(async () => {
    svc = (await import("@/services/autoChallengesService")).autoChallengesService;
  });

  it("lista vazia zera tudo", () => {
    expect(svc.getChallengeStats([])).toEqual({ total: 0, completed: 0, inProgress: 0, totalXpPossible: 0, earnedXp: 0 });
  });

  it("separa concluídos de em andamento e soma só o XP ganho", () => {
    const r = svc.getChallengeStats([
      { current: 5, target: 5, is_active: false, xp_reward: 50 },
      { current: 2, target: 5, is_active: true, xp_reward: 100 },
      { current: 1, target: 3, is_active: true, xp_reward: 20 },
    ]);

    expect(r).toEqual({ total: 3, completed: 1, inProgress: 2, totalXpPossible: 170, earnedXp: 50 });
  });

  it("desafio pausado não conta como em andamento", () => {
    const r = svc.getChallengeStats([{ current: 1, target: 5, is_active: false, xp_reward: 50 }]);
    expect(r.inProgress).toBe(0);
    expect(r.completed).toBe(0);
  });
});
