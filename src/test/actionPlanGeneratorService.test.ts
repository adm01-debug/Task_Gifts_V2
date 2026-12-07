import { beforeEach, describe, expect, it, vi } from "vitest";
import { actionPlanGeneratorService } from "@/services/actionPlanGeneratorService";

const db = vi.hoisted(() => {
  const state: any = { resp: { data: null, error: null }, calls: [] as any[] };
  return {
    state,
    rpc: (nome: string, args: any) => { state.calls.push({ nome, args }); return Promise.resolve(state.resp); },
  };
});

const espiao = vi.hoisted(() => ({ error: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: db.rpc } }));
vi.mock("@/services/loggingService", () => ({ logger: { error: espiao.error } }));

beforeEach(() => {
  db.state.calls.length = 0;
  db.state.resp = { data: null, error: null };
  espiao.error.mockReset();
});

describe("actionPlanGeneratorService", () => {
  it("envia os parâmetros e devolve o id do plano", async () => {
    db.state.resp = { data: "plan-1", error: null };

    const id = await actionPlanGeneratorService.generateFromFactor({ factorKey: "feedback_lider" });

    expect(id).toBe("plan-1");
    expect(db.state.calls[0]).toEqual({
      nome: "generate_action_plan_from_factor",
      args: { p_factor_key: "feedback_lider", p_department_id: undefined, p_days: 90 },
    });
  });

  it("encaminha departamento e janela informados", async () => {
    db.state.resp = { data: "plan-2", error: null };

    await actionPlanGeneratorService.generateFromFactor({ factorKey: "f", departmentId: "dep1", days: 30 });

    expect(db.state.calls[0].args).toEqual({ p_factor_key: "f", p_department_id: "dep1", p_days: 30 });
  });

  it("recusa fator vazio sem chamar a RPC", async () => {
    await expect(actionPlanGeneratorService.generateFromFactor({ factorKey: "   " }))
      .rejects.toThrow("Fator de engajamento inválido.");
    expect(db.state.calls).toHaveLength(0);
  });

  it("propaga e registra erro da RPC", async () => {
    db.state.resp = { data: null, error: new Error("apenas gestores") };

    await expect(actionPlanGeneratorService.generateFromFactor({ factorKey: "f" }))
      .rejects.toThrow("apenas gestores");
    expect(espiao.error).toHaveBeenCalled();
  });

  it("falha quando a RPC não devolve id", async () => {
    db.state.resp = { data: "", error: null };
    await expect(actionPlanGeneratorService.generateFromFactor({ factorKey: "f" }))
      .rejects.toThrow("não pôde ser criado");

    db.state.resp = { data: null, error: null };
    await expect(actionPlanGeneratorService.generateFromFactor({ factorKey: "f" }))
      .rejects.toThrow("não pôde ser criado");
  });
});
