import { beforeEach, describe, expect, it, vi } from "vitest";
import { executiveService } from "@/services/executiveService";

const db = vi.hoisted(() => {
  const state: any = { resp: { data: null, error: null }, calls: [] as any[] };
  return {
    state,
    rpc: (nome: string) => { state.calls.push(nome); return Promise.resolve(state.resp); },
  };
});

const dep = vi.hoisted(() => ({ apiError: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: db.rpc } }));
vi.mock("@/services/loggingService", () => ({ logger: { apiError: dep.apiError, error: vi.fn() } }));

beforeEach(() => {
  db.state.calls.length = 0;
  db.state.resp = { data: null, error: null };
  dep.apiError.mockReset();
});

describe("executiveService", () => {
  it("getMetrics devolve o objeto da RPC", async () => {
    db.state.resp = { data: { totalUsers: 42, dau: 10 }, error: null };

    const r = await executiveService.getMetrics();

    expect(r.totalUsers).toBe(42);
    expect(db.state.calls[0]).toBe("get_executive_metrics");
  });

  it("getMetrics propaga e registra erro", async () => {
    db.state.resp = { data: null, error: new Error("rls") };

    await expect(executiveService.getMetrics()).rejects.toThrow("rls");
    expect(dep.apiError).toHaveBeenCalledWith("Error fetching executive metrics", expect.any(Error), "executiveService");
  });

  it("getMonthlyTrends devolve a lista e tolera data null", async () => {
    db.state.resp = { data: [{ month: "2026-01" }], error: null };
    await expect(executiveService.getMonthlyTrends()).resolves.toHaveLength(1);

    db.state.resp = { data: null, error: null };
    await expect(executiveService.getMonthlyTrends()).resolves.toEqual([]);
  });

  it("getMonthlyTrends propaga erro", async () => {
    db.state.resp = { data: null, error: new Error("boom") };
    await expect(executiveService.getMonthlyTrends()).rejects.toThrow("boom");
    expect(dep.apiError).toHaveBeenCalled();
  });

  it("getDepartmentMetrics devolve a lista e tolera data null", async () => {
    db.state.resp = { data: [{ id: "d1" }, { id: "d2" }], error: null };
    await expect(executiveService.getDepartmentMetrics()).resolves.toHaveLength(2);

    db.state.resp = { data: null, error: null };
    await expect(executiveService.getDepartmentMetrics()).resolves.toEqual([]);
  });

  it("getDepartmentMetrics propaga erro", async () => {
    db.state.resp = { data: null, error: new Error("boom") };
    await expect(executiveService.getDepartmentMetrics()).rejects.toThrow("boom");
    expect(dep.apiError).toHaveBeenCalled();
  });
});
