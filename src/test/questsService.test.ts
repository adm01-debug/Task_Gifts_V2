import { beforeEach, describe, expect, it, vi } from "vitest";

type Result = { data: unknown; error: unknown };

const ok = (data: unknown): Result => ({ data, error: null });

const db = vi.hoisted(() => {
  const state = { queue: new Map<string, Result[]>(), log: [] as Array<{ table: string; op: string }> };

  const build = (table: string) => {
    const entry = { table, op: "select" };
    state.log.push(entry);
    const settle = async (): Promise<Result> => (state.queue.get(table) ?? []).shift() ?? { data: null, error: null };
    const builder: Record<string, unknown> = {
      select: () => builder,
      insert: () => { entry.op = "insert"; return builder; },
      update: () => { entry.op = "update"; return builder; },
      delete: () => { entry.op = "delete"; return builder; },
      eq: () => builder,
      order: () => builder,
      maybeSingle: () => settle(),
      then: (resolve: (v: Result) => unknown) => settle().then(resolve),
    };
    return builder;
  };

  return {
    enqueue: (table: string, ...r: Result[]) => state.queue.set(table, [...(state.queue.get(table) ?? []), ...r]),
    log: state.log,
    reset: () => { state.queue.clear(); state.log.length = 0; },
    from: vi.fn((t: string) => build(t)),
  };
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: db.from, rpc: vi.fn() } }));
vi.mock("@/services/loggingService", () => ({
  logger: { apiError: vi.fn(), error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() },
}));
vi.mock("@/services/auditService", () => ({
  auditService: { logQuestCreated: vi.fn(async () => undefined) },
}));

const { questsService } = await import("@/services/questsService");
const { auditService } = await import("@/services/auditService");

const quest = { id: "q1", title: "Onboarding", created_by: "u1", status: "draft" };

describe("questsService", () => {
  beforeEach(() => {
    db.reset();
    vi.mocked(auditService.logQuestCreated).mockClear();
  });

  describe("getAll", () => {
    it("devolve lista vazia quando a tabela está nula", async () => {
      db.enqueue("custom_quests", ok(null));
      await expect(questsService.getAll()).resolves.toEqual([]);
    });

    it("propaga o erro do banco", async () => {
      db.enqueue("custom_quests", { data: null, error: new Error("rls") });
      await expect(questsService.getAll()).rejects.toThrow("rls");
    });
  });

  describe("create", () => {
    it("audita a criação da quest", async () => {
      db.enqueue("custom_quests", ok(quest));

      const criada = await questsService.create({ title: "Onboarding", created_by: "u1" } as never);

      expect(criada).toEqual(quest);
      expect(auditService.logQuestCreated).toHaveBeenCalledWith("u1", "q1", "Onboarding");
    });

    it("falha quando o insert não volta com a linha criada", async () => {
      db.enqueue("custom_quests", ok(null));
      await expect(questsService.create({ title: "X", created_by: "u1" } as never)).rejects.toThrow(
        "Não foi possível criar a quest.",
      );
    });

    it("não falha a criação quando a auditoria quebra", async () => {
      db.enqueue("custom_quests", ok(quest));
      vi.mocked(auditService.logQuestCreated).mockRejectedValueOnce(new Error("auditoria fora"));

      await expect(questsService.create({ title: "Onboarding", created_by: "u1" } as never)).resolves.toEqual(quest);
    });
  });

  describe("update", () => {
    it("falha quando a quest não existe", async () => {
      db.enqueue("custom_quests", ok(null));
      await expect(questsService.update("q1", { title: "novo" } as never)).rejects.toThrow("Quest não encontrada.");
    });

    it("archive manda status archived", async () => {
      db.enqueue("custom_quests", ok({ ...quest, status: "archived" }));
      const r = await questsService.archive("q1");
      expect(r.status).toBe("archived");
    });

    it("activate manda status active", async () => {
      db.enqueue("custom_quests", ok({ ...quest, status: "active" }));
      const r = await questsService.activate("q1");
      expect(r.status).toBe("active");
    });
  });

  describe("steps", () => {
    it("getSteps devolve vazio quando não há etapa", async () => {
      db.enqueue("quest_steps", ok(null));
      await expect(questsService.getSteps("q1")).resolves.toEqual([]);
    });

    it("createSteps devolve as etapas inseridas", async () => {
      db.enqueue("quest_steps", ok([{ id: "s1" }, { id: "s2" }]));
      await expect(questsService.createSteps([{ quest_id: "q1" }] as never)).resolves.toHaveLength(2);
    });
  });

  describe("delete", () => {
    it("propaga erro ao excluir", async () => {
      db.enqueue("custom_quests", { data: null, error: new Error("fk") });
      await expect(questsService.delete("q1")).rejects.toThrow("fk");
    });

    it("resolve sem conteúdo quando exclui", async () => {
      db.enqueue("custom_quests", ok(null));
      await expect(questsService.delete("q1")).resolves.toBeUndefined();
    });
  });
});