import { beforeEach, describe, expect, it, vi } from "vitest";
import { pushHistoryService } from "@/services/pushHistoryService";

const db = vi.hoisted(() => {
  const state: any = { filas: new Map<string, any[]>(), calls: [] as any[], user: { id: "u1" } as any };
  const proxima = (tabela: string) => {
    const f = state.filas.get(tabela);
    if (f && f.length > 0) return f.shift();
    return { data: null, error: null };
  };
  const builder = (tabela: string) => {
    const b: any = { then: (ok: any, err: any) => Promise.resolve(proxima(tabela)).then(ok, err) };
    for (const op of ["select", "eq", "order", "limit"]) {
      b[op] = (...a: any[]) => { state.calls.push({ op, args: a, tabela }); return b; };
    }
    return b;
  };
  return {
    state,
    from: (t: string) => builder(t),
    auth: { getUser: () => Promise.resolve({ data: { user: state.user } }) },
    ler: (t: string, ...rs: any[]) => state.filas.set(t, rs),
    tabela: (t: string) => state.calls.filter((c: any) => c.tabela === t),
  };
});

const dep = vi.hoisted(() => ({ apiError: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: db.from, auth: db.auth } }));
vi.mock("@/services/loggingService", () => ({ logger: { apiError: dep.apiError, error: vi.fn() } }));

beforeEach(() => {
  db.state.filas.clear();
  db.state.calls.length = 0;
  db.state.user = { id: "u1" };
  dep.apiError.mockReset();
});

describe("pushHistoryService — histórico", () => {
  it("listMine usa limite 100 por padrão", async () => {
    db.ler("push_notification_logs", { data: [{ id: "l1" }], error: null });

    const r = await pushHistoryService.listMine();

    expect(r).toHaveLength(1);
    const c = db.tabela("push_notification_logs");
    expect(c.find((x: any) => x.op === "limit").args).toEqual([100]);
    expect(c.find((x: any) => x.op === "order").args).toEqual(["created_at", { ascending: false }]);
    expect(c.filter((x: any) => x.op === "eq")[0].args).toEqual(["user_id", "u1"]);
  });

  it("listMine filtra pelo dispositivo quando informado", async () => {
    db.ler("push_notification_logs", { data: [], error: null });

    await pushHistoryService.listMine({ subscriptionId: "sub1", limit: 20 });

    const eqs = db.tabela("push_notification_logs").filter((x: any) => x.op === "eq");
    expect(eqs[1].args).toEqual(["subscription_id", "sub1"]);
    expect(db.tabela("push_notification_logs").find((x: any) => x.op === "limit").args).toEqual([20]);
  });

  it("listMine sem sessão devolve [] sem consultar", async () => {
    db.state.user = null;

    await expect(pushHistoryService.listMine()).resolves.toEqual([]);
    expect(db.state.calls).toHaveLength(0);
  });

  it("listMine engole o erro e devolve []", async () => {
    db.ler("push_notification_logs", { data: null, error: new Error("rls") });

    await expect(pushHistoryService.listMine()).resolves.toEqual([]);
    expect(dep.apiError).toHaveBeenCalled();
  });

  it("listMine devolve [] com data null", async () => {
    db.ler("push_notification_logs", { data: null, error: null });
    await expect(pushHistoryService.listMine()).resolves.toEqual([]);
  });
});

describe("pushHistoryService — dispositivos", () => {
  it("listMyDevices seleciona só os campos de filtro e ignora nulos por último", async () => {
    db.ler("push_subscriptions", { data: [{ id: "s1" }], error: null });

    const r = await pushHistoryService.listMyDevices();

    expect(r).toHaveLength(1);
    const c = db.tabela("push_subscriptions");
    expect(c.find((x: any) => x.op === "select").args[0]).toBe("id, device_label, endpoint, disabled_at, last_used_at");
    expect(c.find((x: any) => x.op === "order").args).toEqual(["last_used_at", { ascending: false, nullsFirst: false }]);
  });

  it("listMyDevices sem sessão devolve []", async () => {
    db.state.user = null;

    await expect(pushHistoryService.listMyDevices()).resolves.toEqual([]);
    expect(db.state.calls).toHaveLength(0);
  });

  it("listMyDevices engole o erro e devolve []", async () => {
    db.ler("push_subscriptions", { data: null, error: new Error("rls") });

    await expect(pushHistoryService.listMyDevices()).resolves.toEqual([]);
    expect(dep.apiError).toHaveBeenCalled();
  });
});
