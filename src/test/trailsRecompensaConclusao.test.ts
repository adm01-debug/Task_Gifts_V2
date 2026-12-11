import { beforeEach, describe, expect, it, vi } from "vitest";

type Result = { data: unknown; error: unknown };

const ok = (data: unknown): Result => ({ data, error: null });

const db = vi.hoisted(() => {
  const state = { queue: new Map<string, Result[]>(), rpcQueue: [] as unknown[] };
  const build = (table: string) => {
    const settle = async (): Promise<Result> => (state.queue.get(table) ?? []).shift() ?? { data: null, error: null };
    const builder: Record<string, unknown> = {
      select: () => builder,
      update: () => builder,
      eq: () => builder,
      maybeSingle: () => settle(),
      single: () => settle(),
      then: (resolve: (v: Result) => unknown) => settle().then(resolve),
    };
    return builder;
  };
  return {
    enqueue: (table: string, ...r: Result[]) => state.queue.set(table, [...(state.queue.get(table) ?? []), ...r]),
    enqueueRpc: (r: unknown) => state.rpcQueue.push(r),
    reset: () => {
      state.queue.clear();
      state.rpcQueue.length = 0;
    },
    from: vi.fn((t: string) => build(t)),
    rpc: vi.fn(async () => ({ data: state.rpcQueue.shift() ?? null, error: null })),
  };
});

const addXp = vi.hoisted(() => vi.fn(async (..._a: unknown[]) => ({ earned: 0, already: false })));
const addCoins = vi.hoisted(() => vi.fn(async (..._a: unknown[]) => ({ id: "u1", coins: 0 })));
const incrementByMetricKey = vi.hoisted(() => vi.fn(async () => undefined));

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: db.from, rpc: db.rpc } }));
vi.mock("@/services/loggingService", () => ({
  logger: { apiError: vi.fn(), error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() },
}));
vi.mock("@/services/auditService", () => ({ auditService: { log: vi.fn(async () => undefined) } }));
vi.mock("@/services/missionsService", () => ({ missionsService: { incrementByMetricKey } }));
vi.mock("@/services/profilesService", () => ({
  profilesService: { addXp, addCoins, getById: vi.fn() },
}));
vi.mock("@/services/achievementsService", () => ({
  achievementsService: { checkTrailAchievements: vi.fn(async () => undefined) },
}));
vi.mock("@/services/certificationsService", () => ({
  certificationsService: { issueCertification: vi.fn(async () => undefined) },
}));

const { trailsService } = await import("@/services/trailsService");

const enrollment = { id: "e1", progress_percent: 100 };

describe("trailsService — recompensa ao concluir trilha", () => {
  beforeEach(() => {
    db.reset();
    db.rpc.mockClear();
    addXp.mockClear();
    addCoins.mockClear();
    incrementByMetricKey.mockClear();
  });

  it("a recompensa da trilha é creditada pelo banco, não pelo cliente", async () => {
    db.enqueueRpc({ success: true, just_completed: true, xp: 250, coins: 40, enrollment });
    db.enqueue("certifications", ok(null));

    await trailsService.updateEnrollmentProgress("u1", "t1", 100);

    expect(db.rpc).toHaveBeenCalledWith("sync_trail_progress", { p_trail_id: "t1" });
    // creditar de novo aqui duplicaria a recompensa (economy_grants trava por fonte)
    expect(addXp).not.toHaveBeenCalled();
    expect(addCoins).not.toHaveBeenCalled();
    expect(incrementByMetricKey).toHaveBeenCalledWith("u1", "trail_completed", 1);
  });

  it("trilha já concluída não dispara crédito nem missão", async () => {
    db.enqueueRpc({
      success: true,
      just_completed: false,
      enrollment: { ...enrollment, completed_at: "2026-01-01T00:00:00Z" },
    });

    await trailsService.updateEnrollmentProgress("u1", "t1", 100);

    expect(addXp).not.toHaveBeenCalled();
    expect(addCoins).not.toHaveBeenCalled();
    expect(incrementByMetricKey).not.toHaveBeenCalled();
  });

  it("não contabiliza conclusão enquanto a trilha não chega a 100%", async () => {
    db.enqueueRpc({ success: true, just_completed: false, enrollment: { id: "e1", progress_percent: 60 } });

    await trailsService.updateEnrollmentProgress("u1", "t1", 60);

    expect(incrementByMetricKey).not.toHaveBeenCalled();
    expect(addXp).not.toHaveBeenCalled();
  });

  it("trilha que só premia com XP não credita moeda", async () => {
    db.enqueueRpc({ success: true, just_completed: true, xp: 100, coins: 0, enrollment });
    db.enqueue("certifications", ok(null));

    await trailsService.updateEnrollmentProgress("u1", "t1", 100);

    expect(addCoins).not.toHaveBeenCalled();
    expect(db.rpc).toHaveBeenCalledOnce();
  });

  it("conclui a trilha mesmo se a checagem de certificado falhar", async () => {
    db.enqueueRpc({ success: true, just_completed: true, xp: 100, coins: 10, enrollment });

    await expect(trailsService.updateEnrollmentProgress("u1", "t1", 100)).resolves.toEqual(enrollment);
  });
});