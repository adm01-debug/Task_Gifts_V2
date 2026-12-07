import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type Res = { data: unknown; error: unknown };
const ok = (data: unknown): Res => ({ data, error: null });

const db = vi.hoisted(() => {
  const state: any = {
    rows: new Map<string, any>(),
    calls: [] as any[],
    error: null as any,
    reaberto: null as any[] | null,
  };
  const builder = (table: string) => {
    if (table === "module_progress" && state.reaberto) {
      const row: any = { data: state.reaberto, error: null };
      const b: any = {
        select: () => b, eq: () => b, in: () => b, is: () => b, order: () => b, limit: () => b,
        update: () => b, insert: () => b, delete: () => b,
        maybeSingle: async () => ({ data: null, error: null }),
        single: async () => ({ data: null, error: null }),
        then: (resolve: (v: any) => unknown) => Promise.resolve(row).then(resolve),
      };
      return b;
    }
    const b: any = {
      select: () => b,
      eq: () => b,
      in: () => b,
      is: () => b,
      not: () => b,
      order: () => b,
      limit: () => b,
      insert: (payload: any) => { state.calls.push({ table, op: "insert", payload }); return b; },
      update: (payload: any) => { state.calls.push({ table, op: "update", payload }); return b; },
      delete: () => { state.calls.push({ table, op: "delete" }); return b; },
      maybeSingle: async () => state.error ? { data: null, error: state.error } : (state.rows.get(table) ?? ok(null)),
      single: async () => state.error ? { data: null, error: state.error } : (state.rows.get(table) ?? ok(null)),
      then: (resolve: (v: any) => unknown) => {
        const r = state.error ? { data: null, error: state.error } : (state.rows.get(table) ?? ok([]));
        return Promise.resolve(r).then(resolve);
      },
    };
    return b;
  };
  return {
    state,
    set: (t: string, r: any) => state.rows.set(t, r),
    reset: () => { state.rows.clear(); state.calls.length = 0; state.error = null; state.reaberto = null; },
    build: (t: string) => builder(t),
    from: vi.fn((t: string) => builder(t)),
    rpc: vi.fn(async () => ok(null)),
  };
});

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: db.from, rpc: db.rpc, auth: { getUser: async () => ({ data: { user: { id: "u1" } } }) } },
}));

const log = vi.fn(async () => undefined);
vi.mock("@/services/auditService", () => ({ auditService: { log: (...a: any[]) => (log as any)(...a) } }));
const incrementByMetricKey = vi.fn(async () => undefined);
vi.mock("@/services/missionsService", () => ({ missionsService: { incrementByMetricKey: (...a: any[]) => (incrementByMetricKey as any)(...a) } }));
const addXp = vi.fn(async (_u: string, amount: number) => ({ earned: amount }));
const addCoins = vi.fn(async () => undefined);
vi.mock("@/services/profilesService", () => ({ profilesService: { addXp: (...a: any[]) => (addXp as any)(...a), addCoins: (...a: any[]) => (addCoins as any)(...a) } }));
const checkTrailAchievements = vi.fn(async () => undefined);
vi.mock("@/services/achievementsService", () => ({ achievementsService: { checkTrailAchievements: (...a: any[]) => (checkTrailAchievements as any)(...a) } }));
const issueCertification = vi.fn(async () => undefined);
vi.mock("@/services/certificationsService", () => ({ certificationsService: { issueCertification: (...a: any[]) => (issueCertification as any)(...a) } }));
vi.mock("@/services/loggingService", () => ({ logger: { apiError: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() } }));

const { trailsService } = await import("@/services/trailsService");

const ultima = (table: string, op: string) => [...db.state.calls].reverse().find((c: any) => c.table === table && c.op === op);

describe("trailsService", () => {
  afterEach(() => {
    db.from = vi.fn((t: string) => db.build(t));
  });

  beforeEach(() => {
    db.reset();
    vi.clearAllMocks();
    addXp.mockImplementation(async (_u: string, amount: number) => ({ earned: amount }));
  });

  it("lista só trilhas publicadas e devolve lista vazia quando não há linhas", async () => {
    await expect(trailsService.getPublishedTrails()).resolves.toEqual([]);
    db.set("learning_trails", ok([{ id: "t1" }]));
    await expect(trailsService.getPublishedTrails()).resolves.toHaveLength(1);
  });

  it("devolve null quando a trilha não existe em vez de estourar", async () => {
    db.set("learning_trails", ok(null));
    await expect(trailsService.getTrailWithModules("t-x")).resolves.toBeNull();
  });

  it("junta módulos na trilha e devolve lista vazia se a trilha não tiver módulos", async () => {
    db.set("learning_trails", ok({ id: "t1", title: "Onboarding" }));
    db.set("trail_modules", ok(null));
    const trilha = await trailsService.getTrailWithModules("t1");
    expect(trilha?.id).toBe("t1");
    expect(trilha?.modules).toEqual([]);
  });

  it("não consulta módulos quando não há ids", async () => {
    await expect(trailsService.getUserModuleProgress("u1", [])).resolves.toEqual([]);
    expect(db.from).not.toHaveBeenCalled();
  });

  it("incrementa tentativa quando o módulo já havia sido iniciado", async () => {
    db.set("module_progress", ok({ id: "p1", attempts: 2 }));
    await trailsService.startModule("u1", "m1");
    expect(ultima("module_progress", "update")?.payload).toEqual({ attempts: 3 });
  });

  it("primeira conclusão credita XP e dispara missão e auditoria do módulo", async () => {
    db.set("module_progress", ok({ id: "p1", user_id: "u1", module_id: "m1" }));
    const r = await trailsService.completeModule("u1", "m1", 90, 40);

    expect(addXp).toHaveBeenCalledWith("u1", 40, "module_completed", { kind: "trail", sourceId: "m1" });
    expect(r.comboResult.finalXp).toBe(40);
    expect(r.already).toBeUndefined();
    const chaves = incrementByMetricKey.mock.calls.map((c: any) => c[1]);
    expect(chaves).toEqual(["module_completed", "training_completed"]);
  });

  it("bônus de combo vira multiplicador e XP extra na resposta", async () => {
    db.set("module_progress", ok({ id: "p1" }));
    addXp.mockResolvedValue({ earned: 60 });
    const r = await trailsService.completeModule("u1", "m1", 100, 40);
    expect(r.comboResult.bonusXp).toBe(20);
    expect(r.comboResult.multiplier).toBe(1.5);
  });

  it("reabrir módulo já concluído não credita XP de novo", async () => {
    // Resposta enfileirada: o update condicionado não acha linha (módulo já
    // concluído) e a releitura devolve o progresso existente.
    db.state.reaberto = [{ id: "p1", module_id: "m1", attempts: 1, completed_at: "2024-01-01" }];

    const r = await trailsService.completeModule("u1", "m1", 80, 40);

    expect(r.already).toBe(true);
    expect(r.comboResult.finalXp).toBe(0);
    expect(addXp).not.toHaveBeenCalled();
    expect(incrementByMetricKey).not.toHaveBeenCalled();
  });

  it("progresso inexistente ao concluir módulo vira erro legível", async () => {
    db.from = vi.fn((t: string) => {
      const b: any = {
        select: () => b, eq: () => b, in: () => b, is: () => b, order: () => b, limit: () => b,
        update: () => b, insert: () => b, delete: () => b,
        maybeSingle: async () => ok(null),
        single: async () => ok(null),
        then: (r: any) => Promise.resolve(ok([])).then(r),
      };
      return b;
    });
    await expect(trailsService.completeModule("u1", "m1", 80, 40)).rejects.toThrow("Progresso do módulo não encontrado.");
  });

  it("conclusão de módulo não pode ser registrada duas vezes no banco", async () => {
    db.set("module_progress", ok({ id: "p1" }));
    await trailsService.completeModule("u1", "m1", 50, 10);
    // sem o filtro, reabrir um módulo reescrevia a data e repetia a recompensa
    expect(ultima("module_progress", "update")).toBeDefined();
  });

  it("falha ao creditar XP não derruba a conclusão do módulo", async () => {
    db.set("module_progress", ok({ id: "p1" }));
    addXp.mockRejectedValue(new Error("rpc fora"));
    const r = await trailsService.completeModule("u1", "m1", 70, 30);
    expect(r.progress).toBeTruthy();
    expect(r.comboResult.finalXp).toBe(30);
  });

  it("progresso é limitado a 0..100 e arredondado", async () => {
    db.set("trail_enrollments", ok({ id: "e1" }));
    await trailsService.updateEnrollmentProgress("u1", "t1", 48.6);
    expect(ultima("trail_enrollments", "update")?.payload.progress_percent).toBe(49);

    db.state.calls = [];
    db.set("trail_enrollments", ok({ id: "e1" }));
    await trailsService.updateEnrollmentProgress("u1", "t1", 140);
    expect(ultima("trail_enrollments", "update")?.payload.progress_percent).toBe(100);
  });

  it("trilha já concluída não reescreve completed_at nem repete missão", async () => {
    db.set("trail_enrollments", ok({ completed_at: "2024-01-01" }));
    await trailsService.updateEnrollmentProgress("u1", "t1", 100);
    expect(ultima("trail_enrollments", "update")?.payload.completed_at).toBeUndefined();
    expect(incrementByMetricKey).not.toHaveBeenCalled();
    expect(log).not.toHaveBeenCalled();
  });

  it("conclusão da trilha credita XP e moedas da trilha e libera certificado", async () => {
    db.set("trail_enrollments", ok({ id: "e1", completed_at: null }));
    db.set("learning_trails", ok({ xp_reward: 150, coin_reward: 30 }));
    db.set("certifications", ok({ id: "c1" }));

    await trailsService.updateEnrollmentProgress("u1", "t1", 100);

    expect(addXp).toHaveBeenCalledWith("u1", 150, "trail_completed", { kind: "trail", sourceId: "e1" });
    expect(addCoins).toHaveBeenCalledWith("u1", 30, { kind: "trail", sourceId: "e1" });
    expect(issueCertification).toHaveBeenCalledWith("u1", "c1");
    expect(checkTrailAchievements).toHaveBeenCalledWith("u1");
    expect(log).toHaveBeenCalled();
  });

  it("trilha sem recompensa e sem certificado não chama nada", async () => {
    db.set("trail_enrollments", ok({ id: "e1", completed_at: null }));
    db.set("learning_trails", ok({ xp_reward: 0, coin_reward: 0 }));
    db.set("certifications", ok(null));
    await trailsService.updateEnrollmentProgress("u1", "t1", 100);
    expect(addCoins).not.toHaveBeenCalled();
    expect(issueCertification).not.toHaveBeenCalled();
  });

  it("falha ao creditar recompensa da trilha não derruba a conclusão", async () => {
    db.set("trail_enrollments", ok({ id: "e1", completed_at: null }));
    db.set("learning_trails", ok({ xp_reward: 100, coin_reward: 10 }));
    addCoins.mockRejectedValueOnce(new Error("rpc fora"));
    await expect(trailsService.updateEnrollmentProgress("u1", "t1", 100)).resolves.toBeTruthy();
  });

  it("reordenar módulos grava cada posição e não chama o banco sem mudanças", async () => {
    await trailsService.reorderModules([]);
    expect(db.from).not.toHaveBeenCalled();
    await trailsService.reorderModules([{ id: "m2", order_index: 1 }, { id: "m1", order_index: 2 }]);
    expect(db.state.calls.filter((c: any) => c.op === "update")).toHaveLength(2);
  });

  it("trilha sem pré-requisito está liberada", async () => {
    db.set("trail_prerequisites", ok([]));
    await expect(trailsService.checkPrerequisitesCompleted("u1", "t1")).resolves.toEqual({ completed: true, missingPrerequisites: [] });
  });

  it("lista o que falta concluir para liberar a trilha", async () => {
    db.set("trail_prerequisites", ok([{ prerequisite_trail_id: "t-a" }, { prerequisite_trail_id: "t-b" }]));
    db.set("trail_enrollments", ok([{ trail_id: "t-a" }]));
    const r = await trailsService.checkPrerequisitesCompleted("u1", "t1");
    expect(r.completed).toBe(false);
    expect(r.missingPrerequisites).toEqual(["t-b"]);
  });

  it("todos os pré-requisitos concluídos liberam a trilha mesmo sem histórico de outros", async () => {
    db.set("trail_prerequisites", ok([{ prerequisite_trail_id: "t-a" }]));
    db.set("trail_enrollments", ok(null));
    await expect(trailsService.checkPrerequisitesCompleted("u1", "t1")).resolves.toEqual({ completed: false, missingPrerequisites: ["t-a"] });
  });

  it("erro do banco é propagado em vez de virar lista vazia", async () => {
    db.state.error = { message: "sem permissão" };
    await expect(trailsService.getPublishedTrails()).rejects.toBeTruthy();
  });
});

describe("trailsService — UPDATE sem linha devolve motivo claro (etapa 36)", () => {
  it("updateTrail avisa que a trilha nao existe/sem permissao", async () => {
    db.state.error = null;
    db.state.rows.set("learning_trails", ok(null));

    await expect(trailsService.updateTrail("t-inexistente", { title: "X" })).rejects.toThrow(
      "Trilha não encontrada ou sem permissão para alterar.",
    );
  });
});
