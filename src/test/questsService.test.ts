import { beforeEach, describe, expect, it, vi } from "vitest";

type Result = { data: unknown; error: unknown };

const ok = (data: unknown): Result => ({ data, error: null });

const db = vi.hoisted(() => {
  const state = {
    queue: new Map<string, Result[]>(),
    records: [] as Array<{ table: string; op: string; payload: unknown; filters: Array<[string, unknown]> }>,
  };
  return { state, enqueue: (key: string, ...r: Result[]) => state.queue.set(key, [...(state.queue.get(key) ?? []), ...r]) };
});

const audit = vi.hoisted(() => ({ logQuestCreated: vi.fn(async () => undefined) }));
const logger = vi.hoisted(() => ({ apiError: vi.fn(), info: vi.fn() }));

vi.mock("@/integrations/supabase/client", () => {
  const build = (table: string) => {
    const record = { table, op: "select", payload: undefined as unknown, filters: [] as Array<[string, unknown]> };
    db.state.records.push(record);
    const settle = async (): Promise<Result> => {
      const pending = db.state.queue.get(`${table}:${record.op}`) ?? [];
      return pending.shift() ?? { data: null, error: null };
    };
    const builder = {
      select: () => builder,
      insert: (payload: unknown) => { record.op = "insert"; record.payload = payload; return builder; },
      update: (payload: unknown) => { record.op = "update"; record.payload = payload; return builder; },
      delete: () => { record.op = "delete"; return builder; },
      eq: (col: string, value: unknown) => { record.filters.push([col, value]); return builder; },
      in: (col: string, value: unknown) => { record.filters.push([col, value]); return builder; },
      order: () => builder,
      limit: () => builder,
      single: async () => settle(),
      maybeSingle: async () => settle(),
      then: (resolve: (v: Result) => unknown, reject?: (e: unknown) => unknown) => settle().then(resolve, reject),
    };
    return builder;
  };
  return { supabase: { from: vi.fn((t: string) => build(t)), rpc: vi.fn(async () => ({ data: null, error: null })) } };
});

vi.mock("@/services/auditService", () => ({ auditService: audit }));
vi.mock("@/services/loggingService", () => ({ logger }));

const { questsService } = await import("@/services/questsService");

const quest = (over: Record<string, unknown> = {}) => ({
  id: "q1", title: "Onboarding", description: "Primeiros passos", created_by: "u1",
  status: "draft", xp_reward: 100, coin_reward: 50, created_at: "2026-01-01", ...over,
});

beforeEach(() => {
  db.state.records.length = 0;
  db.state.queue.clear();
  audit.logQuestCreated.mockClear();
  logger.apiError.mockClear();
});

describe("questsService", () => {
  it("getAll sem filtro devolve a lista e ordena por criação", async () => {
    db.enqueue("custom_quests:select", ok([quest(), quest({ id: "q2" })]));
    const lista = await questsService.getAll();
    expect(lista).toHaveLength(2);
    expect(db.state.records[0]).toMatchObject({ table: "custom_quests", op: "select" });
  });

  it("getAll com status filtra pelo status pedido", async () => {
    db.enqueue("custom_quests:select", ok([quest({ status: "active" })]));
    await questsService.getAll("active");
    expect(db.state.records[0].filters).toContainEqual(["status", "active"]);
  });

  it("getAll devolve lista vazia quando o banco retorna null", async () => {
    db.enqueue("custom_quests:select", ok(null));
    await expect(questsService.getAll()).resolves.toEqual([]);
  });

  it("getById devolve null quando não existe", async () => {
    db.enqueue("custom_quests:select", ok(null));
    await expect(questsService.getById("nao-existe")).resolves.toBeNull();
  });

  it("create insere, registra auditoria e devolve a quest criada", async () => {
    db.enqueue("custom_quests:insert", ok(quest()));
    const criada = await questsService.create({ title: "Onboarding", created_by: "u1" } as never);
    expect(criada.id).toBe("q1");
    expect(audit.logQuestCreated).toHaveBeenCalledWith("u1", "q1", "Onboarding");
  });

  it("create falha alto quando o insert não devolve linha", async () => {
    db.enqueue("custom_quests:insert", ok(null));
    await expect(questsService.create({ title: "x", created_by: "u1" } as never)).rejects.toThrow(
      /Não foi possível criar a missão/,
    );
    expect(audit.logQuestCreated).not.toHaveBeenCalled();
  });

  it("create não derruba o cadastro quando a auditoria falha", async () => {
    db.enqueue("custom_quests:insert", ok(quest()));
    audit.logQuestCreated.mockRejectedValueOnce(new Error("audit down"));
    await expect(questsService.create({ title: "Onboarding", created_by: "u1" } as never)).resolves.toMatchObject({ id: "q1" });
    expect(logger.apiError).toHaveBeenCalled();
  });

  it("propaga o erro do banco no insert", async () => {
    db.enqueue("custom_quests:insert", { data: null, error: new Error("RLS") });
    await expect(questsService.create({ title: "x", created_by: "u1" } as never)).rejects.toThrow("RLS");
  });

  it("update trata quest inexistente com mensagem clara", async () => {
    db.enqueue("custom_quests:update", ok(null));
    await expect(questsService.update("q9", { title: "y" })).rejects.toThrow(/não encontrada/i);
  });

  it("archive e activate só trocam o status", async () => {
    db.enqueue("custom_quests:update", ok(quest({ status: "archived" })));
    const arquivada = await questsService.archive("q1");
    expect(arquivada.status).toBe("archived");
    expect(db.state.records[0].payload).toEqual({ status: "archived" });

    db.enqueue("custom_quests:update", ok(quest({ status: "active" })));
    const ativada = await questsService.activate("q1");
    expect(ativada.status).toBe("active");
    expect(db.state.records[1].payload).toEqual({ status: "active" });
  });

  it("delete filtra pelo id da quest", async () => {
    db.enqueue("custom_quests:delete", ok(null));
    await questsService.delete("q1");
    expect(db.state.records[0]).toMatchObject({ table: "custom_quests", op: "delete" });
    expect(db.state.records[0].filters).toContainEqual(["id", "q1"]);
  });

  it("delete propaga o erro do banco", async () => {
    db.enqueue("custom_quests:delete", { data: null, error: new Error("fk") });
    await expect(questsService.delete("q1")).rejects.toThrow("fk");
  });

  it("getSteps devolve vazio quando não há etapa", async () => {
    db.enqueue("quest_steps:select", ok(null));
    await expect(questsService.getSteps("q1")).resolves.toEqual([]);
  });

  it("createSteps devolve as etapas inseridas", async () => {
    db.enqueue("quest_steps:insert", ok([{ id: "s1" }, { id: "s2" }]));
    await expect(questsService.createSteps([{ quest_id: "q1" }] as never)).resolves.toHaveLength(2);
  });
});
