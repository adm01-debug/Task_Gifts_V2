import { beforeEach, describe, expect, it, vi } from "vitest";
import { positionsService } from "@/services/positionsService";

const h = vi.hoisted(() => {
  const state: any = { filas: new Map<string, any[]>(), calls: [] as any[], rpc: [] as any[], user: { id: "me" } as any };
  const proxima = (t: string) => {
    const f = state.filas.get(t);
    if (f && f.length > 0) return f.shift();
    return { data: null, error: null };
  };
  const builder = (t: string) => {
    const b: any = { then: (ok: any, err: any) => Promise.resolve(proxima(t)).then(ok, err) };
    for (const op of ["select", "eq", "order", "insert", "update", "delete", "limit"]) {
      b[op] = (...a: any[]) => { state.calls.push({ op, args: a, tabela: t }); return b; };
    }
    b.single = async () => proxima(t);
    b.maybeSingle = async () => proxima(t);
    return b;
  };
  return {
    state,
    from: (t: string) => builder(t),
    rpcFn: (nome: string, args: any) => {
      state.rpc.push({ nome, args });
      const f = state.filas.get("rpc:" + nome);
      return Promise.resolve(f && f.length > 0 ? f.shift() : { data: null, error: null });
    },
    authGetUser: async () => ({ data: { user: state.user } }),
    ler: (t: string, ...rs: any[]) => state.filas.set(t, rs),
    ops: (t: string, op: string) => state.calls.filter((c: any) => c.tabela === t && c.op === op),
  };
});

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: h.from, rpc: h.rpcFn, auth: { getUser: h.authGetUser } },
}));

beforeEach(() => {
  h.state.filas.clear();
  h.state.calls.length = 0;
  h.state.rpc.length = 0;
  h.state.user = { id: "me" };
});

describe("positionsService — cargos", () => {
  it("lista cargos ordenados por nome", async () => {
    h.ler("positions", { data: [{ id: "p1" }], error: null });

    const r = await positionsService.getPositions();

    expect(h.ops("positions", "order")[0].args).toEqual(["name"]);
    expect(r).toHaveLength(1);
  });

  it("lista vazia vira []", async () => {
    h.ler("positions", { data: null, error: null });

    await expect(positionsService.getPositions()).resolves.toEqual([]);
  });

  it("cargos ativos filtram por is_active", async () => {
    h.ler("positions", { data: [], error: null });

    await positionsService.getActivePositions();

    expect(h.ops("positions", "eq")[0].args).toEqual(["is_active", true]);
  });

  it("erro ao listar propaga", async () => {
    h.ler("positions", { data: null, error: { message: "rls" } });

    await expect(positionsService.getPositions()).rejects.toEqual({ message: "rls" });
  });

  it("cria cargo", async () => {
    h.ler("positions", { data: { id: "p1", name: "Analista" }, error: null });

    const r = await positionsService.createPosition({ name: "Analista" });

    expect(h.ops("positions", "insert")[0].args[0]).toEqual({ name: "Analista" });
    expect(r).toMatchObject({ id: "p1" });
  });

  it("atualiza cargo pelo id", async () => {
    h.ler("positions", { data: { id: "p1" }, error: null });

    await positionsService.updatePosition("p1", { name: "Sênior" });

    expect(h.ops("positions", "update")[0].args[0]).toEqual({ name: "Sênior" });
    expect(h.ops("positions", "eq")[0].args).toEqual(["id", "p1"]);
  });

  it("exclui cargo", async () => {
    h.ler("positions", { error: null });

    await positionsService.deletePosition("p1");

    expect(h.ops("positions", "delete")).toHaveLength(1);
    expect(h.ops("positions", "eq")[0].args).toEqual(["id", "p1"]);
  });
});

describe("positionsService — modelos de tarefa", () => {
  it("lista modelos com o nome do cargo", async () => {
    h.ler("position_task_templates", { data: [{ id: "t1" }], error: null });

    await positionsService.getTaskTemplates();

    expect(String(h.ops("position_task_templates", "select")[0].args[0])).toContain("positions(name)");
  });

  it("filtra modelos pelo cargo quando informado", async () => {
    h.ler("position_task_templates", { data: [], error: null });

    await positionsService.getTaskTemplates("p1");

    expect(h.ops("position_task_templates", "eq")[0].args).toEqual(["position_id", "p1"]);
  });

  it("cria modelo completando campos obrigatórios ausentes", async () => {
    h.ler("position_task_templates", { data: { id: "t1" }, error: null });

    await positionsService.createTaskTemplate({ title: "Fechamento" });

    expect(h.ops("position_task_templates", "insert")[0].args[0]).toMatchObject({
      position_id: "", title: "Fechamento", created_by: "",
    });
  });

  it("atualização do modelo descarta a relação de cargo", async () => {
    h.ler("position_task_templates", { data: { id: "t1" }, error: null });

    await positionsService.updateTaskTemplate("t1", { title: "x", positions: { name: "Analista" } });

    expect(h.ops("position_task_templates", "update")[0].args[0]).toEqual({ title: "x" });
  });

  it("exclui modelo", async () => {
    h.ler("position_task_templates", { error: null });

    await positionsService.deleteTaskTemplate("t1");

    expect(h.ops("position_task_templates", "eq")[0].args).toEqual(["id", "t1"]);
  });
});

describe("positionsService — cargos do usuário", () => {
  it("lista cargos de todos, mais recentes primeiro", async () => {
    h.ler("user_positions", { data: [{ id: "up1" }], error: null });

    await positionsService.getUserPositions();

    expect(h.ops("user_positions", "order")[0].args).toEqual(["started_at", { ascending: false }]);
    expect(h.ops("user_positions", "eq")).toHaveLength(0);
  });

  it("filtra por usuário", async () => {
    h.ler("user_positions", { data: [], error: null });

    await positionsService.getUserPositions("u1");

    expect(h.ops("user_positions", "eq")[0].args).toEqual(["user_id", "u1"]);
  });

  it("cargo primário remove o destaque dos anteriores", async () => {
    h.ler("user_positions", { error: null }, { data: { id: "up1" }, error: null });

    await positionsService.assignUserPosition("u1", "p1");

    const c = h.ops("user_positions", "update");
    expect(c[0].args[0]).toEqual({ is_primary: false });
    const eqs = h.ops("user_positions", "eq").slice(0, 2).map((x: any) => x.args);
    expect(eqs).toEqual([["user_id", "u1"], ["is_primary", true]]);
  });

  it("cargo secundário não mexe nos demais", async () => {
    h.ler("user_positions", { data: { id: "up1" }, error: null });

    await positionsService.assignUserPosition("u1", "p1", false);

    expect(h.ops("user_positions", "update")).toHaveLength(0);
    expect(h.ops("user_positions", "insert")).toHaveLength(1);
  });

  it("remove vínculo do usuário", async () => {
    h.ler("user_positions", { error: null });

    await positionsService.removeUserPosition("up1");

    expect(h.ops("user_positions", "eq")[0].args).toEqual(["id", "up1"]);
  });
});

describe("positionsService — pontuações de tarefa", () => {
  it("sem usuário logado, minhas tarefas é vazio", async () => {
    h.state.user = null;

    await expect(positionsService.getMyTaskScores()).resolves.toEqual([]);
    expect(h.state.calls).toHaveLength(0);
  });

  it("minhas tarefas usa o usuário da sessão", async () => {
    h.ler("task_scores", { data: [], error: null });

    await positionsService.getMyTaskScores();

    expect(h.ops("task_scores", "eq")[0].args).toEqual(["user_id", "me"]);
  });

  it("filtra tarefas por usuário e situação", async () => {
    h.ler("task_scores", { data: [], error: null });

    await positionsService.getTaskScores("u1", "late");

    expect(h.ops("task_scores", "eq").map((x: any) => x.args)).toEqual([["user_id", "u1"], ["status", "late"]]);
  });

  it("concluir tarefa usa a RPC com o id e a situação", async () => {
    h.ler("rpc:complete_task_score", { data: { success: true, xp_earned: 50 } });

    const r = await positionsService.completeTaskScore("ts1", "on_time");

    expect(h.state.rpc[0]).toEqual({ nome: "complete_task_score", args: { p_task_score_id: "ts1", p_status: "on_time" } });
    expect(r).toMatchObject({ success: true, xp_earned: 50 });
  });

  it("erro na RPC de conclusão propaga", async () => {
    h.ler("rpc:complete_task_score", { error: { message: "x" } });

    await expect(positionsService.completeTaskScore("ts1", "late")).rejects.toEqual({ message: "x" });
  });
});

describe("positionsService — penalidades", () => {
  it("lista penalidades mais recentes primeiro", async () => {
    h.ler("task_penalties", { data: [], error: null });

    await positionsService.getTaskPenalties("u1");

    expect(h.ops("task_penalties", "order")[0].args).toEqual(["created_at", { ascending: false }]);
    expect(h.ops("task_penalties", "eq")[0].args).toEqual(["user_id", "u1"]);
  });

  it("aplica penalidade registrando quem aplicou", async () => {
    h.ler("rpc:apply_task_penalty", { data: "pen1" });

    const r = await positionsService.applyPenalty("u1", "ts1", "late", 20, 5, "atraso");

    expect(h.state.rpc[0].args).toEqual({
      p_user_id: "u1", p_task_score_id: "ts1", p_penalty_type: "late",
      p_xp_deducted: 20, p_coins_deducted: 5, p_reason: "atraso", p_applied_by: "me",
    });
    expect(r).toBe("pen1");
  });

  it("motivo omitido vira null", async () => {
    h.ler("rpc:apply_task_penalty", { data: "pen1" });

    await positionsService.applyPenalty("u1", "ts1", "late", 20);

    expect(h.state.rpc[0].args).toMatchObject({ p_coins_deducted: 0, p_reason: null });
  });

  it("sem sessão não atribui a penalidade a ninguém", async () => {
    h.state.user = null;
    h.ler("rpc:apply_task_penalty", { data: "pen1" });

    await positionsService.applyPenalty("u1", "ts1", "late", 20);

    expect(h.state.rpc[0].args.p_applied_by).toBeNull();
  });

  it("regras de penalidade são listadas", async () => {
    h.ler("penalty_rules", { data: [{ id: "r1" }], error: null });

    await expect(positionsService.getPenaltyRules()).resolves.toHaveLength(1);
  });

  it("cria e atualiza regra de penalidade", async () => {
    h.ler("penalty_rules", { data: { id: "r1" }, error: null }, { data: { id: "r1", xp_penalty_fixed: 10 }, error: null });

    await positionsService.createPenaltyRule({ name: "Atraso" });
    const r = await positionsService.updatePenaltyRule("r1", { xp_penalty_fixed: 10 });

    expect(h.ops("penalty_rules", "insert")[0].args[0]).toMatchObject({ name: "Atraso", penalty_type: "" });
    expect(r).toMatchObject({ xp_penalty_fixed: 10 });
  });
});

describe("positionsService.getUserTaskStats", () => {
  const tarefas = [
    { status: "on_time", xp_earned: 50, xp_penalty: 0, coins_earned: 10 },
    { status: "late", xp_earned: 30, xp_penalty: 5, coins_earned: 5 },
    { status: "late", xp_earned: 10, xp_penalty: 2, coins_earned: 0 },
    { status: "rework", xp_earned: 0, xp_penalty: 8, coins_earned: 0 },
    { status: "pending", xp_earned: 0, xp_penalty: 0, coins_earned: 0 },
    { status: "rejected", xp_earned: 0, xp_penalty: 4, coins_earned: 0 },
  ];

  it("agrega as tarefas do usuário", async () => {
    h.ler("task_scores", { data: tarefas, error: null });

    const r = await positionsService.getUserTaskStats("u1");

    expect(r).toEqual({
      total: 6, completed: 3, on_time: 1, late: 2, rework: 1, pending: 1,
      total_xp_earned: 90, total_xp_penalty: 19, total_coins: 15,
    });
  });

  it("tarefa rejeitada não conta como concluída", async () => {
    h.ler("task_scores", { data: [{ status: "rejected", xp_earned: 0, xp_penalty: 4, coins_earned: 0 }], error: null });

    const r = await positionsService.getUserTaskStats("u1");

    expect(r.completed).toBe(0);
    expect(r.total).toBe(1);
  });

  it("valores nulos contam como zero", async () => {
    h.ler("task_scores", { data: [{ status: "on_time", xp_earned: null, xp_penalty: null, coins_earned: null }], error: null });

    const r = await positionsService.getUserTaskStats("u1");

    expect(r).toMatchObject({ total_xp_earned: 0, total_xp_penalty: 0, total_coins: 0 });
  });

  it("sem tarefas devolve tudo zerado", async () => {
    h.ler("task_scores", { data: null, error: null });

    const r = await positionsService.getUserTaskStats("u1");

    expect(r).toEqual({
      total: 0, completed: 0, on_time: 0, late: 0, rework: 0, pending: 0,
      total_xp_earned: 0, total_xp_penalty: 0, total_coins: 0,
    });
  });

  it("erro propaga", async () => {
    h.ler("task_scores", { data: null, error: { message: "x" } });

    await expect(positionsService.getUserTaskStats("u1")).rejects.toEqual({ message: "x" });
  });
});
