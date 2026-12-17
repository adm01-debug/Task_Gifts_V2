import { beforeEach, describe, expect, it, vi } from "vitest";
import { missionsService } from "@/services/missionsService";
import { profilesService } from "@/services/profilesService";

const db = vi.hoisted(() => {
  const state: any = { filas: new Map<string, any[]>(), calls: [] as any[], rpcRes: { data: null, error: null } };
  const responder = (chave: string) => {
    const fila = state.filas.get(chave);
    if (fila && fila.length > 0) return fila.shift();
    return { data: null, error: null };
  };
  const builder = (tabela: string) => {
    const b: any = {};
    for (const op of ["select", "eq", "in", "or", "is", "gte", "order", "limit", "insert", "update", "delete"]) {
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
    rpc: (nome: string, args: any) => {
      state.calls.push({ op: "rpc", args: [nome, args] });
      const fila = state.filas.get("__rpc__");
      return Promise.resolve(fila && fila.length > 0 ? fila.shift() : state.rpcRes);
    },
    ler: (t: string, ...rs: any[]) => state.filas.set(t, rs),
  };
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: db.from, rpc: db.rpc } }));
vi.mock("@/services/profilesService", () => ({
  profilesService: { addXp: vi.fn(async () => {}), addCoins: vi.fn(async () => {}) },
}));
vi.mock("@/services/loggingService", () => ({
  logger: { apiError: vi.fn(), warn: vi.fn(), info: vi.fn() },
}));

const missao = (over: any = {}) => ({
  id: "m1", department_id: null, title: "Missão", frequency: "daily",
  xp_reward: 10, coin_reward: 5, target_value: 3, metric_key: "kudos_given",
  is_active: true, order_index: 1, ...over,
});

const progresso = (over: any = {}) => ({
  id: "p1", user_id: "u1", mission_id: "m1", current_value: 1,
  completed_at: null, period_start: "2026-01-01", period_end: "2026-01-31",
  claimed: false, ...over,
});

beforeEach(() => {
  db.state.filas.clear();
  db.state.calls.length = 0;
  db.state.rpcRes = { data: null, error: null };
  vi.clearAllMocks();
});

describe("missionsService", () => {
  it("getMissionsByDepartment busca missões do departamento e gerais", async () => {
    db.ler("department_missions", { data: [missao()], error: null });

    await missionsService.getMissionsByDepartment("d1");

    const or = db.state.calls.find((c: any) => c.op === "or");
    expect(or.args[0]).toBe("department_id.eq.d1,department_id.is.null");
    expect(db.state.calls.some((c: any) => c.op === "is")).toBe(false);
  });

  it("getMissionsByDepartment sem departamento filtra só as gerais", async () => {
    db.ler("department_missions", { data: null, error: null });

    await expect(missionsService.getMissionsByDepartment(null)).resolves.toEqual([]);

    const is = db.state.calls.find((c: any) => c.op === "is");
    expect(is.args).toEqual(["department_id", null]);
    expect(db.state.calls.some((c: any) => c.op === "or")).toBe(false);
  });

  it("getMissionsByDepartment propaga erro", async () => {
    db.ler("department_missions", { data: null, error: new Error("sem acesso") });
    await expect(missionsService.getMissionsByDepartment("d1")).rejects.toThrow("sem acesso");
  });

  it("getAllMissions devolve [] quando o banco traz null", async () => {
    db.ler("department_missions", { data: null, error: null });
    await expect(missionsService.getAllMissions()).resolves.toEqual([]);
  });

  it("getUserProgress não consulta o banco sem missões", async () => {
    await expect(missionsService.getUserProgress("u1", [])).resolves.toEqual([]);
    expect(db.state.calls).toHaveLength(0);
  });

  it("getUserProgress filtra período vigente e ordena", async () => {
    db.ler("user_mission_progress", { data: [progresso()], error: null });

    await missionsService.getUserProgress("u1", ["m1", "m2"]);

    expect(db.state.calls.find((c: any) => c.op === "in").args).toEqual(["mission_id", ["m1", "m2"]]);
    expect(db.state.calls.find((c: any) => c.op === "gte").args[0]).toBe("period_end");
    expect(db.state.calls.find((c: any) => c.op === "order").args).toEqual(["period_start", { ascending: true }]);
  });

  it("getOrCreateProgress reaproveita o progresso existente", async () => {
    db.state.rpcRes = { data: { success: true, progress: progresso({ id: "existente" }) }, error: null };

    const r = await missionsService.getOrCreateProgress("u1", missao() as any);

    expect(r.id).toBe("existente");
    expect(db.state.calls.some((c: any) => c.op === "insert")).toBe(false);
    expect(db.state.calls.find((c: any) => c.op === "rpc").args).toEqual([
      "open_mission_progress",
      { p_mission_id: "m1" },
    ]);
  });

  it("getOrCreateProgress deixa o banco criar o progresso do período", async () => {
    db.state.rpcRes = {
      data: { success: true, progress: progresso({ current_value: 0, period_start: "2026-12-01" }) },
      error: null,
    };

    const r = await missionsService.getOrCreateProgress("u1", missao({ frequency: "monthly" }) as any);

    expect(r.current_value).toBe(0);
    expect(db.state.calls.some((c: any) => c.op === "insert")).toBe(false);
  });

  it("o período mensal do progresso vem calculado pelo banco", async () => {
    // Regressão: montar a data no cliente usava o fuso da máquina e, em UTC,
    // o mês começava em 30/11 (dia anterior em São Paulo).
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-07T06:29:39.159Z"));
    db.state.rpcRes = {
      data: {
        success: true,
        progress: progresso({ current_value: 0, period_start: "2026-12-01", period_end: "2026-12-31" }),
      },
      error: null,
    };

    const r = await missionsService.getOrCreateProgress("u1", missao({ frequency: "monthly" }) as any);

    expect(r.period_start).toBe("2026-12-01");
    expect(r.period_end).toBe("2026-12-31");
    vi.useRealTimers();
  });

  it("o período semanal do progresso vem calculado pelo banco", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-09T15:00:00Z")); // quarta-feira
    db.state.rpcRes = {
      data: {
        success: true,
        progress: progresso({ current_value: 0, period_start: "2026-12-07", period_end: "2026-12-13" }),
      },
      error: null,
    };

    const r = await missionsService.getOrCreateProgress("u1", missao({ frequency: "weekly" }) as any);

    expect(r.period_start).toBe("2026-12-07"); // segunda
    expect(r.period_end).toBe("2026-12-13"); // domingo
    vi.useRealTimers();
  });

  it("getOrCreateProgress lança quando o banco não devolve progresso", async () => {
    db.state.rpcRes = { data: { success: false, reason: "mission_not_found" }, error: null };
    await expect(missionsService.getOrCreateProgress("u1", missao() as any))
      .rejects.toThrow("Não foi possível registrar");
  });

  it("updateProgress lança quando a missão não existe", async () => {
    db.ler("department_missions", { data: null, error: null });
    await expect(missionsService.updateProgress("u1", "m1")).rejects.toThrow("Missão não encontrada.");
  });

  it("updateProgress avança no banco e devolve o progresso do período", async () => {
    db.ler("department_missions", { data: missao({ target_value: 3 }), error: null });
    db.ler("__rpc__",
      { data: { success: true }, error: null },
      { data: { success: true, progress: progresso({ current_value: 3, completed_at: "2026-01-02" }) }, error: null });

    const r = await missionsService.updateProgress("u1", "m1", 1);

    expect(r.current_value).toBe(3);
    expect(db.state.calls.filter((c: any) => c.op === "rpc").map((c: any) => c.args[0])).toEqual([
      "advance_mission",
      "open_mission_progress",
    ]);
    // progresso nunca é escrito por UPDATE direto no cliente
    expect(db.state.calls.find((c: any) => c.op === "update")).toBeUndefined();
  });

  it("o incremento grande não passa da meta, porque o banco limita", async () => {
    db.ler("department_missions", { data: missao({ target_value: 3 }), error: null });
    db.ler("__rpc__",
      { data: { success: true }, error: null },
      { data: { success: true, progress: progresso({ current_value: 3 }) }, error: null });

    const r = await missionsService.updateProgress("u1", "m1", 10);

    expect(r.current_value).toBe(3);
    const avanco = db.state.calls.find((c: any) => c.op === "rpc");
    expect(avanco.args[1]).toMatchObject({ p_increment: 10 });
  });

  it("completed_at já gravado não é reescrito", async () => {
    db.ler("department_missions", { data: missao({ target_value: 3 }), error: null });
    db.ler("__rpc__",
      { data: { success: true }, error: null },
      { data: { success: true, progress: progresso({ current_value: 3, completed_at: "2026-01-02" }) }, error: null });

    const r = await missionsService.updateProgress("u1", "m1", 1);

    expect(r.completed_at).toBe("2026-01-02");
    expect(db.state.calls.find((c: any) => c.op === "update")).toBeUndefined();
  });

  it("claimReward usa a RPC e credita XP e moedas", async () => {
    db.state.rpcRes = { data: [{ xp_reward: 10, coin_reward: 5 }], error: null };

    const r = await missionsService.claimReward("u1", "p1");

    expect(r).toEqual({ xp: 10, coins: 5 });
    expect(db.state.calls.find((c: any) => c.op === "rpc").args[0]).toBe("claim_mission_reward");
    expect(profilesService.addXp).toHaveBeenCalledWith("u1", 10, "mission_claim", { kind: "mission", sourceId: "p1" });
    expect(profilesService.addCoins).toHaveBeenCalledWith("u1", 5, { kind: "mission", sourceId: "p1" });
  });

  it("claimReward não credita recompensa zero", async () => {
    db.state.rpcRes = { data: { xp_reward: 0, coin_reward: 0 }, error: null };

    const r = await missionsService.claimReward("u1", "p1");

    expect(r).toEqual({ xp: 0, coins: 0 });
    expect(profilesService.addXp).not.toHaveBeenCalled();
    expect(profilesService.addCoins).not.toHaveBeenCalled();
  });

  it("claimReward usa o caminho legado quando a RPC não existe", async () => {
    db.state.rpcRes = { data: null, error: { code: "42883", message: "function does not exist" } };
    db.ler("user_mission_progress",
      { data: { id: "p1", claimed: false, completed_at: "2026-01-02", mission: missao() }, error: null },
      { data: { id: "p1" }, error: null });

    const r = await missionsService.claimReward("u1", "p1");

    expect(r).toEqual({ xp: 10, coins: 5 });
    const upd = db.state.calls.find((c: any) => c.op === "update" && c.tabela === "user_mission_progress");
    expect(upd.args[0]).toEqual({ claimed: true });
    // Resgate concorrente: o filtro impede marcar duas vezes a mesma linha.
    const eqs = db.state.calls.filter((c: any) => c.op === "eq" && c.tabela === "user_mission_progress").map((c: any) => c.args);
    expect(eqs).toContainEqual(["claimed", false]);
    expect(profilesService.addXp).toHaveBeenCalled();
  });

  it("claimReward legado não credita quando o UPDATE não atinge a linha", async () => {
    db.state.rpcRes = { data: null, error: { code: "42883", message: "does not exist" } };
    db.ler("user_mission_progress",
      { data: { id: "p1", claimed: false, completed_at: "2026-01-02", mission: missao() }, error: null },
      { data: null, error: null });

    await expect(missionsService.claimReward("u1", "p1")).rejects.toThrow("já foi resgatada");
    expect(profilesService.addXp).not.toHaveBeenCalled();
    expect(profilesService.addCoins).not.toHaveBeenCalled();
  });

  it("claimReward legado propaga erro do UPDATE sem creditar", async () => {
    db.state.rpcRes = { data: null, error: { code: "42883", message: "does not exist" } };
    db.ler("user_mission_progress",
      { data: { id: "p1", claimed: false, completed_at: "2026-01-02", mission: missao() }, error: null },
      { data: null, error: { message: "rls negou" } });

    await expect(missionsService.claimReward("u1", "p1")).rejects.toThrow("rls negou");
    expect(profilesService.addXp).not.toHaveBeenCalled();
  });

  it("claimReward recusa recompensa já resgatada no caminho legado", async () => {
    db.state.rpcRes = { data: null, error: { code: "42883", message: "does not exist" } };
    db.ler("user_mission_progress", { data: { id: "p1", claimed: true, completed_at: "2026-01-02", mission: missao() }, error: null });

    await expect(missionsService.claimReward("u1", "p1")).rejects.toThrow("já foi resgatada");
  });

  it("claimReward recusa missão não concluída no caminho legado", async () => {
    db.state.rpcRes = { data: null, error: { code: "42883", message: "does not exist" } };
    db.ler("user_mission_progress", { data: { id: "p1", claimed: false, completed_at: null, mission: missao() }, error: null });

    await expect(missionsService.claimReward("u1", "p1")).rejects.toThrow("não foi concluída");
  });

  it("claimReward traduz erro de regra da RPC", async () => {
    db.state.rpcRes = { data: null, error: { code: "P0001", message: "ja resgatada" } };

    await expect(missionsService.claimReward("u1", "p1")).rejects.toThrow("já foi resgatada ou a missão não está concluída");
  });

  const chamadaRpc = () =>
    db.state.calls.find((c: { op: string }) => c.op === "rpc") as {
      args: [string, Record<string, unknown>];
    };

  it("getDepartmentRankings pede período e departamento à RPC", async () => {
    db.state.rpcRes = { data: [], error: null };

    await expect(missionsService.getDepartmentRankings("d1", "monthly")).resolves.toEqual([]);

    const [nome, args] = chamadaRpc().args;
    expect(nome).toBe("get_department_rankings");
    expect(args).toEqual({ p_department_id: "d1", p_period_type: "monthly" });
  });

  it("getDepartmentRankings mapeia a linha da RPC", async () => {
    db.state.rpcRes = {
      data: [
        {
          user_id: "u1",
          department_id: "d1",
          period_start: "2026-12-07",
          period_end: "2026-12-13",
          total_score: 120,
          rank_position: 1,
          metrics: { xp: 120 },
        },
      ],
      error: null,
    };

    const [linha] = await missionsService.getDepartmentRankings("d1", "weekly");

    expect(linha).toMatchObject({
      user_id: "u1",
      total_score: 120,
      rank_position: 1,
      metrics: { xp: 120 },
      period_type: "weekly",
    });
  });

  it("getAllRankings não passa departamento", async () => {
    db.state.rpcRes = { data: [], error: null };

    await missionsService.getAllRankings();

    const [, args] = chamadaRpc().args;
    expect(args).toEqual({ p_department_id: null, p_period_type: "weekly" });
  });

  it("incrementByMetricKey resolve as missões da métrica numa RPC só", async () => {
    db.state.rpcRes = { data: { success: true }, error: null };

    await missionsService.incrementByMetricKey("u1", "kudos_given", 2);

    expect(db.state.calls.filter((c: any) => c.op === "rpc").map((c: any) => c.args)).toEqual([
      ["advance_mission", { p_user_id: "u1", p_metric_key: "kudos_given", p_increment: 2 }],
    ]);
  });

  it("incrementByMetricKey não propaga erro (só registra)", async () => {
    db.state.rpcRes = { data: null, error: new Error("boom") };

    await expect(missionsService.incrementByMetricKey("u1", "x")).resolves.toBeUndefined();

    const { logger } = await import("@/services/loggingService");
    expect(logger.apiError).toHaveBeenCalled();
  });
});

describe("missionsService - administracao de missoes", () => {
  const entrada = {
    title: "Conclua 3 tarefas",
    description: null,
    department_id: "d1",
    frequency: "daily" as const,
    metric_key: "tasks_completed",
    target_value: 3,
    xp_reward: 40,
    coin_reward: 12,
    icon: "\ud83c\udfaf",
    order_index: 2,
    is_active: true,
  };

  it("createMission envia o payload e devolve a missao criada", async () => {
    db.ler("department_missions", { data: missao({ id: "nova" }), error: null });

    const criada = await missionsService.createMission(entrada);

    expect(criada.id).toBe("nova");
    const insert = db.state.calls.find((c: any) => c.op === "insert");
    expect(insert.tabela).toBe("department_missions");
    expect(insert.args[0]).toEqual(entrada);
  });

  it("createMission propaga o erro do insert", async () => {
    db.ler("department_missions", { data: null, error: new Error("rls") });

    await expect(missionsService.createMission(entrada)).rejects.toThrow("rls");
  });

  it("updateMission atualiza pela chave primaria", async () => {
    db.ler("department_missions", { data: missao({ is_active: false }), error: null });

    const atualizada = await missionsService.updateMission("m1", { is_active: false });

    expect(atualizada.is_active).toBe(false);
    const update = db.state.calls.find((c: any) => c.op === "update");
    expect(update.args[0]).toEqual({ is_active: false });
    const eq = db.state.calls.filter((c: any) => c.op === "eq").map((c: any) => c.args);
    expect(eq).toContainEqual(["id", "m1"]);
  });

  it("deleteMission remove pela chave primaria e propaga erro", async () => {
    db.ler("department_missions", { data: null, error: null });
    await expect(missionsService.deleteMission("m1")).resolves.toBeUndefined();
    expect(db.state.calls.filter((c: any) => c.op === "delete")).toHaveLength(1);

    db.ler("department_missions", { data: null, error: new Error("fk") });
    await expect(missionsService.deleteMission("m1")).rejects.toThrow("fk");
  });

  it("getMissionsForAdmin lista inclusive as inativas", async () => {
    db.ler("department_missions", { data: [missao({ is_active: false })], error: null });

    const lista = await missionsService.getMissionsForAdmin();

    expect(lista).toHaveLength(1);
    expect(db.state.calls.some((c: any) => c.op === "eq" && c.args[0] === "is_active")).toBe(false);
    expect(db.state.calls.filter((c: any) => c.op === "order").map((c: any) => c.args[0])).toEqual([
      "department_id",
      "order_index",
    ]);
  });
});
