import { beforeEach, describe, expect, it, vi } from "vitest";

type Result = { data: unknown; error: unknown };

const ok = (data: unknown): Result => ({ data, error: null });

const db = vi.hoisted(() => {
  const state = { queue: new Map<string, Result[]>(), filters: [] as Array<[string, unknown]> };

  const build = (table: string) => {
    const settle = async (): Promise<Result> => (state.queue.get(table) ?? []).shift() ?? { data: null, error: null };
    const builder: Record<string, unknown> = {
      select: () => builder,
      insert: () => builder,
      eq: (c: string, v: unknown) => { state.filters.push([c, v]); return builder; },
      is: (c: string, v: unknown) => { state.filters.push([`is:${c}`, v]); return builder; },
      gte: () => builder,
      lt: () => builder,
      order: () => builder,
      limit: () => builder,
      maybeSingle: () => settle(),
      single: () => settle(),
      then: (resolve: (v: Result) => unknown) => settle().then(resolve),
    };
    return builder;
  };

  return {
    enqueue: (table: string, ...r: Result[]) => state.queue.set(table, [...(state.queue.get(table) ?? []), ...r]),
    filters: state.filters,
    reset: () => { state.queue.clear(); state.filters.length = 0; },
    from: vi.fn((t: string) => build(t)),
  };
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: db.from, rpc: vi.fn() } }));
vi.mock("@/services/loggingService", () => ({
  logger: { apiError: vi.fn(), error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() },
}));

const { attendanceService } = await import("@/services/attendanceService");

const padroes = {
  work_start_time: "08:00:00",
  work_end_time: "18:00:00",
  tolerance_minutes: 10,
};

describe("attendanceService", () => {
  beforeEach(() => db.reset());

  describe("getSettings", () => {
    it("devolve os padrões quando o departamento não tem configuração", async () => {
      db.enqueue("attendance_settings", ok(null));

      const cfg = await attendanceService.getSettings();

      expect(cfg).toMatchObject(padroes);
      expect(cfg.id).toBe("");
      expect(cfg.xp_punctual_checkin).toBe(15);
    });

    it("filtra por departamento quando informado", async () => {
      db.enqueue("attendance_settings", ok({ ...padroes, id: "s1", department_id: "d1" }));

      await attendanceService.getSettings("d1");

      expect(db.filters).toContainEqual(["department_id", "d1"]);
    });

    it("filtra department_id nulo quando é a configuração global", async () => {
      db.enqueue("attendance_settings", ok({ ...padroes, id: "s0", department_id: null }));

      await attendanceService.getSettings();

      expect(db.filters).toContainEqual(["is:department_id", null]);
    });

    it("propaga o erro do banco", async () => {
      db.enqueue("attendance_settings", { data: null, error: new Error("rls") });
      await expect(attendanceService.getSettings()).rejects.toThrow("rls");
    });
  });

  describe("getUserStreak", () => {
    it("devolve null para usuário sem sequência", async () => {
      db.enqueue("attendance_streaks", ok(null));
      await expect(attendanceService.getUserStreak("u1")).resolves.toBeNull();
    });

    it("propaga o erro", async () => {
      db.enqueue("attendance_streaks", { data: null, error: new Error("x") });
      await expect(attendanceService.getUserStreak("u1")).rejects.toThrow("x");
    });
  });

  describe("getOrCreateStreak", () => {
    it("devolve a sequência existente sem tentar inserir", async () => {
      const existente = { user_id: "u1", current_streak: 3 };
      db.enqueue("attendance_streaks", ok(existente));

      await expect(attendanceService.getOrCreateStreak("u1")).resolves.toEqual(existente);
    });

    it("cria a linha quando o usuário ainda não tem sequência", async () => {
      const nova = { user_id: "u1", current_streak: 0 };
      db.enqueue("attendance_streaks", ok(null));
      db.enqueue("attendance_streaks", ok(nova));

      await expect(attendanceService.getOrCreateStreak("u1")).resolves.toEqual(nova);
    });

    it("relê quando o insert é negado e a linha já foi criada pela RPC", async () => {
      const criadaPelaRpc = { user_id: "u1", current_streak: 1 };
      db.enqueue("attendance_streaks", ok(null));
      db.enqueue("attendance_streaks", { data: null, error: { code: "42501", message: "permission denied" } });
      db.enqueue("attendance_streaks", ok(criadaPelaRpc));

      await expect(attendanceService.getOrCreateStreak("u1")).resolves.toEqual(criadaPelaRpc);
    });

    it("estoura quando o insert falha e a releitura também não acha nada", async () => {
      db.enqueue("attendance_streaks", ok(null));
      db.enqueue("attendance_streaks", { data: null, error: new Error("falhou") });
      db.enqueue("attendance_streaks", ok(null));

      await expect(attendanceService.getOrCreateStreak("u1")).rejects.toThrow("falhou");
    });
  });

  describe("getRecentRecords", () => {
    it("devolve vazio quando não há registro", async () => {
      db.enqueue("attendance_records", ok(null));
      await expect(attendanceService.getRecentRecords("u1")).resolves.toEqual([]);
    });
  });

  describe("getTodayRecord", () => {
    it("devolve null quando o usuário ainda não bateu ponto hoje", async () => {
      db.enqueue("attendance_records", ok(null));
      await expect(attendanceService.getTodayRecord("u1")).resolves.toBeNull();
    });
  });
});