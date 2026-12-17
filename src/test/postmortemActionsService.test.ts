import { beforeEach, describe, expect, it, vi } from "vitest";
import { postmortemActionsService } from "@/services/postmortemActionsService";

const db = vi.hoisted(() => {
  const state: any = { resp: { data: null, error: null }, calls: [] as any[] };
  const builder = (tabela: string) => {
    const b: any = { then: (ok: any, err: any) => Promise.resolve(state.resp).then(ok, err) };
    for (const op of ["insert", "update", "delete", "eq"]) {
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

describe("postmortemActionsService", () => {
  it("create aplica título e prioridade padrão", async () => {
    await postmortemActionsService.create("pm1");

    expect(db.tabela("postmortem_actions")[0].args[0]).toEqual({
      postmortem_id: "pm1", title: "Nova ação", priority: "medium",
    });
  });

  it("create permite sobrescrever os padrões", async () => {
    await postmortemActionsService.create("pm1", { title: "Revisar alarme", priority: "high" });

    expect(db.tabela("postmortem_actions")[0].args[0]).toEqual({
      postmortem_id: "pm1", title: "Revisar alarme", priority: "high",
    });
  });

  it("create propaga erro", async () => {
    db.state.resp = { data: null, error: new Error("pm inexistente") };
    await expect(postmortemActionsService.create("pm1")).rejects.toThrow("pm inexistente");
  });

  it("update filtra pelo id", async () => {
    await expect(postmortemActionsService.update("a1", { done: true } as any)).resolves.toBeUndefined();
    const c = db.tabela("postmortem_actions");
    expect(c.find((x: any) => x.op === "update").args[0]).toEqual({ done: true });
    expect(c.find((x: any) => x.op === "eq").args).toEqual(["id", "a1"]);
  });

  it("update propaga erro", async () => {
    db.state.resp = { data: null, error: new Error("rls") };
    await expect(postmortemActionsService.update("a1", {} as any)).rejects.toThrow("rls");
  });

  it("remove filtra pelo id e propaga erro", async () => {
    await expect(postmortemActionsService.remove("a1")).resolves.toBeUndefined();
    expect(db.tabela("postmortem_actions").find((x: any) => x.op === "eq").args).toEqual(["id", "a1"]);

    db.state.resp = { data: null, error: new Error("fk") };
    await expect(postmortemActionsService.remove("a1")).rejects.toThrow("fk");
  });
});
