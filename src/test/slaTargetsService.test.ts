import { beforeEach, describe, expect, it, vi } from "vitest";
import { slaTargetsService } from "@/services/slaTargetsService";

const db = vi.hoisted(() => {
  const state: any = { resp: { data: null, error: null }, calls: [] as any[] };
  const builder = (tabela: string) => {
    const b: any = {
      then: (ok: any, err: any) => Promise.resolve(state.resp).then(ok, err),
    };
    for (const op of ["insert", "delete", "eq"]) {
      b[op] = (...a: any[]) => { state.calls.push({ op, args: a, tabela }); return b; };
    }
    return b;
  };
  return { state, from: (t: string) => builder(t), tabela: (t: string) => state.calls.filter((c: any) => c.tabela === t) };
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: db.from } }));

beforeEach(() => {
  db.state.calls.length = 0;
  db.state.resp = { data: null, error: null };
});

describe("slaTargetsService", () => {
  it("create envia a meta para sla_targets", async () => {
    await expect(slaTargetsService.create({ alert_type: "cpu" } as any)).resolves.toBeUndefined();
    expect(db.tabela("sla_targets")[0]).toEqual({ op: "insert", args: [{ alert_type: "cpu" }], tabela: "sla_targets" });
  });

  it("create propaga erro", async () => {
    db.state.resp = { data: null, error: new Error("rls") };
    await expect(slaTargetsService.create({} as any)).rejects.toThrow("rls");
  });

  it("remove filtra pelo id", async () => {
    await expect(slaTargetsService.remove("t1")).resolves.toBeUndefined();
    const c = db.tabela("sla_targets");
    expect(c.find((x: any) => x.op === "delete")).toBeTruthy();
    expect(c.find((x: any) => x.op === "eq").args).toEqual(["id", "t1"]);
  });

  it("remove propaga erro", async () => {
    db.state.resp = { data: null, error: new Error("fk") };
    await expect(slaTargetsService.remove("t1")).rejects.toThrow("fk");
  });
});
