import { beforeEach, describe, expect, it, vi } from "vitest";
import { BOX_LABELS, nineBoxService } from "@/services/nineBoxService";

const db = vi.hoisted(() => {
  const state: any = { filas: new Map<string, any[]>(), calls: [] as any[], rpcRes: { data: null, error: null } };
  const responder = (chave: string) => {
    const fila = state.filas.get(chave);
    if (fila && fila.length > 0) return fila.shift();
    return { data: null, error: null };
  };
  const builder = (tabela: string) => {
    const b: any = {};
    for (const op of ["select", "eq", "in", "order", "limit", "insert", "update"]) {
      b[op] = (...a: any[]) => { state.calls.push({ op, args: a, tabela }); return b; };
    }
    b.maybeSingle = async () => responder(tabela);
    b.single = async () => responder(tabela);
    b.then = (ok: any, err: any) => Promise.resolve(responder(tabela)).then(ok, err);
    return b;
  };
  return {
    state,
    from: (t: string) => builder(t),
    rpc: (nome: string, args: any) => { state.calls.push({ op: "rpc", args: [nome, args] }); return Promise.resolve(state.rpcRes); },
    ler: (t: string, ...rs: any[]) => state.filas.set(t, rs),
  };
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: db.from, rpc: db.rpc } }));

interface MockCall { op: string; args: unknown[]; tabela: string }
const chamadas = () => db.state.calls as MockCall[];

beforeEach(() => {
  db.state.filas.clear();
  db.state.calls.length = 0;
  db.state.rpcRes = { data: null, error: null };
});

describe("nineBoxService", () => {
  it("os 9 quadrantes têm rótulo, cor e descrição", () => {
    for (let i = 1; i <= 9; i++) {
      expect(BOX_LABELS[i]?.name).toBeTruthy();
      expect(BOX_LABELS[i]?.color).toBeTruthy();
      expect(BOX_LABELS[i]?.description).toBeTruthy();
    }
    expect(BOX_LABELS[9].name).toBe("Estrela");
    expect(BOX_LABELS[1].name).toBe("Iceberg");
  });

  it("getEvaluations devolve [] quando o banco traz null", async () => {
    db.ler("nine_box_evaluations", { data: null, error: null });
    await expect(nineBoxService.getEvaluations()).resolves.toEqual([]);
  });

  it("getEvaluations ordena por data e não filtra período quando não informado", async () => {
    db.ler("nine_box_evaluations", { data: [{ id: "e1" }], error: null });
    await nineBoxService.getEvaluations();

    const ops = chamadas()
      .filter((c) => c.tabela === "nine_box_evaluations")
      .map((c) => c.op);
    expect(ops).toEqual(["select", "order"]);
  });

  it("getEvaluations restringe ao departamento informado", async () => {
    db.ler("team_members", { data: [{ user_id: "u1" }, { user_id: "u2" }], error: null });
    db.ler("nine_box_evaluations", { data: [], error: null });
    await nineBoxService.getEvaluations("dep1");

    const membro = chamadas().find((c) => c.tabela === "team_members" && c.op === "eq");
    expect(membro?.args).toEqual(["department_id", "dep1"]);
    const filtro = chamadas().find((c) => c.tabela === "nine_box_evaluations" && c.op === "in");
    expect(filtro?.args).toEqual(["user_id", ["u1", "u2"]]);
  });

  it("getEvaluations não consulta avaliações quando o departamento não tem equipe", async () => {
    db.ler("team_members", { data: [], error: null });
    await expect(nineBoxService.getEvaluations("dep-vazio")).resolves.toEqual([]);
    expect(chamadas().some((c) => c.tabela === "nine_box_evaluations" && c.op === "in")).toBe(false);
  });

  it("getEvaluations filtra por período quando informado", async () => {
    db.ler("nine_box_evaluations", { data: [], error: null });
    await nineBoxService.getEvaluations(undefined, "2026-Q1");

    const eq = db.state.calls.find((c: any) => c.op === "eq");
    expect(eq.args).toEqual(["evaluation_period", "2026-Q1"]);
  });

  it("getEvaluations propaga erro", async () => {
    db.ler("nine_box_evaluations", { data: null, error: new Error("sem acesso") });
    await expect(nineBoxService.getEvaluations()).rejects.toThrow("sem acesso");
  });

  it("getLatestEvaluationByUser devolve a mais recente ou null", async () => {
    db.ler("nine_box_evaluations", { data: { id: "e1" }, error: null });
    await expect(nineBoxService.getLatestEvaluationByUser("u1")).resolves.toEqual({ id: "e1" });

    db.ler("nine_box_evaluations", { data: null, error: null });
    await expect(nineBoxService.getLatestEvaluationByUser("u1")).resolves.toBeNull();
    expect(db.state.calls.some((c: any) => c.op === "limit")).toBe(true);
  });

  it("createEvaluation grava os campos recebidos", async () => {
    db.ler("nine_box_evaluations", { data: { id: "novo", box_position: 9 }, error: null });

    const r = await nineBoxService.createEvaluation({
      user_id: "u1", evaluator_id: "g1", evaluation_period: "2026-Q1",
      performance_score: 5, potential_score: 5,
    });

    expect(r).toEqual({ id: "novo", box_position: 9 });
    const ins = db.state.calls.find((c: any) => c.op === "insert");
    expect(ins.args[0]).toMatchObject({ user_id: "u1", performance_score: 5 });
  });

  it("updateEvaluation remove o join de perfis antes de gravar", async () => {
    db.ler("nine_box_evaluations", { data: { id: "e1" }, error: null });

    await nineBoxService.updateEvaluation("e1", {
      performance_score: 4,
      profiles: { display_name: "Ana", avatar_url: null, email: "a@b.c" },
    } as any);

    const upd = db.state.calls.find((c: any) => c.op === "update");
    expect(upd.args[0]).not.toHaveProperty("profiles");
    expect(upd.args[0].performance_score).toBe(4);
    expect(typeof upd.args[0].updated_at).toBe("string");
  });

  it("getDistribution usa a RPC com departamento e período opcionais", async () => {
    db.state.rpcRes = { data: { total: 3 }, error: null };
    const r = await nineBoxService.getDistribution();
    expect(r).toEqual({ total: 3 });

    const chamada = db.state.calls.find((c: any) => c.op === "rpc");
    expect(chamada.args[0]).toBe("get_nine_box_distribution");
    expect(chamada.args[1]).toEqual({ p_department_id: undefined, p_period: undefined });

    await nineBoxService.getDistribution("dep1", "2026-Q1");
    expect(db.state.calls.filter((c: any) => c.op === "rpc")[1].args[1]).toEqual({
      p_department_id: "dep1", p_period: "2026-Q1",
    });
  });

  it("getDistribution propaga erro da RPC", async () => {
    db.state.rpcRes = { data: null, error: new Error("rpc falhou") };
    await expect(nineBoxService.getDistribution()).rejects.toThrow("rpc falhou");
  });

  it("getLowPerformanceEvaluations consulta só os quadrantes 1 e 4", async () => {
    db.ler("nine_box_evaluations", { data: null, error: null });
    await expect(nineBoxService.getLowPerformanceEvaluations()).resolves.toEqual([]);

    const inCall = db.state.calls.find((c: any) => c.op === "in");
    expect(inCall.args).toEqual(["box_position", [1, 4]]);
  });

  it("getAvailablePeriods devolve períodos únicos", async () => {
    db.ler("nine_box_evaluations", {
      data: [
        { evaluation_period: "2026-Q1" },
        { evaluation_period: "2025-Q4" },
        { evaluation_period: "2026-Q1" },
      ],
      error: null,
    });

    await expect(nineBoxService.getAvailablePeriods()).resolves.toEqual(["2026-Q1", "2025-Q4"]);
  });

  it("getAvailablePeriods sem linhas devolve []", async () => {
    db.ler("nine_box_evaluations", { data: null, error: null });
    await expect(nineBoxService.getAvailablePeriods()).resolves.toEqual([]);
  });
});
