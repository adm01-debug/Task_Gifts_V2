import { describe, it, expect, beforeEach, vi } from "vitest";

const h = vi.hoisted(() => {
  const state: any = { rows: new Map(), error: null, filters: [] };
  const builder = (table: string) => {
    const b: any = {
      select() { return b; },
      eq(col: string, val: unknown) { state.filters.push({ table, col, val }); return b; },
      order() { return b; },
      limit() { return b; },
      maybeSingle() { return Promise.resolve({ data: (state.rows.get(table) ?? [])[0] ?? null, error: state.error }); },
      then(onFulfilled: any) {
        return Promise.resolve({ data: state.rows.get(table) ?? [], error: state.error }).then(onFulfilled);
      },
    };
    return b;
  };
  return { state, builder };
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: (t: string) => h.builder(t) } }));

const respostas = (p: number, pas: number, d: number) => [
  ...Array.from({ length: p }, () => ({ score: 10, category: "promoter" })),
  ...Array.from({ length: pas }, () => ({ score: 8, category: "passive" })),
  ...Array.from({ length: d }, () => ({ score: 3, category: "detractor" })),
];

describe("enpsService.getSurveyStats", () => {
  let svc: any;
  beforeEach(async () => {
    h.state.rows.clear();
    h.state.error = null;
    svc = (await import("@/services/enpsService")).enpsService;
  });

  it("sem respostas o resultado é zero, sem divisão por zero", async () => {
    const r = await svc.getSurveyStats("s1");

    expect(r).toEqual({
      promoters: 0,
      passives: 0,
      detractors: 0,
      total: 0,
      score: 0,
      promoterPercent: 0,
      passivePercent: 0,
      detractorPercent: 0,
    });
  });

  it("10 promotores e 10 detratores dão nota zero", async () => {
    h.state.rows.set("enps_responses", respostas(10, 0, 10));

    const r = await svc.getSurveyStats("s1");

    expect(r.total).toBe(20);
    expect(r.score).toBe(0);
  });

  it("só promotores dão 100", async () => {
    h.state.rows.set("enps_responses", respostas(5, 0, 0));

    const r = await svc.getSurveyStats("s1");

    expect(r.score).toBe(100);
    expect(r.promoterPercent).toBe(100);
  });

  it("só detratores dão -100", async () => {
    h.state.rows.set("enps_responses", respostas(0, 0, 4));

    const r = await svc.getSurveyStats("s1");

    expect(r.score).toBe(-100);
    expect(r.detractorPercent).toBe(100);
  });

  it("neutros não movem a nota, mas contam no total e no percentual", async () => {
    h.state.rows.set("enps_responses", respostas(6, 4, 2));

    const r = await svc.getSurveyStats("s1");

    // (6 - 2) / 12 = 33,3% -> 33
    expect(r.score).toBe(33);
    expect(r.total).toBe(12);
    expect(r.passivePercent).toBe(33);
  });

  it("arredonda a nota para o inteiro mais próximo", async () => {
    h.state.rows.set("enps_responses", respostas(2, 0, 1));

    const r = await svc.getSurveyStats("s1");

    // (2 - 1) / 3 = 33,3
    expect(r.score).toBe(33);
  });

  it("erro do banco propaga", async () => {
    h.state.error = { message: "sem acesso" };
    await expect(svc.getSurveyStats("s1")).rejects.toBeTruthy();
  });
});

describe("enpsService.hasResponded", () => {
  let svc: any;
  beforeEach(async () => {
    h.state.rows.clear();
    h.state.filters.length = 0;
    h.state.error = null;
    svc = (await import("@/services/enpsService")).enpsService;
  });

  it("falso quando a pessoa ainda não respondeu", async () => {
    await expect(svc.hasResponded("s1", "u1")).resolves.toBe(false);
  });

  it("verdadeiro quando já existe resposta da pessoa", async () => {
    h.state.rows.set("enps_responses", [{ id: "r1" }]);
    await expect(svc.hasResponded("s1", "u1")).resolves.toBe(true);
    expect(h.state.filters).toEqual([
      { table: "enps_responses", col: "survey_id", val: "s1" },
      { table: "enps_responses", col: "user_id", val: "u1" },
    ]);
  });
});
