/* eslint-disable @typescript-eslint/no-explicit-any -- dublê do cliente Supabase: os operadores do builder são encadeados dinamicamente */
import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => {
  const state: any = { chamadas: [] as string[], filas: new Map<string, any[]>() };
  const proxima = (t: string) => state.filas.get(t)?.shift() ?? { data: null, error: null };
  const builder = (tabela: string) => {
    const b: any = {};
    for (const op of ["select", "eq", "in", "or", "order", "limit"]) {
      b[op] = (...a: any[]) => { state.chamadas.push(`${tabela}.${op}`); return b; };
    }
    b.maybeSingle = async () => { state.chamadas.push(`${tabela}.maybeSingle`); return proxima(tabela); };
    b.single = async () => { state.chamadas.push(`${tabela}.single`); return proxima(tabela); };
    b.then = (ok: any, err: any) => Promise.resolve(proxima(tabela)).then(ok, err);
    return b;
  };
  return {
    state,
    from: (t: string) => builder(t),
    ler: (t: string, ...rs: any[]) => state.filas.set(t, rs),
    chamadas: () => state.chamadas,
  };
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: db.from } }));
vi.mock("@/services/highPotentialService", () => ({
  highPotentialService: { identifyHighPotentials: vi.fn(async () => []) },
}));

const { successionService } = await import("@/services/successionService");

describe("successionService.findSuccessorCandidates com posicao inexistente (etapa 36)", () => {
  beforeEach(() => { db.chamadas().length = 0; });

  it("devolve lista vazia sem pedir linha unica obrigatoria ao PostgREST", async () => {
    db.ler("positions", { data: null, error: null });

    const r = await successionService.findSuccessorCandidates("posicao-apagada");

    expect(r).toEqual([]);
    expect(db.chamadas()).toContain("positions.maybeSingle");
    expect(db.chamadas()).not.toContain("positions.single");
  });
});
