import { describe, it, expect, beforeEach, vi } from "vitest";

const h = vi.hoisted(() => {
  const state: any = { inserted: [], planResult: { id: "p1" }, planError: null, actionsError: null };
  const builder = (table: string) => {
    const b: any = {
      insert(row: any) { state.inserted.push({ table, row }); b.__table = table; return b; },
      select() { return b; },
      single() {
        return Promise.resolve({ data: state.planResult, error: state.planError });
      },
      then(onFulfilled: any) {
        const err = b.__table === "development_plan_actions" ? state.actionsError : null;
        return Promise.resolve({ data: null, error: err }).then(onFulfilled);
      },
    };
    return b;
  };
  return { state, builder };
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: (t: string) => h.builder(t) } }));

describe("pdiGeneratorService.generatePDIFromNineBox", () => {
  let svc: typeof import("@/services/pdiGeneratorService").pdiGeneratorService;
  beforeEach(async () => {
    h.state.inserted.length = 0;
    h.state.planResult = { id: "p1" };
    h.state.planError = null;
    h.state.actionsError = null;
    svc = (await import("@/services/pdiGeneratorService")).pdiGeneratorService;
  });

  it("gera plano com as ações do quadrante", async () => {
    const plano = await svc.generatePDIFromNineBox("u1", 9, "eval1", "gestor1");

    expect(plano).toEqual({ id: "p1" });
    const planoInserido = h.state.inserted[0].row;
    expect(planoInserido).toMatchObject({ user_id: "u1", created_by: "gestor1", linked_nine_box_id: "eval1", status: "active" });
    expect(planoInserido.title).toBe("Plano de retenção e sucessão");

    const acoes = h.state.inserted[1].row;
    expect(h.state.inserted[1].table).toBe("development_plan_actions");
    expect(acoes).toHaveLength(5);
    expect(acoes.every((a: any) => a.plan_id === "p1" && a.status === "pending")).toBe(true);
  });

  it("cita o quadrante e as áreas de desenvolvimento no texto do plano", async () => {
    await svc.generatePDIFromNineBox("u1", 1, "eval1", "gestor1", ["Comunicação", "Prazos"]);

    const descricao = h.state.inserted[0].row.description;
    expect(descricao).toContain("Iceberg");
    expect(descricao).toContain("Comunicação, Prazos");
  });

  it("não cita áreas quando nenhuma é informada", async () => {
    await svc.generatePDIFromNineBox("u1", 5, "eval1", "gestor1");

    expect(h.state.inserted[0].row.description).not.toContain("Áreas de desenvolvimento");
  });

  it("recusa posição fora do 9-Box sem gravar nada", async () => {
    await expect(svc.generatePDIFromNineBox("u1", 12, "e", "g")).rejects.toThrow(/inválida/i);
    expect(h.state.inserted).toHaveLength(0);
  });

  it("propaga falha ao criar o plano e não cria ações soltas", async () => {
    h.state.planError = { message: "sem permissão" };

    await expect(svc.generatePDIFromNineBox("u1", 5, "e", "g")).rejects.toBeTruthy();
    expect(h.state.inserted.map((i: any) => i.table)).toEqual(["development_plans"]);
  });

  it("propaga falha ao criar as ações", async () => {
    h.state.actionsError = { message: "constraint" };

    await expect(svc.generatePDIFromNineBox("u1", 5, "e", "g")).rejects.toBeTruthy();
  });

  it("prévia do quadrante existe para todos os 9 e não para fora da faixa", () => {
    for (let i = 1; i <= 9; i += 1) {
      expect(svc.getTemplatePreview(i)?.actions.length).toBeGreaterThan(0);
    }
    expect(svc.getTemplatePreview(0)).toBeNull();
    expect(svc.getTemplatePreview(10)).toBeNull();
  });
});
