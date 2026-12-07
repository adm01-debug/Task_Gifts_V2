import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  ACTION_TYPES, PRIORITY_COLORS, developmentPlanService,
} from "@/services/developmentPlanService";

const h = vi.hoisted(() => {
  const state: any = { filas: new Map<string, any[]>(), calls: [] as any[] };
  const proxima = (t: string) => {
    const f = state.filas.get(t);
    if (f && f.length > 0) return f.shift();
    return { data: null, error: null };
  };
  const builder = (t: string) => {
    const b: any = { then: (ok: any, err: any) => Promise.resolve(proxima(t)).then(ok, err) };
    for (const op of ["select", "eq", "or", "order", "limit", "insert", "update", "delete"]) {
      b[op] = (...a: any[]) => { state.calls.push({ op, args: a, tabela: t }); return b; };
    }
    b.single = async () => proxima(t);
    b.maybeSingle = async () => proxima(t);
    return b;
  };
  return {
    state,
    from: (t: string) => builder(t),
    ler: (t: string, ...rs: any[]) => state.filas.set(t, rs),
    tabela: (t: string) => state.calls.filter((c: any) => c.tabela === t),
    ops: (t: string, op: string) => state.calls.filter((c: any) => c.tabela === t && c.op === op),
  };
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: h.from } }));

beforeEach(() => {
  h.state.filas.clear();
  h.state.calls.length = 0;
});

describe("constantes de exibição", () => {
  it("os 7 tipos de ação têm rótulo e ícone", () => {
    expect(Object.keys(ACTION_TYPES)).toHaveLength(7);
    Object.values(ACTION_TYPES).forEach((v) => {
      expect(v.label.length).toBeGreaterThan(0);
      expect(v.icon.length).toBeGreaterThan(0);
    });
  });

  it("as 4 prioridades têm cor", () => {
    expect(Object.keys(PRIORITY_COLORS)).toEqual(["low", "medium", "high", "critical"]);
    expect(PRIORITY_COLORS.critical).toContain("destructive");
  });
});

describe("developmentPlanService — planos", () => {
  it("lista todos os planos, mais recentes primeiro", async () => {
    h.ler("development_plans", { data: [{ id: "p1" }], error: null });

    const r = await developmentPlanService.getPlans();

    const c = h.tabela("development_plans");
    expect(c.find((x: any) => x.op === "order").args).toEqual(["created_at", { ascending: false }]);
    expect(c.some((x: any) => x.op === "eq")).toBe(false);
    expect(r).toHaveLength(1);
  });

  it("filtra por usuário e status quando informados", async () => {
    h.ler("development_plans", { data: [], error: null });

    await developmentPlanService.getPlans("u1", "active");

    const eqs = h.ops("development_plans", "eq").map((x: any) => x.args);
    expect(eqs).toEqual([["user_id", "u1"], ["status", "active"]]);
  });

  it("erro ao listar propaga", async () => {
    h.ler("development_plans", { data: null, error: { message: "rls" } });

    await expect(developmentPlanService.getPlans()).rejects.toEqual({ message: "rls" });
  });

  it("busca um plano e junta as ações em ordem cronológica", async () => {
    h.ler("development_plans", { data: { id: "p1", title: "PDI" }, error: null });
    h.ler("development_plan_actions", { data: [{ id: "a1" }] });

    const r = await developmentPlanService.getPlan("p1");

    expect(h.ops("development_plans", "eq")[0].args).toEqual(["id", "p1"]);
    expect(h.ops("development_plan_actions", "eq")[0].args).toEqual(["plan_id", "p1"]);
    expect(h.ops("development_plan_actions", "order")[0].args).toEqual(["created_at"]);
    expect(r).toMatchObject({ id: "p1", actions: [{ id: "a1" }] });
  });

  it("plano sem ações devolve lista vazia", async () => {
    h.ler("development_plans", { data: { id: "p1" }, error: null });
    h.ler("development_plan_actions", { data: null });

    const r = await developmentPlanService.getPlan("p1");

    expect(r?.actions).toEqual([]);
  });

  it("erro ao buscar plano propaga antes de consultar ações", async () => {
    h.ler("development_plans", { data: null, error: { message: "x" } });

    await expect(developmentPlanService.getPlan("p1")).rejects.toEqual({ message: "x" });
    expect(h.tabela("development_plan_actions")).toHaveLength(0);
  });

  it("cria plano", async () => {
    h.ler("development_plans", { data: { id: "p1" }, error: null });

    const r = await developmentPlanService.createPlan({ user_id: "u1", created_by: "m1", title: "PDI" });

    expect(h.ops("development_plans", "insert")[0].args[0]).toMatchObject({ title: "PDI" });
    expect(r).toMatchObject({ id: "p1" });
  });

  it("atualiza plano descartando as relações e carimbando updated_at", async () => {
    h.ler("development_plans", { data: { id: "p1" }, error: null });

    await developmentPlanService.updatePlan("p1", { title: "Novo", profiles: { display_name: "x" } as any });

    const payload = h.ops("development_plans", "update")[0].args[0];
    expect(payload.title).toBe("Novo");
    expect(payload).not.toHaveProperty("profiles");
    expect(Number.isNaN(Date.parse(payload.updated_at))).toBe(false);
  });

  it("atualiza plano descartando as ações", async () => {
    h.ler("development_plans", { data: { id: "p1" }, error: null });

    await developmentPlanService.updatePlan("p1", { title: "Novo", actions: [{ id: "a1" } as any] });

    expect(h.ops("development_plans", "update")[0].args[0]).not.toHaveProperty("actions");
  });

  it("erro ao atualizar plano propaga", async () => {
    h.ler("development_plans", { data: null, error: { message: "x" } });

    await expect(developmentPlanService.updatePlan("p1", { title: "x" })).rejects.toEqual({ message: "x" });
  });

  it("exclui plano", async () => {
    h.ler("development_plans", { error: null });

    await developmentPlanService.deletePlan("p1");

    expect(h.ops("development_plans", "delete")).toHaveLength(1);
    expect(h.ops("development_plans", "eq")[0].args).toEqual(["id", "p1"]);
  });

  it("erro ao excluir propaga", async () => {
    h.ler("development_plans", { error: { message: "x" } });

    await expect(developmentPlanService.deletePlan("p1")).rejects.toEqual({ message: "x" });
  });
});

describe("developmentPlanService — ações", () => {
  it("cria ação", async () => {
    h.ler("development_plan_actions", { data: { id: "a1" }, error: null });

    const r = await developmentPlanService.createAction({ plan_id: "p1", title: "Curso" });

    expect(h.ops("development_plan_actions", "insert")[0].args[0]).toMatchObject({ title: "Curso" });
    expect(r).toMatchObject({ id: "a1" });
  });

  it("concluir a ação carimba a data e marca 100%", async () => {
    h.ler("development_plan_actions", { data: { id: "a1" }, error: null });

    await developmentPlanService.updateAction("a1", { status: "completed" });

    const payload = h.ops("development_plan_actions", "update")[0].args[0];
    expect(payload.progress_percent).toBe(100);
    expect(Number.isNaN(Date.parse(payload.completed_at))).toBe(false);
  });

  it("concluir com data informada respeita a data", async () => {
    h.ler("development_plan_actions", { data: { id: "a1" }, error: null });

    await developmentPlanService.updateAction("a1", { status: "completed", completed_at: "2026-01-05T10:00:00Z" });

    expect(h.ops("development_plan_actions", "update")[0].args[0].completed_at).toBe("2026-01-05T10:00:00Z");
  });

  it("progresso parcial não mexe em conclusão nem percentual", async () => {
    h.ler("development_plan_actions", { data: { id: "a1" }, error: null });

    await developmentPlanService.updateAction("a1", { progress_percent: 40 });

    const payload = h.ops("development_plan_actions", "update")[0].args[0];
    expect(payload.progress_percent).toBe(40);
    expect(payload).not.toHaveProperty("completed_at");
  });

  it("atualização descarta a relação de competência", async () => {
    h.ler("development_plan_actions", { data: { id: "a1" }, error: null });

    await developmentPlanService.updateAction("a1", { title: "x", competencies: { name: "c", category: "d" } });

    expect(h.ops("development_plan_actions", "update")[0].args[0]).not.toHaveProperty("competencies");
  });

  it("erro ao atualizar ação propaga", async () => {
    h.ler("development_plan_actions", { data: null, error: { message: "x" } });

    await expect(developmentPlanService.updateAction("a1", { title: "x" })).rejects.toEqual({ message: "x" });
  });

  it("exclui ação", async () => {
    h.ler("development_plan_actions", { error: null });

    await developmentPlanService.deleteAction("a1");

    expect(h.ops("development_plan_actions", "delete")).toHaveLength(1);
    expect(h.ops("development_plan_actions", "eq")[0].args).toEqual(["id", "a1"]);
  });
});

describe("developmentPlanService — competências", () => {
  it("lista só competências ativas, em ordem alfabética", async () => {
    h.ler("competencies", { data: [{ id: "c1" }], error: null });

    const r = await developmentPlanService.getCompetencies();

    const c = h.tabela("competencies");
    expect(c.find((x: any) => x.op === "eq").args).toEqual(["is_active", true]);
    expect(c.find((x: any) => x.op === "order").args).toEqual(["name"]);
    expect(c.some((x: any) => x.op === "or")).toBe(false);
    expect(r).toHaveLength(1);
  });

  it("com departamento inclui as competências gerais (sem departamento)", async () => {
    h.ler("competencies", { data: [], error: null });

    await developmentPlanService.getCompetencies("d1");

    expect(h.ops("competencies", "or")[0].args).toEqual(["department_id.eq.d1,department_id.is.null"]);
  });

  it("lista vazia vira []", async () => {
    h.ler("competencies", { data: null, error: null });

    await expect(developmentPlanService.getCompetencies()).resolves.toEqual([]);
  });

  it("cria competência", async () => {
    h.ler("competencies", { data: { id: "c1" }, error: null });

    const r = await developmentPlanService.createCompetency({ name: "Comunicação" });

    expect(h.ops("competencies", "insert")[0].args[0]).toEqual({ name: "Comunicação" });
    expect(r).toMatchObject({ id: "c1" });
  });

  it("erro ao criar competência propaga", async () => {
    h.ler("competencies", { data: null, error: { message: "x" } });

    await expect(developmentPlanService.createCompetency({ name: "x" })).rejects.toEqual({ message: "x" });
  });
});
