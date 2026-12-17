import { beforeEach, describe, expect, it, vi } from "vitest";
import { pdiService } from "@/services/pdiService";

const h = vi.hoisted(() => {
  const state: any = { filas: new Map<string, any[]>(), calls: [] as any[], logs: [] as any[] };
  const proxima = (t: string) => {
    const f = state.filas.get(t);
    if (f && f.length > 0) return f.shift();
    return { data: null, error: null };
  };
  const builder = (t: string) => {
    const b: any = { then: (ok: any, err: any) => Promise.resolve(proxima(t)).then(ok, err) };
    for (const op of ["select", "eq", "in", "lt", "order", "limit", "insert", "delete"]) {
      b[op] = (...a: any[]) => { state.calls.push({ op, args: a, tabela: t }); return b; };
    }
    b.single = async () => proxima(t);
    b.maybeSingle = async () => proxima(t);
    return b;
  };
  return {
    state,
    from: (t: string) => builder(t),
    log: (...a: any[]) => state.logs.push(a),
    ler: (t: string, ...rs: any[]) => state.filas.set(t, rs),
    tabela: (t: string) => state.calls.filter((c: any) => c.tabela === t),
  };
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: h.from } }));
vi.mock("@/services/loggingService", () => ({
  logger: { error: (...a: any[]) => h.log(...a), warn: vi.fn(), info: vi.fn() },
}));

beforeEach(() => {
  h.state.filas.clear();
  h.state.calls.length = 0;
  h.state.logs.length = 0;
});

describe("pdiService — modelos", () => {
  it("lista apenas modelos ativos, em ordem alfabética", async () => {
    h.ler("pdi_templates", { data: [{ id: "t1" }], error: null });

    await pdiService.getTemplates();

    const c = h.tabela("pdi_templates");
    expect(c.find((x: any) => x.op === "eq").args).toEqual(["is_active", true]);
    expect(c.find((x: any) => x.op === "order").args).toEqual(["name"]);
  });

  it("filtra por categoria quando informada", async () => {
    h.ler("pdi_templates", { data: [], error: null });

    await pdiService.getTemplates("lideranca");

    const eqs = h.tabela("pdi_templates").filter((x: any) => x.op === "eq").map((x: any) => x.args);
    expect(eqs).toEqual([["is_active", true], ["category", "lideranca"]]);
  });

  it("lista vazia vira []", async () => {
    h.ler("pdi_templates", { data: null, error: null });

    await expect(pdiService.getTemplates()).resolves.toEqual([]);
  });

  it("erro ao listar propaga e registra", async () => {
    h.ler("pdi_templates", { data: null, error: { message: "rls" } });

    await expect(pdiService.getTemplates()).rejects.toEqual({ message: "rls" });
    expect(h.state.logs[0][0]).toBe("Failed to fetch templates");
  });

  it("busca modelo por id", async () => {
    h.ler("pdi_templates", { data: { id: "t1", name: "Liderança" }, error: null });

    const r = await pdiService.getTemplateById("t1");

    expect(h.tabela("pdi_templates").find((x: any) => x.op === "eq").args).toEqual(["id", "t1"]);
    expect(r?.name).toBe("Liderança");
  });

  it("erro ao buscar modelo devolve null em vez de lançar", async () => {
    h.ler("pdi_templates", { data: null, error: { message: "x" } });

    await expect(pdiService.getTemplateById("t1")).resolves.toBeNull();
  });

  it("cria modelo e devolve o registro gravado", async () => {
    h.ler("pdi_templates", { data: { id: "t2", name: "Novo" }, error: null });

    const r = await pdiService.createTemplate({ name: "Novo" } as any);

    expect(h.tabela("pdi_templates").find((x: any) => x.op === "insert").args[0]).toEqual({ name: "Novo" });
    expect(r.id).toBe("t2");
  });

  it("criação sem retorno gera erro em português", async () => {
    h.ler("pdi_templates", { data: null, error: null });

    await expect(pdiService.createTemplate({ name: "x" } as any)).rejects.toThrow("Não foi possível criar o modelo.");
  });
});

describe("pdiService — mentores", () => {
  it("lista mentores do plano", async () => {
    h.ler("pdi_mentors", { data: [{ id: "m1" }], error: null });

    const r = await pdiService.getMentors("p1");

    expect(h.tabela("pdi_mentors").find((x: any) => x.op === "eq").args).toEqual(["plan_id", "p1"]);
    expect(r).toHaveLength(1);
  });

  it("adiciona mentor", async () => {
    h.ler("pdi_mentors", { data: { id: "m1", role: "mentor" }, error: null });

    const r = await pdiService.addMentor({ plan_id: "p1", mentor_id: "u2", role: "mentor", status: "active" } as any);

    expect(h.tabela("pdi_mentors").find((x: any) => x.op === "insert").args[0]).toMatchObject({ mentor_id: "u2" });
    expect(r.id).toBe("m1");
  });

  it("adição sem retorno gera erro em português", async () => {
    h.ler("pdi_mentors", { data: null, error: null });

    await expect(pdiService.addMentor({} as any)).rejects.toThrow("Não foi possível adicionar o mentor.");
  });

  it("remove mentor pelo id", async () => {
    h.ler("pdi_mentors", { error: null });

    await pdiService.removeMentor("m1");

    expect(h.tabela("pdi_mentors").find((x: any) => x.op === "delete")).toBeTruthy();
    expect(h.tabela("pdi_mentors").find((x: any) => x.op === "eq").args).toEqual(["id", "m1"]);
  });

  it("erro ao remover propaga", async () => {
    h.ler("pdi_mentors", { error: { message: "x" } });

    await expect(pdiService.removeMentor("m1")).rejects.toEqual({ message: "x" });
  });
});

describe("pdiService — check-ins", () => {
  it("lista check-ins do mais recente para o mais antigo", async () => {
    h.ler("pdi_checkins", { data: [{ id: "c1" }], error: null });

    await pdiService.getCheckins("p1");

    const c = h.tabela("pdi_checkins");
    expect(c.find((x: any) => x.op === "eq").args).toEqual(["plan_id", "p1"]);
    expect(c.find((x: any) => x.op === "order").args).toEqual(["checkin_date", { ascending: false }]);
  });

  it("cria check-in", async () => {
    h.ler("pdi_checkins", { data: { id: "c1" }, error: null });

    const r = await pdiService.createCheckin({ plan_id: "p1", created_by: "u1" } as any);

    expect(r.id).toBe("c1");
  });

  it("criação sem retorno gera erro em português", async () => {
    h.ler("pdi_checkins", { data: null, error: null });

    await expect(pdiService.createCheckin({} as any)).rejects.toThrow("Não foi possível criar o check-in.");
  });
});

describe("pdiService — alertas", () => {
  it("planos ativos consideram active e in_progress, ordenados por prazo", async () => {
    h.ler("development_plans", { data: [{ id: "p1" }], error: null });

    await pdiService.getActivePlansForAlerts();

    const c = h.tabela("development_plans");
    expect(c.find((x: any) => x.op === "in").args).toEqual(["status", ["active", "in_progress"]]);
    expect(c.find((x: any) => x.op === "order").args).toEqual(["target_date", { ascending: true }]);
  });

  it("ações atrasadas são pendentes com prazo vencido, limitadas a 20", async () => {
    h.ler("development_plan_actions", { data: [{ id: "a1" }], error: null });

    await pdiService.getOverdueActions("2026-12-01T00:00:00Z");

    const c = h.tabela("development_plan_actions");
    expect(c.find((x: any) => x.op === "in").args).toEqual(["status", ["pending", "in_progress"]]);
    expect(c.find((x: any) => x.op === "lt").args).toEqual(["due_date", "2026-12-01T00:00:00Z"]);
    expect(c.find((x: any) => x.op === "limit").args).toEqual([20]);
  });

  it("lista de planos vazia não consulta o banco", async () => {
    await expect(pdiService.getPlanOwners([])).resolves.toEqual([]);
    expect(h.tabela("development_plans")).toHaveLength(0);
  });

  it("donos dos planos são consultados pelos ids", async () => {
    h.ler("development_plans", { data: [{ id: "p1", user_id: "u1" }], error: null });

    const r = await pdiService.getPlanOwners(["p1", "p2"]);

    expect(h.tabela("development_plans").find((x: any) => x.op === "in").args).toEqual(["id", ["p1", "p2"]]);
    expect(r).toHaveLength(1);
  });

  it("erro nos alertas propaga", async () => {
    h.ler("development_plans", { data: null, error: { message: "x" } });

    await expect(pdiService.getActivePlansForAlerts()).rejects.toEqual({ message: "x" });
  });
});

describe("pdiService.applyTemplate", () => {
  it("copia as ações do modelo para o plano como pendentes", async () => {
    h.ler("pdi_templates", {
      data: {
        id: "t1",
        actions_template: [
          { title: "Curso", description: "Excel", action_type: "learning", priority: "high" },
          { title: "Projeto", action_type: "project", priority: "low" },
        ],
      },
      error: null,
    }, { error: null });

    await pdiService.applyTemplate("p1", "t1");

    const linhas = h.tabela("development_plan_actions").find((x: any) => x.op === "insert").args[0];
    expect(linhas).toHaveLength(2);
    expect(linhas[0]).toMatchObject({ plan_id: "p1", title: "Curso", status: "pending", progress_percent: 0 });
    expect(linhas[1]).toMatchObject({ plan_id: "p1", title: "Projeto", priority: "low" });
  });

  it("modelo inexistente gera erro", async () => {
    h.ler("pdi_templates", { data: null, error: null });

    await expect(pdiService.applyTemplate("p1", "t1")).rejects.toThrow("Template não encontrado.");
    expect(h.tabela("development_plan_actions")).toHaveLength(0);
  });

  it("erro ao gravar as ações propaga", async () => {
    h.ler("pdi_templates", { data: { actions_template: [{ title: "A", action_type: "learning", priority: "low" }] }, error: null });
    h.ler("development_plan_actions", { error: { message: "x" } });

    await expect(pdiService.applyTemplate("p1", "t1")).rejects.toEqual({ message: "x" });
  });
});
