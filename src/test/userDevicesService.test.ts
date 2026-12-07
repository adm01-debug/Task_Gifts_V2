import { beforeEach, describe, expect, it, vi } from "vitest";
import { userDevicesService } from "@/services/userDevicesService";

const db = vi.hoisted(() => {
  const state: any = { filas: new Map<string, any[]>(), calls: [] as any[] };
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
    ler: (t: string, ...rs: any[]) => state.filas.set(t, rs),
    tabela: (t: string) => state.calls.filter((c: any) => c.tabela === t),
  };
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: db.from } }));

beforeEach(() => {
  db.state.filas.clear();
  db.state.calls.length = 0;
});

describe("userDevicesService", () => {
  it("listByUser ordena pelo último acesso", async () => {
    db.ler("user_devices", { data: [{ id: "d1" }], error: null });

    const r = await userDevicesService.listByUser("u1");

    expect(r).toHaveLength(1);
    const c = db.tabela("user_devices");
    expect(c.find((x: any) => x.op === "eq").args).toEqual(["user_id", "u1"]);
    expect(c.find((x: any) => x.op === "order").args).toEqual(["last_seen_at", { ascending: false }]);
  });

  it("listByUser devolve [] e propaga erro", async () => {
    db.ler("user_devices", { data: null, error: null });
    await expect(userDevicesService.listByUser("u1")).resolves.toEqual([]);

    db.ler("user_devices", { data: null, error: new Error("rls") });
    await expect(userDevicesService.listByUser("u1")).rejects.toThrow("rls");
  });

  it("recentAlerts usa limite padrão 5 e o informado", async () => {
    db.ler("new_device_alerts", { data: [], error: null });

    await userDevicesService.recentAlerts("u1");

    const c = db.tabela("new_device_alerts");
    expect(c.find((x: any) => x.op === "eq").args).toEqual(["user_id", "u1"]);
    expect(c.find((x: any) => x.op === "order").args).toEqual(["created_at", { ascending: false }]);
    expect(c.find((x: any) => x.op === "limit").args).toEqual([5]);
  });

  it("recentAlerts respeita limite informado e propaga erro", async () => {
    db.ler("new_device_alerts", { data: [{ id: "a1" }], error: null });
    const r = await userDevicesService.recentAlerts("u1", 2);
    expect(r).toHaveLength(1);
    expect(db.tabela("new_device_alerts").find((x: any) => x.op === "limit").args).toEqual([2]);

    db.ler("new_device_alerts", { data: null, error: new Error("boom") });
    await expect(userDevicesService.recentAlerts("u1")).rejects.toThrow("boom");
  });
});
