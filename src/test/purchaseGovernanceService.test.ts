import { beforeEach, describe, expect, it, vi } from "vitest";
import { purchaseGovernanceService } from "@/services/purchaseGovernanceService";

const h = vi.hoisted(() => {
  const state: any = {
    filas: new Map<string, any[]>(),
    calls: [] as any[],
    rpcResp: { data: null, error: null },
    rpcCalls: [] as any[],
    edgeResp: { data: null, error: null },
    edgeCalls: [] as any[],
  };
  const proxima = (t: string) => {
    const f = state.filas.get(t);
    if (f && f.length > 0) return f.shift();
    return { data: null, error: null };
  };
  const builder = (t: string) => {
    const b: any = { then: (ok: any, err: any) => Promise.resolve(proxima(t)).then(ok, err) };
    for (const op of ["select", "eq", "in", "order"]) {
      b[op] = (...a: any[]) => { state.calls.push({ op, args: a, tabela: t }); return b; };
    }
    return b;
  };
  return {
    state,
    from: (t: string) => builder(t),
    rpc: (nome: string, args?: any) => { state.rpcCalls.push({ nome, args }); return Promise.resolve(state.rpcResp); },
    edge: (fn: string, opts: any) => { state.edgeCalls.push({ fn, opts }); return Promise.resolve(state.edgeResp); },
    ler: (t: string, ...rs: any[]) => state.filas.set(t, rs),
    tabela: (t: string) => state.calls.filter((c: any) => c.tabela === t),
  };
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: h.from, rpc: h.rpc } }));
vi.mock("@/lib/requestId", () => ({ invokeEdgeSafe: (fn: string, opts: any) => h.edge(fn, opts) }));

beforeEach(() => {
  h.state.filas.clear();
  h.state.calls.length = 0;
  h.state.rpcCalls.length = 0;
  h.state.rpcResp = { data: null, error: null };
  h.state.edgeCalls.length = 0;
  h.state.edgeResp = { data: null, error: null };
});

describe("purchaseGovernanceService — trilha", () => {
  it("ordena do mais recente e resolve os nomes dos atores", async () => {
    h.ler("purchase_approvals", { data: [{ id: "a1", purchase_id: "p1", actor_id: "u1", action: "approve", risk_snapshot: null }], error: null });
    h.ler("profiles", { data: [{ id: "u1", display_name: "Ana" }], error: null });

    const r = await purchaseGovernanceService.getTrail("p1");

    expect(r[0].actor_name).toBe("Ana");
    expect(r[0].risk_snapshot).toEqual({});
    const c = h.tabela("purchase_approvals");
    expect(c.find((x: any) => x.op === "eq").args).toEqual(["purchase_id", "p1"]);
    expect(c.find((x: any) => x.op === "order").args).toEqual(["created_at", { ascending: false }]);
  });

  it("mantém o retrato de risco quando é objeto", async () => {
    h.ler("purchase_approvals", {
      data: [{ id: "a1", actor_id: null, risk_snapshot: { score: 40, level: "medium" } }],
      error: null,
    });

    const r = await purchaseGovernanceService.getTrail("p1");

    expect(r[0].risk_snapshot).toEqual({ score: 40, level: "medium" });
    // Sem nenhum ator identificado o serviço retorna antes de resolver nomes.
    expect(r[0].actor_name).toBeUndefined();
  });

  it("lista vazia de retrato vira objeto vazio", async () => {
    h.ler("purchase_approvals", { data: [{ id: "a1", actor_id: null, risk_snapshot: [1, 2] }], error: null });

    const r = await purchaseGovernanceService.getTrail("p1");

    expect(r[0].risk_snapshot).toEqual({});
  });

  it("descarta atores nulos e não consulta perfis sem autor", async () => {
    h.ler("purchase_approvals", { data: [{ id: "a1", actor_id: null }], error: null });

    const r = await purchaseGovernanceService.getTrail("p1");

    expect(r[0].actor_name).toBeUndefined();
    expect(h.tabela("profiles")).toHaveLength(0);
  });

  it("dedupe dos atores e nome ausente vira null", async () => {
    h.ler("purchase_approvals", {
      data: [
        { id: "a1", actor_id: "u1" },
        { id: "a2", actor_id: "u1" },
        { id: "a3", actor_id: "u9" },
      ],
      error: null,
    });
    h.ler("profiles", { data: [{ id: "u1", display_name: "Ana" }], error: null });

    const r = await purchaseGovernanceService.getTrail("p1");

    expect(h.tabela("profiles").find((c: any) => c.op === "in").args).toEqual(["id", ["u1", "u9"]]);
    expect(r.map((e) => e.actor_name)).toEqual(["Ana", "Ana", null]);
  });

  it("devolve [] sem dados e propaga erro", async () => {
    await expect(purchaseGovernanceService.getTrail("p1")).resolves.toEqual([]);

    h.ler("purchase_approvals", { data: null, error: new Error("boom") });
    await expect(purchaseGovernanceService.getTrail("p1")).rejects.toThrow("boom");
  });
});

describe("purchaseGovernanceService — análise de risco", () => {
  it("envia o resgate para a análise", async () => {
    h.state.edgeResp = {
      data: { score: 20, level: "low", factors: [], summary: "ok", recommendation: "approve",
        requires_dual_approval: false, ai_available: true },
      error: null,
    };

    const r = await purchaseGovernanceService.analyzeRisk("p1");

    expect(h.state.edgeCalls[0]).toEqual({ fn: "reward-approval-review", opts: { body: { purchase_id: "p1" } } });
    expect(r.recommendation).toBe("approve");
  });

  it("erro de transporte vira exceção com a mensagem", async () => {
    h.state.edgeResp = { data: null, error: { message: "função indisponível" } };

    await expect(purchaseGovernanceService.analyzeRisk("p1")).rejects.toThrow("função indisponível");
  });

  it("resposta vazia ou não-objeto é recusada", async () => {
    h.state.edgeResp = { data: null, error: null };
    await expect(purchaseGovernanceService.analyzeRisk("p1")).rejects.toThrow("Resposta inválida do serviço de análise de risco.");

    h.state.edgeResp = { data: "texto", error: null };
    await expect(purchaseGovernanceService.analyzeRisk("p1")).rejects.toThrow("Resposta inválida do serviço de análise de risco.");
  });

  it("erro declarado no corpo é propagado", async () => {
    h.state.edgeResp = { data: { error: "resgate não encontrado" }, error: null };

    await expect(purchaseGovernanceService.analyzeRisk("p1")).rejects.toThrow("resgate não encontrado");
  });
});

describe("purchaseGovernanceService — decisão", () => {
  it("envia a ação e o motivo aparado", async () => {
    h.state.rpcResp = { data: { status: "approved", awaiting_second_approval: false }, error: null };

    const r = await purchaseGovernanceService.review("p1", "approve", "   ok   ");

    expect(h.state.rpcCalls[0]).toEqual({
      nome: "review_purchase",
      args: { p_purchase_id: "p1", p_action: "approve", p_reason: "ok" },
    });
    expect(r).toEqual({ status: "approved", awaiting_second_approval: false });
  });

  it("motivo vazio vira undefined", async () => {
    h.state.rpcResp = { data: { status: "pending" }, error: null };

    await purchaseGovernanceService.review("p1", "reject", "   ");
    await purchaseGovernanceService.review("p1", "cancel");

    expect(h.state.rpcCalls.map((c: any) => c.args.p_reason)).toEqual([undefined, undefined]);
  });

  it("sinaliza a espera pela segunda aprovação", async () => {
    h.state.rpcResp = { data: { status: "awaiting_second", awaiting_second_approval: true }, error: null };

    const r = await purchaseGovernanceService.review("p1", "approve");

    expect(r.awaiting_second_approval).toBe(true);
    expect(r.status).toBe("awaiting_second");
  });

  it("resposta sem corpo cai no estado pendente", async () => {
    const r = await purchaseGovernanceService.review("p1", "deliver");

    expect(r).toEqual({ status: "pending", awaiting_second_approval: false });
  });

  it("erro do banco vira exceção com a mensagem", async () => {
    h.state.rpcResp = { data: null, error: { message: "sem papel de aprovador" } };

    await expect(purchaseGovernanceService.review("p1", "approve")).rejects.toThrow("sem papel de aprovador");
  });
});
