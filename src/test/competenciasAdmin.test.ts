import { beforeEach, describe, expect, it, vi } from "vitest";
import { developmentPlanService } from "@/services/developmentPlanService";

type Resposta = { data?: unknown; error?: unknown };
type Chamada = { op: string; args: unknown[]; tabela: string };

const h = vi.hoisted(() => {
  const estado = {
    filas: new Map<string, Resposta[]>(),
    calls: [] as Chamada[],
  };
  const proxima = (t: string): Resposta => {
    const f = estado.filas.get(t);
    if (f && f.length > 0) return f.shift() as Resposta;
    return { data: null, error: null };
  };
  const builder = (t: string) => {
    const b: Record<string, unknown> = {
      then: (ok: (v: Resposta) => unknown, err: (e: unknown) => unknown) =>
        Promise.resolve(proxima(t)).then(ok, err),
    };
    for (const op of ["select", "eq", "or", "order", "limit", "insert", "update", "delete"]) {
      b[op] = (...a: unknown[]) => {
        estado.calls.push({ op, args: a, tabela: t });
        return b;
      };
    }
    b.single = async () => proxima(t);
    b.maybeSingle = async () => proxima(t);
    return b;
  };
  return {
    estado,
    from: (t: string) => builder(t),
    ler: (t: string, ...rs: Resposta[]) => estado.filas.set(t, rs),
    tabela: (t: string) => estado.calls.filter((c) => c.tabela === t),
    ops: (t: string, op: string) => estado.calls.filter((c) => c.tabela === t && c.op === op),
  };
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: h.from } }));

beforeEach(() => {
  h.estado.filas.clear();
  h.estado.calls.length = 0;
});

describe("developmentPlanService — administração de competências", () => {
  it("lista para o admin sem filtrar is_active (inclui as desativadas)", async () => {
    h.ler("competencies", { data: [{ id: "c1" }, { id: "c2" }], error: null });

    const r = await developmentPlanService.getCompetenciesForAdmin();

    const c = h.tabela("competencies");
    expect(c.some((x) => x.op === "eq" && x.args[0] === "is_active")).toBe(false);
    expect(c.find((x) => x.op === "order")?.args).toEqual(["name"]);
    expect(r).toHaveLength(2);
  });

  it("erro na lista do admin propaga", async () => {
    h.ler("competencies", { data: null, error: { message: "x" } });

    await expect(developmentPlanService.getCompetenciesForAdmin()).rejects.toEqual({ message: "x" });
  });

  it("atualiza pela chave primária", async () => {
    h.ler("competencies", { data: { id: "c1", name: "Foco" }, error: null });

    const r = await developmentPlanService.updateCompetency("c1", { name: "Foco", is_active: false });

    expect(h.ops("competencies", "update")[0].args[0]).toEqual({ name: "Foco", is_active: false });
    expect(h.ops("competencies", "eq")[0].args).toEqual(["id", "c1"]);
    expect(r).toMatchObject({ id: "c1" });
  });

  it("erro no update propaga", async () => {
    h.ler("competencies", { data: null, error: { message: "x" } });

    await expect(developmentPlanService.updateCompetency("c1", { is_active: true })).rejects.toEqual({
      message: "x",
    });
  });

  it("exclui pela chave primária", async () => {
    h.ler("competencies", { error: null });

    await developmentPlanService.deleteCompetency("c1");

    expect(h.ops("competencies", "delete")).toHaveLength(1);
    expect(h.ops("competencies", "eq")[0].args).toEqual(["id", "c1"]);
  });

  it("erro ao excluir propaga", async () => {
    h.ler("competencies", { error: { message: "em uso" } });

    await expect(developmentPlanService.deleteCompetency("c1")).rejects.toEqual({ message: "em uso" });
  });

  it("o plano traz o nome da competência de cada ação (join)", async () => {
    h.ler("development_plans", { data: { id: "p1" }, error: null });
    h.ler("development_plan_actions", {
      data: [{ id: "a1", competency_id: "c1", competencies: { name: "Foco", category: "Comportamental" } }],
      error: null,
    });

    const plano = await developmentPlanService.getPlan("p1");

    const select = h.ops("development_plan_actions", "select")[0].args[0];
    expect(select).toContain("competencies(name, category)");
    expect(plano.actions?.[0].competencies?.name).toBe("Foco");
  });
});
