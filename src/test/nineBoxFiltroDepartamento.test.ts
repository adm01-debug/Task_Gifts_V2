import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * `getEvaluations(departmentId)` ignorava o departamento: o gestor filtrava o
 * 9-Box por area e continuava vendo a empresa inteira.
 */

type Result = { data: unknown; error: unknown };

const db = vi.hoisted(() => {
  const state = {
    porTabela: new Map<string, Result>(),
    consultas: [] as Array<{ table: string; filters: Array<[string, unknown]>; executou: boolean }>,
  };
  return state;
});

vi.mock("@/integrations/supabase/client", () => {
  const build = (table: string) => {
    const record = { table, filters: [] as Array<[string, unknown]>, executou: false };
    db.consultas.push(record);
    const builder = {
      select: () => builder,
      eq: (col: string, value: unknown) => { record.filters.push([col, value]); return builder; },
      in: (col: string, value: unknown) => { record.filters.push([col, value]); return builder; },
      order: () => builder,
      limit: () => builder,
      single: async () => { record.executou = true; return db.porTabela.get(table) ?? { data: null, error: null }; },
      maybeSingle: async () => { record.executou = true; return db.porTabela.get(table) ?? { data: null, error: null }; },
      then: (resolve: (v: Result) => unknown, reject?: (e: unknown) => unknown) => {
        record.executou = true;
        return Promise.resolve(db.porTabela.get(table) ?? { data: null, error: null }).then(resolve, reject);
      },
    };
    return builder;
  };
  return { supabase: { from: vi.fn((t: string) => build(t)), rpc: vi.fn(async () => ({ data: null, error: null })) } };
});

const { nineBoxService } = await import("@/services/nineBoxService");

beforeEach(() => {
  db.porTabela.clear();
  db.consultas.length = 0;
});

describe("getEvaluations por departamento", () => {
  it("restringe as avaliacoes aos colaboradores do departamento", async () => {
    db.porTabela.set("team_members", { data: [{ user_id: "u1" }, { user_id: "u2" }], error: null });
    db.porTabela.set("nine_box_evaluations", { data: [{ id: "e1" }], error: null });

    const avaliacoes = await nineBoxService.getEvaluations("dep-1", "2026-Q4");

    expect(avaliacoes).toHaveLength(1);
    const consultaEquipe = db.consultas.find((c) => c.table === "team_members");
    expect(consultaEquipe?.filters).toContainEqual(["department_id", "dep-1"]);
    const consultaAvaliacoes = db.consultas.find((c) => c.table === "nine_box_evaluations");
    expect(consultaAvaliacoes?.filters).toContainEqual(["user_id", ["u1", "u2"]]);
    expect(consultaAvaliacoes?.filters).toContainEqual(["evaluation_period", "2026-Q4"]);
  });

  it("nao consulta avaliacoes quando o departamento nao tem equipe", async () => {
    db.porTabela.set("team_members", { data: [], error: null });

    const avaliacoes = await nineBoxService.getEvaluations("dep-vazio");

    expect(avaliacoes).toEqual([]);
    expect(db.consultas.some((c) => c.table === "nine_box_evaluations" && c.executou)).toBe(false);
  });
});
