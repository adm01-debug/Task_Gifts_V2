import { beforeEach, describe, expect, it, vi } from "vitest";
import { departmentWarAdminService } from "@/services/departmentWarAdminService";
import { emptyWarDraft, renewWarWindow, reviewWarDraft } from "@/lib/departmentWarConfig";

const h = vi.hoisted(() => {
  const state: any = { filas: new Map<string, any[]>(), calls: [] as any[] };
  const proxima = (chave: string) => {
    const f = state.filas.get(chave);
    if (f && f.length > 0) return f.shift();
    return { data: null, error: null };
  };
  const builder = (tabela: string) => {
    const b: any = {};
    for (const op of ["select", "insert", "update", "delete", "eq", "is", "order"]) {
      b[op] = (...a: any[]) => { state.calls.push({ op, args: a, tabela }); return b; };
    }
    b.maybeSingle = () => Promise.resolve(proxima(tabela));
    b.then = (ok: any, err: any) => Promise.resolve(proxima(tabela)).then(ok, err);
    return b;
  };
  return {
    state,
    from: (t: string) => builder(t),
    rpc: (nome: string, args: any) => {
      state.calls.push({ op: "rpc", args: [nome, args], tabela: "rpc" });
      return Promise.resolve(proxima(`rpc:${nome}`));
    },
    ler: (chave: string, ...rs: any[]) => state.filas.set(chave, rs),
    ops: (t: string, op: string) => state.calls.filter((c: any) => c.tabela === t && c.op === op),
    rpcs: (nome: string) => state.calls.filter((c: any) => c.op === "rpc" && c.args[0] === nome),
  };
});

const espiao = vi.hoisted(() => ({ error: vi.fn(), warn: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: h.from, rpc: h.rpc } }));
vi.mock("@/services/loggingService", () => ({ logger: { error: espiao.error, warn: espiao.warn } }));

const AGORA = new Date("2026-12-01T12:00:00Z");

function rascunho(over: Record<string, any> = {}) {
  return {
    ...emptyWarDraft(AGORA),
    title: "Guerra de fim de ano",
    description: "Disputa entre departamentos",
    coins_pool: 5000,
    xp_pool: 2000,
    metrics: [{ metric_key: "xp_ganho", label: "XP ganho", weight: 1 }],
    departments: [
      { department_id: "d1", name: "Comercial", headcount: 8 },
      { department_id: "d2", name: "Operacoes", headcount: 12 },
    ],
    ...over,
  };
}

beforeEach(() => {
  h.state.filas.clear();
  h.state.calls.length = 0;
  espiao.error.mockClear();
  espiao.warn.mockClear();
});

describe("departmentWarAdminService.departmentOptions", () => {
  it("mapeia departamentos em ordem alfabética com efetivo zerado", async () => {
    h.ler("departments", { data: [{ id: "d1", name: "Comercial" }, { id: "d2", name: null }], error: null });

    const r = await departmentWarAdminService.departmentOptions();

    expect(r).toEqual([
      { id: "d1", name: "Comercial", headcount: 0 },
      { id: "d2", name: "", headcount: 0 },
    ]);
    const ordem = h.ops("departments", "order")[0];
    expect(ordem.args[1]).toEqual({ ascending: true });
  });

  it("lista vazia vira array vazio", async () => {
    h.ler("departments", { data: null, error: null });

    await expect(departmentWarAdminService.departmentOptions()).resolves.toEqual([]);
  });

  it("conta o efetivo pela regra do servidor: vinculo aberto, cargo com area e perfil confirmado", async () => {
    h.ler("departments", {
      data: [
        { id: "d1", name: "Comercial" },
        { id: "d2", name: "Operacoes" },
        { id: "d3", name: "Marketing" },
      ],
      error: null,
    });
    h.ler("positions", {
      data: [
        { id: "p1", department_id: "d1" },
        { id: "p2", department_id: "d1" },
        { id: "p3", department_id: "d2" },
        { id: "p4", department_id: null },
      ],
      error: null,
    });
    h.ler("user_positions", {
      data: [
        { user_id: "u1", position_id: "p1" },
        { user_id: "u2", position_id: "p1" },
        { user_id: "u1", position_id: "p2" },
        { user_id: "u3", position_id: "p2" },
        { user_id: "u4", position_id: "p3" },
        { user_id: "u5", position_id: "p4" },
        { user_id: "u6", position_id: "p3" },
      ],
      error: null,
    });
    h.ler("profiles", { data: [{ id: "u1" }, { id: "u2" }, { id: "u3" }, { id: "u4" }], error: null });

    const r = await departmentWarAdminService.departmentOptions();

    expect(r).toEqual([
      { id: "d1", name: "Comercial", headcount: 3 },
      { id: "d2", name: "Operacoes", headcount: 1 },
      { id: "d3", name: "Marketing", headcount: 0 },
    ]);
    expect(espiao.warn).not.toHaveBeenCalled();
    expect(h.ops("user_positions", "select")).toHaveLength(1);
  });

  it("efetivo nao medido vira zero com aviso, sem derrubar o seletor", async () => {
    h.ler("departments", { data: [{ id: "d1", name: "Comercial" }], error: null });
    h.ler("profiles", { data: null, error: new Error("permissao negada") });

    await expect(departmentWarAdminService.departmentOptions()).resolves.toEqual([
      { id: "d1", name: "Comercial", headcount: 0 },
    ]);
    expect(espiao.warn).toHaveBeenCalledWith(
      "Efetivo indisponivel no seletor de departamentos",
      "departmentWarAdminService.departmentOptions",
      expect.any(Error),
    );
  });

  it("erro é registrado e propagado", async () => {
    const erro = new Error("sem rede");
    h.ler("departments", { data: null, error: erro });

    await expect(departmentWarAdminService.departmentOptions()).rejects.toBe(erro);
    expect(espiao.error).toHaveBeenCalledWith(
      "Falha ao listar departamentos para a guerra",
      "departmentWarAdminService.departmentOptions",
      erro,
    );
  });
});

describe("departmentWarAdminService.create", () => {
  it("rascunho inválido não toca no banco e devolve o motivo", async () => {
    const r = await departmentWarAdminService.create(rascunho({ title: "ab" }));

    expect(r.success).toBe(false);
    expect(r.reason).toContain("título");
    expect(h.state.calls).toHaveLength(0);
  });

  it("cria guerra em rascunho com métricas e departamentos", async () => {
    h.ler("department_wars", { data: { id: "w1" }, error: null });
    h.ler("department_war_metrics", { data: null, error: null });
    h.ler("department_war_departments", { data: null, error: null });
    h.ler("rpc:sync_department_war_headcount", { data: null, error: null });

    const r = await departmentWarAdminService.create(rascunho());

    expect(r).toEqual({ success: true, war_id: "w1" });
    const inserido = h.ops("department_wars", "insert")[0].args[0];
    expect(inserido).toMatchObject({
      title: "Guerra de fim de ano",
      description: "Disputa entre departamentos",
      status: "draft",
      coins_pool: 5000,
      xp_pool: 2000,
    });

    const metricas = h.ops("department_war_metrics", "insert")[0].args[0];
    expect(metricas).toEqual([{ war_id: "w1", metric_key: "xp_ganho", label: "XP ganho", weight: 1 }]);

    const depts = h.ops("department_war_departments", "insert")[0].args[0];
    expect(depts).toEqual([
      { war_id: "w1", department_id: "d1", headcount: 8 },
      { war_id: "w1", department_id: "d2", headcount: 12 },
    ]);

    expect(h.rpcs("sync_department_war_headcount")[0].args[1]).toEqual({ p_war_id: "w1" });
  });

  it("descrição vazia vira null", async () => {
    h.ler("department_wars", { data: { id: "w1" }, error: null });
    h.ler("department_war_metrics", { data: null, error: null });
    h.ler("department_war_departments", { data: null, error: null });
    h.ler("rpc:sync_department_war_headcount", { data: null, error: null });

    await departmentWarAdminService.create(rascunho({ description: "   " }));

    expect(h.ops("department_wars", "insert")[0].args[0].description).toBeNull();
  });

  it("sem métricas não insere a tabela de métricas", async () => {
    h.ler("department_wars", { data: { id: "w1" }, error: null });
    h.ler("department_war_departments", { data: null, error: null });
    h.ler("rpc:sync_department_war_headcount", { data: null, error: null });

    await departmentWarAdminService.create(rascunho({ metrics: [] }));

    expect(h.ops("department_war_metrics", "insert")).toHaveLength(0);
  });

  it("efetivo enviado pelo gestor é substituído pelo do banco depois do sync", async () => {
    h.ler("department_wars", { data: { id: "w1" }, error: null });
    h.ler("department_war_metrics", { data: null, error: null });
    h.ler("department_war_departments", { data: null, error: null });
    h.ler("rpc:sync_department_war_headcount", { data: null, error: null });

    await departmentWarAdminService.create(rascunho());

    const ordem = h.state.calls.map((c: any) => `${c.tabela}:${c.op}`).filter((s: string) => !s.startsWith("rpc:sync") || true);
    const posDepts = ordem.indexOf("department_war_departments:insert");
    const posSync = h.state.calls.findIndex((c: any) => c.op === "rpc");
    expect(posDepts).toBeGreaterThan(-1);
    expect(posSync).toBeGreaterThan(posDepts);
  });

  it("falha ao criar a guerra devolve motivo e não reverte nada", async () => {
    h.ler("department_wars", { data: null, error: { message: "duplicate key" } });

    const r = await departmentWarAdminService.create(rascunho());

    expect(r).toEqual({ success: false, reason: "duplicate key" });
    expect(h.ops("department_wars", "delete")).toHaveLength(0);
  });

  it("sem linha de retorno trata como falha", async () => {
    h.ler("department_wars", { data: null, error: null });

    const r = await departmentWarAdminService.create(rascunho());

    expect(r.success).toBe(false);
    expect(r.reason).toBe("Erro inesperado ao salvar a guerra.");
  });

  it("erro de RLS vira mensagem para o gestor", async () => {
    h.ler("department_wars", { data: null, error: { message: "new row violates row-level security policy" } });

    const r = await departmentWarAdminService.create(rascunho());

    expect(r.reason).toBe("Apenas administradores podem gerenciar guerras.");
  });

  it("falha nas métricas reverte o rascunho", async () => {
    h.ler("department_wars", { data: { id: "w1" }, error: null }, { data: null, error: null });
    h.ler("department_war_metrics", { data: null, error: { message: "check" } });

    const r = await departmentWarAdminService.create(rascunho());

    expect(r).toEqual({ success: false, reason: "check" });
    const del = h.ops("department_wars", "delete");
    expect(del).toHaveLength(1);
    expect(h.ops("department_wars", "eq").at(-1).args).toEqual(["id", "w1"]);
    expect(h.rpcs("sync_department_war_headcount")).toHaveLength(0);
  });

  it("falha nos departamentos reverte o rascunho", async () => {
    h.ler("department_wars", { data: { id: "w1" }, error: null }, { data: null, error: null });
    h.ler("department_war_metrics", { data: null, error: null });
    h.ler("department_war_departments", { data: null, error: { message: "fk" } });

    const r = await departmentWarAdminService.create(rascunho());

    expect(r).toEqual({ success: false, reason: "fk" });
    expect(h.ops("department_wars", "delete")).toHaveLength(1);
  });

  it("erro sem objeto na reversão usa texto padrão", async () => {
    h.ler("department_wars", { data: { id: "w1" }, error: null }, { data: null, error: null });
    h.ler("department_war_metrics", { data: null, error: "string solta" });

    const r = await departmentWarAdminService.create(rascunho());

    expect(r.reason).toBe("Erro inesperado ao salvar a guerra.");
  });
});

describe("departmentWarAdminService.update", () => {
  it("rascunho inválido devolve motivo", async () => {
    const r = await departmentWarAdminService.update("w1", rascunho({ title: "" }));

    expect(r.success).toBe(false);
    expect(h.state.calls).toHaveLength(0);
  });

  it("atualiza apenas a configuração, sem status nem métricas", async () => {
    h.ler("department_wars", { data: null, error: null });

    const r = await departmentWarAdminService.update("w1", rascunho({ title: "Nova guerra" }));

    expect(r).toEqual({ success: true, war_id: "w1" });
    const patch = h.ops("department_wars", "update")[0].args[0];
    expect(patch.title).toBe("Nova guerra");
    expect(patch).not.toHaveProperty("status");
    expect(patch).not.toHaveProperty("metrics");
    expect(patch).not.toHaveProperty("departments");
    expect(h.ops("department_wars", "eq")[0].args).toEqual(["id", "w1"]);
  });

  it("erro devolve motivo em vez de lançar", async () => {
    h.ler("department_wars", { data: null, error: new Error("guerra encerrada") });

    const r = await departmentWarAdminService.update("w1", rascunho());

    expect(r).toEqual({ success: false, reason: "guerra encerrada" });
    expect(espiao.error).toHaveBeenCalledWith(
      "Falha ao atualizar guerra",
      "departmentWarAdminService.update",
      expect.any(Error),
    );
  });
});

describe("departmentWarAdminService.setStatus", () => {
  it("publica a transição pedida", async () => {
    h.ler("department_wars", { data: null, error: null });

    const r = await departmentWarAdminService.setStatus("w1", "running");

    expect(r).toEqual({ success: true, war_id: "w1" });
    expect(h.ops("department_wars", "update")[0].args[0]).toEqual({ status: "running" });
  });

  it("trigger que recusa a transição vira motivo", async () => {
    h.ler("department_wars", { data: null, error: { message: "permission denied for table department_wars" } });

    const r = await departmentWarAdminService.setStatus("w1", "cancelled");

    expect(r.reason).toBe("Apenas administradores podem gerenciar guerras.");
  });
});

describe("departmentWarAdminService.buildDraftFrom", () => {
  it("recria o rascunho a partir da guerra salva", () => {
    const draft = departmentWarAdminService.buildDraftFrom(
      {
        title: "Guerra",
        description: null,
        starts_at: "2026-12-01T12:00:00.000Z",
        ends_at: "2026-12-15T12:00:00.000Z",
        fairness_alpha: 0.4,
        per_user_cap: 3,
        participation_bonus: 0.1,
        coins_pool: 800,
        xp_pool: 400,
        placement_shares: [0.6, 0.4],
        per_member_coins_cap: 50,
      },
      [{ metric_key: "xp_ganho", label: "XP ganho", weight: 2 }],
      [{ department_id: "d1", name: "Comercial", headcount: 8 }],
    );

    expect(draft.title).toBe("Guerra");
    expect(draft.description).toBe("");
    expect(draft.coins_pool).toBe(800);
    expect(draft.metrics).toHaveLength(1);
    expect(draft.departments).toHaveLength(1);
  });

  it("a guerra repetida nasce pronta para salvar: periodo renovado para o futuro", () => {
    const guerra = {
      title: "Guerra de outubro",
      description: "Corrida entre areas",
      starts_at: "2026-10-01T12:00:00.000Z",
      ends_at: "2026-10-15T12:00:00.000Z",
      fairness_alpha: 0.5,
      per_user_cap: 5,
      participation_bonus: 0.2,
      coins_pool: 900,
      xp_pool: 300,
      placement_shares: [0.5, 0.3, 0.2],
      per_member_coins_cap: 40,
    };
    const metrics = [
      { metric_key: "xp_ganho", label: "XP ganho", weight: 2 },
      { metric_key: "tarefa_concluida", label: "Tarefa concluída", weight: 10 },
    ];
    const departamentos = [
      { department_id: "d1", name: "Comercial", headcount: 8 },
      { department_id: "d2", name: "Operacoes", headcount: 12 },
    ];

    const copia = renewWarWindow(
      departmentWarAdminService.buildDraftFrom(guerra, metrics, departamentos),
      new Date("2026-12-01T09:00:00.000Z"),
    );

    expect(copia.title).toBe("Guerra de outubro");
    expect(copia.metrics).toHaveLength(2);
    expect(copia.departments).toHaveLength(2);
    // O novo periodo comeca depois do termino da guerra anterior, nunca no passado.
    expect(new Date(copia.starts_at).getTime()).toBeGreaterThan(
      new Date("2026-10-15T12:00:00.000Z").getTime(),
    );
    expect(new Date(copia.ends_at).getTime() - new Date(copia.starts_at).getTime()).toBe(
      14 * 24 * 60 * 60 * 1000,
    );
    expect(reviewWarDraft(copia).valid).toBe(true);
  });
});
