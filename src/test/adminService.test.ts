import { beforeEach, describe, expect, it, vi } from "vitest";
import { adminService } from "@/services/adminService";

const db = vi.hoisted(() => {
  const state: any = { filas: new Map<string, any[]>(), calls: [] as any[] };
  const proxima = (tabela: string) => {
    const f = state.filas.get(tabela);
    if (f && f.length > 0) return f.shift();
    return { data: null, error: null };
  };
  const builder = (tabela: string) => {
    const b: any = { then: (ok: any, err: any) => Promise.resolve(proxima(tabela)).then(ok, err) };
    for (const op of ["select", "gte", "order"]) {
      b[op] = (...a: any[]) => { state.calls.push({ op, args: a, tabela }); return b; };
    }
    return b;
  };
  return {
    state,
    from: (t: string) => builder(t),
    ler: (t: string, ...rs: any[]) => state.filas.set(t, rs),
    tabela: (t: string) => state.calls.filter((c: any) => c.tabela === t),
  };
});

const dep = vi.hoisted(() => ({ apiError: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: db.from } }));
vi.mock("@/services/loggingService", () => ({ logger: { apiError: dep.apiError, error: vi.fn() } }));

beforeEach(() => {
  db.state.filas.clear();
  db.state.calls.length = 0;
  dep.apiError.mockReset();
});

const diasAtras = (iso: string) => (Date.now() - Date.parse(iso)) / 86400000;

describe("adminService — presença", () => {
  it("getAttendanceStats usa 30 dias por padrão", async () => {
    db.ler("attendance_records", { data: [{ user_id: "u1" }], error: null });

    const r = await adminService.getAttendanceStats();

    expect(r).toHaveLength(1);
    const c = db.tabela("attendance_records");
    expect(c.find((x: any) => x.op === "select").args[0]).toBe("check_in, is_punctual, user_id");
    const corte = c.find((x: any) => x.op === "gte").args[1];
    expect(c.find((x: any) => x.op === "gte").args[0]).toBe("check_in");
    expect(diasAtras(corte)).toBeGreaterThan(29.9);
    expect(diasAtras(corte)).toBeLessThan(30.1);
    expect(c.find((x: any) => x.op === "order").args).toEqual(["check_in", { ascending: true }]);
  });

  it("getAttendanceStats respeita a janela informada", async () => {
    db.ler("attendance_records", { data: null, error: null });

    await adminService.getAttendanceStats(7);

    const corte = db.tabela("attendance_records").find((x: any) => x.op === "gte").args[1];
    expect(diasAtras(corte)).toBeGreaterThan(6.9);
    expect(diasAtras(corte)).toBeLessThan(7.1);
  });

  it("getAttendanceStats registra e propaga erro", async () => {
    db.ler("attendance_records", { data: null, error: new Error("rls") });

    await expect(adminService.getAttendanceStats()).rejects.toThrow("rls");
    expect(dep.apiError).toHaveBeenCalledWith("getAttendanceStats", expect.any(Error), "AdminService");
  });
});

describe("adminService — atividade", () => {
  it("getQuizActivity consulta quiz_scores", async () => {
    db.ler("quiz_scores", { data: [{ user_id: "u1" }], error: null });

    const r = await adminService.getQuizActivity(15);

    expect(r).toHaveLength(1);
    const c = db.tabela("quiz_scores");
    expect(c.find((x: any) => x.op === "select").args[0]).toBe("played_at, score, user_id");
    const corte = c.find((x: any) => x.op === "gte").args[1];
    expect(diasAtras(corte)).toBeGreaterThan(14.9);
  });

  it("getQuizActivity devolve [] sem dado e propaga erro", async () => {
    db.ler("quiz_scores", { data: null, error: null });
    await expect(adminService.getQuizActivity()).resolves.toEqual([]);

    db.ler("quiz_scores", { data: null, error: new Error("boom") });
    await expect(adminService.getQuizActivity()).rejects.toThrow("boom");
  });

  it("getTrailEnrollments não recorta período", async () => {
    db.ler("trail_enrollments", { data: [{ user_id: "u1" }], error: null });

    const r = await adminService.getTrailEnrollments();

    expect(r).toHaveLength(1);
    expect(db.tabela("trail_enrollments").some((x: any) => x.op === "gte")).toBe(false);
  });

  it("getTrailEnrollments propaga erro", async () => {
    db.ler("trail_enrollments", { data: null, error: new Error("boom") });
    await expect(adminService.getTrailEnrollments()).rejects.toThrow("boom");
  });
});

describe("adminService — cadastros", () => {
  it("getUserSignups usa 6 meses por padrão", async () => {
    db.ler("profiles", { data: [{ created_at: "2026-01-01" }], error: null });

    const r = await adminService.getUserSignups();

    expect(r).toHaveLength(1);
    const corte = db.tabela("profiles").find((x: any) => x.op === "gte").args[1];
    expect(diasAtras(corte)).toBeGreaterThan(175);
  });

  it("getUserSignups respeita os meses informados", async () => {
    db.ler("profiles", { data: null, error: null });

    await adminService.getUserSignups(1);

    const corte = db.tabela("profiles").find((x: any) => x.op === "gte").args[1];
    expect(diasAtras(corte)).toBeLessThan(32);
  });

  it("getUserSignups propaga erro", async () => {
    db.ler("profiles", { data: null, error: new Error("boom") });
    await expect(adminService.getUserSignups()).rejects.toThrow("boom");
  });
});
