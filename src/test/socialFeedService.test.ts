import { beforeEach, describe, expect, it, vi } from "vitest";

type Result = { data: unknown; error: unknown };

const ok = (data: unknown): Result => ({ data, error: null });

const db = vi.hoisted(() => {
  const state = { queue: new Map<string, Result[]>(), tables: [] as string[] };

  const build = (table: string) => {
    state.tables.push(table);
    const settle = async (): Promise<Result> => (state.queue.get(table) ?? []).shift() ?? { data: null, error: null };
    const builder: Record<string, unknown> = {
      select: () => builder,
      in: () => builder,
      eq: () => builder,
      order: () => builder,
      limit: () => builder,
      maybeSingle: () => settle(),
      then: (resolve: (v: Result) => unknown) => settle().then(resolve),
    };
    return builder;
  };

  return {
    enqueue: (table: string, ...r: Result[]) => state.queue.set(table, [...(state.queue.get(table) ?? []), ...r]),
    tables: state.tables,
    reset: () => { state.queue.clear(); state.tables.length = 0; },
    from: vi.fn((t: string) => build(t)),
  };
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: db.from } }));
vi.mock("@/services/loggingService", () => ({
  logger: { apiError: vi.fn(), error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() },
}));

const { socialFeedService } = await import("@/services/socialFeedService");

const log = (id: string, userId: string, action: string, metadata: unknown = null) => ({
  id, user_id: userId, action, metadata, created_at: "2026-01-01T00:00:00Z",
});

describe("socialFeedService", () => {
  beforeEach(() => db.reset());

  describe("getRecentActivities", () => {
    it("devolve vazio sem consultar perfis quando não há evento", async () => {
      db.enqueue("audit_logs", ok([]));

      await expect(socialFeedService.getRecentActivities()).resolves.toEqual([]);
      expect(db.tables).toEqual(["audit_logs"]);
    });

    it("junta o nome do autor ao evento de auditoria", async () => {
      db.enqueue("audit_logs", ok([log("a1", "u1", "level_up")]));
      db.enqueue("profiles", ok([{ id: "u1", display_name: "Ana", avatar_url: "http://a.png" }]));

      const [atividade] = await socialFeedService.getRecentActivities();

      expect(atividade.userName).toBe("Ana");
      expect(atividade.avatarUrl).toBe("http://a.png");
      expect(atividade.type).toBe("level_up");
      expect(atividade.message).toContain("Ana");
    });

    it("usa o fallback quando o perfil do autor não existe", async () => {
      db.enqueue("audit_logs", ok([log("a1", "u1", "level_up")]));
      db.enqueue("profiles", ok([]));

      const [atividade] = await socialFeedService.getRecentActivities();

      expect(atividade.userName).toBe("Usuário");
      expect(atividade.avatarUrl).toBeNull();
    });

    it("não quebra com ação desconhecida", async () => {
      db.enqueue("audit_logs", ok([log("a1", "u1", "acao_que_nao_existe")]));
      db.enqueue("profiles", ok([{ id: "u1", display_name: "Bia", avatar_url: null }]));

      const [atividade] = await socialFeedService.getRecentActivities();

      expect(atividade.icon).toBe("📌");
      expect(atividade.message).toContain("Bia");
    });

    it("preserva metadata nula como objeto vazio", async () => {
      db.enqueue("audit_logs", ok([log("a1", "u1", "xp_gained", null)]));
      db.enqueue("profiles", ok([{ id: "u1", display_name: "Bia", avatar_url: null }]));

      const [atividade] = await socialFeedService.getRecentActivities();

      expect(atividade.metadata).toEqual({});
    });

    it("propaga o erro da consulta de auditoria", async () => {
      db.enqueue("audit_logs", { data: null, error: new Error("sem permissão") });
      await expect(socialFeedService.getRecentActivities()).rejects.toThrow("sem permissão");
    });
  });

  describe("getUserActivities", () => {
    it("devolve vazio sem consultar perfil quando o usuário não tem evento", async () => {
      db.enqueue("audit_logs", ok(null));

      await expect(socialFeedService.getUserActivities("u1")).resolves.toEqual([]);
      expect(db.tables).toEqual(["audit_logs"]);
    });

    it("mapeia os eventos do usuário com o próprio perfil", async () => {
      db.enqueue("audit_logs", ok([log("a1", "u1", "quest_completed")]));
      db.enqueue("profiles", ok({ id: "u1", display_name: "Caio", avatar_url: null }));

      const [atividade] = await socialFeedService.getUserActivities("u1");

      expect(atividade.userId).toBe("u1");
      expect(atividade.userName).toBe("Caio");
    });

    it("propaga o erro da consulta", async () => {
      db.enqueue("audit_logs", { data: null, error: new Error("falhou") });
      await expect(socialFeedService.getUserActivities("u1")).rejects.toThrow("falhou");
    });
  });
});