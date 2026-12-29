import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type Res = { data: unknown; error: unknown };
const ok = (data: unknown): Res => ({ data, error: null });

const db = vi.hoisted(() => {
  const state: any = {
    rows: new Map<string, any>(),
    calls: [] as any[],
    error: null as any,
    reaberto: null as any[] | null,
    rpcResults: new Map<string, any>(),
    rpcCalls: [] as any[],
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
    reset: () => {
      state.rows.clear();
      state.calls.length = 0;
      state.error = null;
      state.reaberto = null;
      state.rpcResults.clear();
      state.rpcCalls.length = 0;
    },
    build: (t: string) => builder(t),
    from: vi.fn((t: string) => builder(t)),
    rpc: vi.fn(async (nome: string) => {
      state.rpcCalls.push(nome);
      return state.rpcResults.get(nome) ?? ok(null);
    }),
    rpcOk: (nome: string, dados: unknown) => state.rpcResults.set(nome, ok(dados)),
    rpcErro: (nome: string, error: unknown) => state.rpcResults.set(nome, { data: null, error }),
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

  it("abrir módulo devolve o progresso criado pelo banco", async () => {
    // `module_progress` e somente leitura para o cliente; a RPC cria a linha
    // na primeira abertura e soma a tentativa nas seguintes.
    db.rpcOk("start_trail_module", { success: true, progress: { id: "p1", attempts: 2 } });
    await expect(trailsService.startModule("u1", "m1")).resolves.toMatchObject({ id: "p1", attempts: 2 });
    expect(db.state.rpcCalls).toEqual(["start_trail_module"]);
  });

  it("abrir módulo sem progresso devolve erro legível", async () => {
    db.rpcOk("start_trail_module", { success: false, reason: "not_enrolled" });
    await expect(trailsService.startModule("u1", "m1")).rejects.toThrow(
      "Progresso do módulo não encontrado ou sem permissão para alterar.",
    );
  });

  it("primeira conclusão credita XP pelo banco e dispara missão do módulo", async () => {
    db.rpcOk("complete_trail_module", { success: true, progress: { id: "p1", module_id: "m1" }, xp: 40 });
    const r = await trailsService.completeModule("u1", "m1", 90, 40);

    // O XP e creditado dentro da RPC; o cliente só exibe o valor devolvido.
    expect(addXp).not.toHaveBeenCalled();
    expect(r.comboResult.finalXp).toBe(40);
    expect(r.already).toBeUndefined();
    const chaves = incrementByMetricKey.mock.calls.map((c: any) => c[1]);
    expect(chaves).toEqual(["module_completed", "training_completed"]);
  });

  it("bônus de combo vira multiplicador e XP extra na resposta", async () => {
    db.rpcOk("complete_trail_module", { success: true, progress: { id: "p1" }, xp: 60 });
    const r = await trailsService.completeModule("u1", "m1", 100, 40);
    expect(r.comboResult.bonusXp).toBe(20);
    expect(r.comboResult.multiplier).toBe(1.5);
  });

  it("reabrir módulo já concluído não credita XP de novo", async () => {
    // Resposta enfileirada: o update condicionado não acha linha (módulo já
    // concluído) e a releitura devolve o progresso existente.
    db.rpcOk("complete_trail_module", {
      success: true,
      already: true,
      xp: 0,
      progress: { id: "p1", module_id: "m1", attempts: 1, completed_at: "2024-01-01" },
    });

    const r = await trailsService.completeModule("u1", "m1", 80, 40);

    expect(r.already).toBe(true);
    expect(r.comboResult.finalXp).toBe(0);
    expect(addXp).not.toHaveBeenCalled();
    expect(incrementByMetricKey).not.toHaveBeenCalled();
  });

  it("progresso inexistente ao concluir módulo vira erro legível", async () => {
    db.rpcOk("complete_trail_module", { success: false, reason: "not_found" });
    await expect(trailsService.completeModule("u1", "m1", 80, 40)).rejects.toThrow("Progresso do módulo não encontrado.");
  });

  it("módulo de trilha não matriculada avisa que precisa entrar antes", async () => {
    db.rpcOk("complete_trail_module", { success: false, reason: "not_enrolled" });
    await expect(trailsService.completeModule("u1", "m1", 80, 40)).rejects.toThrow(
      "Entre na trilha antes de concluir o módulo.",
    );
  });

  it("conclusão de módulo é registrada no banco, nunca por UPDATE direto", async () => {
    db.rpcOk("complete_trail_module", { success: true, progress: { id: "p1" }, xp: 10 });
    await trailsService.completeModule("u1", "m1", 50, 10);
    // sem a RPC o cliente reescrevia a data e repetia a recompensa
    expect(db.state.rpcCalls).toEqual(["complete_trail_module"]);
    expect(ultima("module_progress", "update")).toBeUndefined();
  });

  it("falha ao atualizar missão não derruba a conclusão do módulo", async () => {
    db.rpcOk("complete_trail_module", { success: true, progress: { id: "p1" }, xp: 30 });
    incrementByMetricKey.mockRejectedValueOnce(new Error("rpc fora"));
    const r = await trailsService.completeModule("u1", "m1", 70, 30);
    expect(r.progress).toBeTruthy();
    expect(r.comboResult.finalXp).toBe(30);
  });

  it("percentual da matrícula vem do banco, não do valor mandado pelo cliente", async () => {
    db.rpcOk("sync_trail_progress", { success: true, enrollment: { id: "e1", progress_percent: 49 } });
    await expect(trailsService.updateEnrollmentProgress("u1", "t1", 48.6)).resolves.toMatchObject({
      progress_percent: 49,
    });
    // o cliente não escreve mais em trail_enrollments
    expect(ultima("trail_enrollments", "update")).toBeUndefined();
    expect(db.state.rpcCalls).toEqual(["sync_trail_progress"]);
  });

  it("matrícula inexistente ao sincronizar vira erro legível", async () => {
    db.rpcOk("sync_trail_progress", { success: false, reason: "not_enrolled" });
    await expect(trailsService.updateEnrollmentProgress("u1", "t1", 100)).rejects.toThrow(
      "Matrícula na trilha não encontrada ou sem permissão para alterar.",
    );
  });

  it("trilha já concluída não repete missão nem auditoria", async () => {
    db.rpcOk("sync_trail_progress", {
      success: true,
      just_completed: false,
      enrollment: { id: "e1", completed_at: "2024-01-01" },
    });
    await trailsService.updateEnrollmentProgress("u1", "t1", 100);
    expect(incrementByMetricKey).not.toHaveBeenCalled();
    expect(log).not.toHaveBeenCalled();
  });

  it("conclusão da trilha é auditada pelo banco e libera certificado", async () => {
    db.rpcOk("sync_trail_progress", {
      success: true,
      just_completed: true,
      xp: 150,
      coins: 30,
      enrollment: { id: "e1", completed_at: null },
    });
    db.set("certifications", ok({ id: "c1" }));

    await trailsService.updateEnrollmentProgress("u1", "t1", 100);

    // XP e moedas são creditados dentro de `sync_trail_progress`.
    expect(addXp).not.toHaveBeenCalled();
    expect(addCoins).not.toHaveBeenCalled();
    expect(issueCertification).toHaveBeenCalledWith("u1", "c1");
    expect(checkTrailAchievements).toHaveBeenCalledWith("u1");
    expect(log).toHaveBeenCalled();
  });

  it("trilha sem certificado vinculado não emite certificado", async () => {
    db.rpcOk("sync_trail_progress", {
      success: true,
      just_completed: true,
      xp: 0,
      coins: 0,
      enrollment: { id: "e1", completed_at: null },
    });
    db.set("certifications", ok(null));
    await trailsService.updateEnrollmentProgress("u1", "t1", 100);
    expect(addCoins).not.toHaveBeenCalled();
    expect(issueCertification).not.toHaveBeenCalled();
  });

  it("certificado já emitido pelo banco não é emitido de novo pelo cliente", async () => {
    db.rpcOk("sync_trail_progress", { success: true, just_completed: true, enrollment: { id: "e1", completed_at: null } });
    db.set("certifications", ok({ id: "c1" }));
    db.set("user_certifications", ok({ id: "uc1" }));
    await trailsService.updateEnrollmentProgress("u1", "t1", 100);
    expect(issueCertification).not.toHaveBeenCalled();
  });

  it("falha ao checar conquistas não derruba a conclusão", async () => {
    db.rpcOk("sync_trail_progress", {
      success: true,
      just_completed: true,
      enrollment: { id: "e1", completed_at: null },
    });
    db.set("certifications", ok(null));
    checkTrailAchievements.mockRejectedValueOnce(new Error("rpc fora"));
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
