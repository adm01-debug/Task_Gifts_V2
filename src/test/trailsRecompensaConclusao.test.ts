import { beforeEach, describe, expect, it, vi } from "vitest";

type Result = { data: unknown; error: unknown };

const ok = (data: unknown): Result => ({ data, error: null });

const db = vi.hoisted(() => {
  const state = { queue: new Map<string, Result[]>() };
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
    reset: () => state.queue.clear(),
    from: vi.fn((t: string) => build(t)),
  };
});

const addXp = vi.hoisted(() => vi.fn(async (..._a: unknown[]) => ({ earned: 0, already: false })));
const addCoins = vi.hoisted(() => vi.fn(async (..._a: unknown[]) => ({ id: "u1", coins: 0 })));
const incrementByMetricKey = vi.hoisted(() => vi.fn(async () => undefined));

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: db.from, rpc: vi.fn() } }));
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
    addXp.mockClear();
    addCoins.mockClear();
    incrementByMetricKey.mockClear();
  });

  it("credita XP e moedas da trilha na conclusão", async () => {
    db.enqueue("trail_enrollments", ok({ completed_at: null }));   // já concluída?
    db.enqueue("trail_enrollments", ok(enrollment));               // update
    db.enqueue("learning_trails", ok({ xp_reward: 250, coin_reward: 40 }));
    db.enqueue("certifications", ok(null));

    await trailsService.updateEnrollmentProgress("u1", "t1", 100);

    expect(addXp).toHaveBeenCalledWith("u1", 250, "trail_completed", { kind: "trail", sourceId: "e1" });
    expect(addCoins).toHaveBeenCalledWith("u1", 40, { kind: "trail", sourceId: "e1" });
  });

  it("não credita de novo uma trilha já concluída", async () => {
    db.enqueue("trail_enrollments", ok({ completed_at: "2026-01-01T00:00:00Z" }));
    db.enqueue("trail_enrollments", ok(enrollment));

    await trailsService.updateEnrollmentProgress("u1", "t1", 100);

    expect(addXp).not.toHaveBeenCalled();
    expect(addCoins).not.toHaveBeenCalled();
  });

  it("não credita enquanto a trilha não chega a 100%", async () => {
    db.enqueue("trail_enrollments", ok({ completed_at: null }));
    db.enqueue("trail_enrollments", ok({ id: "e1", progress_percent: 60 }));

    await trailsService.updateEnrollmentProgress("u1", "t1", 60);

    expect(addXp).not.toHaveBeenCalled();
    expect(addCoins).not.toHaveBeenCalled();
  });

  it("pula a moeda quando a trilha só premia com XP", async () => {
    db.enqueue("trail_enrollments", ok({ completed_at: null }));
    db.enqueue("trail_enrollments", ok(enrollment));
    db.enqueue("learning_trails", ok({ xp_reward: 100, coin_reward: 0 }));
    db.enqueue("certifications", ok(null));

    await trailsService.updateEnrollmentProgress("u1", "t1", 100);

    expect(addXp).toHaveBeenCalledOnce();
    expect(addCoins).not.toHaveBeenCalled();
  });

  it("conclui a trilha mesmo se o crédito falhar", async () => {
    addXp.mockRejectedValueOnce(new Error("economia fora"));
    db.enqueue("trail_enrollments", ok({ completed_at: null }));
    db.enqueue("trail_enrollments", ok(enrollment));
    db.enqueue("learning_trails", ok({ xp_reward: 100, coin_reward: 10 }));
    db.enqueue("certifications", ok(null));

    await expect(trailsService.updateEnrollmentProgress("u1", "t1", 100)).resolves.toEqual(enrollment);
  });
});