import { beforeEach, describe, expect, it, vi } from "vitest";
import { duelsService, JANELA_DESFAZER_DUELO_MS } from "@/services/duelsService";

const db = vi.hoisted(() => {
  const state: any = {
    filas: new Map<string, any[]>(),
    calls: [] as any[],
    respostaRpc: null as { data: unknown; error: unknown } | null,
  };
  const proxima = (tabela: string) => {
    const f = state.filas.get(tabela);
    if (f && f.length > 0) return f.shift();
    return { data: null, error: null };
  };
  const builder = (tabela: string) => {
    const b: any = {};
    for (const op of ["select", "eq", "in", "or", "neq", "order", "limit", "insert", "update", "delete"]) {
      b[op] = (...a: any[]) => { state.calls.push({ op, args: a, tabela }); return b; };
    }
    b.maybeSingle = async () => proxima(tabela);
    b.single = async () => proxima(tabela);
    b.then = (ok: any, err: any) => Promise.resolve(proxima(tabela)).then(ok, err);
    return b;
  };
  return {
    state,
    from: (t: string) => builder(t),
    rpc: (nome: string, args: unknown) => {
      state.calls.push({ op: "rpc", args: [nome, args], tabela: "rpc" });
      return Promise.resolve(state.respostaRpc ?? { data: null, error: null });
    },
    responderRpc: (r: { data: unknown; error: unknown }) => { state.respostaRpc = r; },
    ler: (t: string, ...rs: any[]) => state.filas.set(t, rs),
    daTabela: (t: string) => state.calls.filter((c: any) => c.tabela === t),
    rpcs: () => state.calls.filter((c: any) => c.op === "rpc") as Array<{ args: unknown[] }>,
  };
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: db.from, rpc: db.rpc } }));

const perfis = [
  { id: "u1", display_name: "Ana", avatar_url: null, level: 2, xp: 100 },
  { id: "u2", display_name: "Bia", avatar_url: "a.png", level: 3, xp: 200 },
];

beforeEach(() => {
  db.state.filas.clear();
  db.state.calls.length = 0;
});

type ChamadaDb = { op: string; args: unknown[]; tabela: string };

describe("duelsService — placar em andamento", () => {
  it("leva o XP atual para todos os duelos ativos do usuário", async () => {
    // Na ordem em que o serviço lê: a lista de ativos e depois cada duelo
    // relido pelo updateDuelProgress (um select por id).
    db.ler(
      "direct_duels",
      {
        data: [
          { id: "d1", challenger_id: "u1", opponent_id: "u2" },
          { id: "d2", challenger_id: "u3", opponent_id: "u1" },
        ],
        error: null,
      },
      { data: { id: "d1", challenger_id: "u1", opponent_id: "u2", challenger_xp_start: 100, opponent_xp_start: 200 }, error: null },
      { data: null, error: null },
      { data: { id: "d2", challenger_id: "u3", opponent_id: "u1", challenger_xp_start: 50, opponent_xp_start: 100 }, error: null },
      { data: null, error: null },
    );

    await duelsService.atualizarProgressoDoUsuario("u1", 130);

    const updates = (db.daTabela("direct_duels") as ChamadaDb[]).filter((c) => c.op === "update");
    expect(updates.map((c) => c.args[0])).toEqual([
      { challenger_xp_gained: 30 },
      { opponent_xp_gained: 30 },
    ]);
  });

  it("sem duelo ativo não grava nada", async () => {
    db.ler("direct_duels", { data: [], error: null });

    await duelsService.atualizarProgressoDoUsuario("u1", 999);

    expect((db.daTabela("direct_duels") as ChamadaDb[]).filter((c) => c.op === "update")).toHaveLength(0);
    expect((db.daTabela("direct_duels") as ChamadaDb[]).some((c) => c.op === "eq" && c.args[0] === "status")).toBe(true);
  });
});

describe("duelsService — leitura com perfis", () => {
  it("getUserDuels busca pelos dois lados e anexa os perfis", async () => {
    db.ler("direct_duels", {
      data: [{ id: "d1", challenger_id: "u1", opponent_id: "u2", status: "active" }],
      error: null,
    });
    db.ler("profiles", { data: perfis, error: null });

    const r = await duelsService.getUserDuels("u1");

    expect(db.daTabela("direct_duels").find((c: any) => c.op === "or").args)
      .toEqual(["challenger_id.eq.u1,opponent_id.eq.u1"]);
    expect(r[0].challenger?.display_name).toBe("Ana");
    expect(r[0].opponent?.level).toBe(3);
    expect(r[0].status).toBe("active");
  });

  it("getUserDuels deduplica os ids ao pedir perfis", async () => {
    db.ler("direct_duels", {
      data: [
        { id: "d1", challenger_id: "u1", opponent_id: "u2" },
        { id: "d2", challenger_id: "u2", opponent_id: "u1" },
      ],
      error: null,
    });
    db.ler("profiles", { data: perfis, error: null });

    await duelsService.getUserDuels("u1");

    expect(db.daTabela("profiles").find((c: any) => c.op === "in").args).toEqual(["id", ["u1", "u2"]]);
  });

  it("getUserDuels devolve [] e não anexa perfis sem duelos", async () => {
    db.ler("direct_duels", { data: null, error: null });
    db.ler("profiles", { data: perfis, error: null });

    await expect(duelsService.getUserDuels("u1")).resolves.toEqual([]);
    expect(db.daTabela("profiles").find((c: any) => c.op === "in").args[1]).toEqual([]);
  });

  it("getUserDuels deixa o perfil indefinido quando não encontrado", async () => {
    db.ler("direct_duels", { data: [{ id: "d1", challenger_id: "u9", opponent_id: "u2" }], error: null });
    db.ler("profiles", { data: perfis, error: null });

    const r = await duelsService.getUserDuels("u1");
    expect(r[0].challenger).toBeUndefined();
  });

  it("getUserDuels propaga erro", async () => {
    db.ler("direct_duels", { data: null, error: new Error("rls") });
    await expect(duelsService.getUserDuels("u1")).rejects.toThrow("rls");
  });

  it("getActiveDuel limita a 1 e considera só status em aberto", async () => {
    db.ler("direct_duels", { data: null, error: null });

    await expect(duelsService.getActiveDuel("u1")).resolves.toBeNull();
    const c = db.daTabela("direct_duels");
    expect(c.find((x: any) => x.op === "in").args).toEqual(["status", ["pending", "accepted", "active"]]);
    expect(c.find((x: any) => x.op === "limit").args).toEqual([1]);
  });

  it("getActiveDuel monta os perfis dos dois participantes", async () => {
    db.ler("direct_duels", { data: { id: "d1", challenger_id: "u1", opponent_id: "u2", status: "pending" }, error: null });
    db.ler("profiles", { data: perfis, error: null });

    const r = await duelsService.getActiveDuel("u1");

    expect(r?.opponent?.display_name).toBe("Bia");
    expect(db.daTabela("profiles").find((c: any) => c.op === "in").args).toEqual(["id", ["u1", "u2"]]);
  });

  it("getAllActiveDuels filtra só ativos", async () => {
    db.ler("direct_duels", { data: [], error: null });
    db.ler("profiles", { data: [], error: null });

    await duelsService.getAllActiveDuels();

    expect(db.daTabela("direct_duels").find((c: any) => c.op === "in").args).toEqual(["status", ["active"]]);
  });
});

describe("duelsService — criação", () => {
  it("createDuel congela o XP inicial dos dois lados", async () => {
    db.ler("profiles", { data: [{ id: "u1", xp: 100 }, { id: "u2", xp: 200 }], error: null });
    db.ler("direct_duels", { data: { id: "d1", status: "pending" }, error: null });

    const r = await duelsService.createDuel("u1", "u2", 48, "bora");

    expect(r.id).toBe("d1");
    const ins = db.daTabela("direct_duels").find((c: any) => c.op === "insert").args[0];
    expect(ins).toMatchObject({
      challenger_xp_start: 100, opponent_xp_start: 200,
      duration_hours: 48, message: "bora", status: "pending",
    });
  });

  it("createDuel usa 24h, mensagem nula e XP zero quando não há perfil", async () => {
    db.ler("profiles", { data: null, error: null });
    db.ler("direct_duels", { data: { id: "d1", status: "pending" }, error: null });

    await duelsService.createDuel("u1", "u2");

    const ins = db.daTabela("direct_duels").find((c: any) => c.op === "insert").args[0];
    expect(ins).toMatchObject({ duration_hours: 24, message: null, challenger_xp_start: 0, opponent_xp_start: 0 });
  });

  it("createDuel propaga erro de inserção", async () => {
    db.ler("profiles", { data: [], error: null });
    db.ler("direct_duels", { data: null, error: new Error("duelo duplicado") });

    await expect(duelsService.createDuel("u1", "u2")).rejects.toThrow("duelo duplicado");
  });
});

describe("duelsService — ciclo de vida", () => {
  it("acceptDuel calcula o fim a partir da duração", async () => {
    db.ler("direct_duels",
      { data: { duration_hours: 2, challenger_id: "u1", opponent_id: "u2" }, error: null },
      { data: { id: "d1", status: "active" }, error: null },
    );
    db.ler("profiles", { data: [{ id: "u1", xp: 150 }, { id: "u2", xp: 250 }], error: null });

    const r = await duelsService.acceptDuel("d1");

    expect(r.status).toBe("active");
    const upd = db.daTabela("direct_duels").filter((c: any) => c.op === "update")[0].args[0];
    const diff = Date.parse(upd.ends_at) - Date.parse(upd.starts_at);
    expect(diff).toBe(2 * 60 * 60 * 1000);
    expect(upd).toMatchObject({ status: "active", challenger_xp_start: 150, opponent_xp_start: 250 });
  });

  it("acceptDuel recusa duelo inexistente", async () => {
    db.ler("direct_duels", { data: null, error: null });
    await expect(duelsService.acceptDuel("d1")).rejects.toThrow("Duelo não encontrado.");
  });

  it("declineDuel e cancelDuel mudam o status", async () => {
    db.ler("direct_duels", { data: { id: "d1", status: "declined" }, error: null });
    await expect(duelsService.declineDuel("d1")).resolves.toMatchObject({ status: "declined" });

    db.ler("direct_duels", { data: { id: "d1", status: "cancelled" }, error: null });
    await expect(duelsService.cancelDuel("d1")).resolves.toMatchObject({ status: "cancelled" });

    expect(db.daTabela("direct_duels")[0].args[0]).toEqual({ status: "declined" });
    expect(db.daTabela("direct_duels")[3].args[0]).toEqual({ status: "cancelled" });
  });

  it("declineDuel propaga erro", async () => {
    db.ler("direct_duels", { data: null, error: new Error("sem permissao") });
    await expect(duelsService.declineDuel("d1")).rejects.toThrow("sem permissao");
  });
});

describe("duelsService — desfazer", () => {
  const recente = () => new Date(Date.now() - 1000).toISOString();
  const antigo = () => new Date(Date.now() - JANELA_DESFAZER_DUELO_MS - 5000).toISOString();

  it("restaura recusa para pendente dentro da janela", async () => {
    db.ler("direct_duels",
      { data: { id: "d1", status: "declined", challenger_id: "u1", opponent_id: "u2", updated_at: recente() }, error: null },
      { data: { id: "d1", status: "pending" }, error: null },
    );

    const r = await duelsService.restoreDuel("d1", "recusar", "u1");

    expect(r.status).toBe("pending");
    const upd = db.daTabela("direct_duels").filter((c: any) => c.op === "update")[0].args[0];
    expect(upd.status).toBe("pending");
    expect(upd.updated_at).toBeTruthy();
  });

  it("restaura cancelamento para pendente", async () => {
    db.ler("direct_duels",
      { data: { id: "d1", status: "cancelled", challenger_id: "u1", opponent_id: "u2", updated_at: recente() }, error: null },
      { data: { id: "d1", status: "pending" }, error: null },
    );

    await expect(duelsService.restoreDuel("d1", "cancelar", "u2")).resolves.toMatchObject({ status: "pending" });
  });

  it("recusa quando o status já mudou", async () => {
    db.ler("direct_duels", {
      data: { id: "d1", status: "active", challenger_id: "u1", opponent_id: "u2", updated_at: recente() },
      error: null,
    });

    await expect(duelsService.restoreDuel("d1", "recusar", "u1")).rejects.toThrow("mudou");
  });

  it("recusa quem não participa do duelo", async () => {
    db.ler("direct_duels", {
      data: { id: "d1", status: "declined", challenger_id: "u1", opponent_id: "u2", updated_at: recente() },
      error: null,
    });

    await expect(duelsService.restoreDuel("d1", "recusar", "u9")).rejects.toThrow("mudou");
  });

  it("recusa fora da janela de desfazer", async () => {
    db.ler("direct_duels", {
      data: { id: "d1", status: "declined", challenger_id: "u1", opponent_id: "u2", updated_at: antigo() },
      error: null,
    });

    await expect(duelsService.restoreDuel("d1", "recusar", "u1")).rejects.toThrow("Passou do tempo");
  });

  it("recusa data inválida", async () => {
    db.ler("direct_duels", {
      data: { id: "d1", status: "declined", challenger_id: "u1", opponent_id: "u2", updated_at: "ontem" },
      error: null,
    });

    await expect(duelsService.restoreDuel("d1", "recusar", "u1")).rejects.toThrow("Passou do tempo");
  });

  it("recusa quando o update não retorna linha (corrida)", async () => {
    db.ler("direct_duels",
      { data: { id: "d1", status: "declined", challenger_id: "u1", opponent_id: "u2", updated_at: recente() }, error: null },
      { data: null, error: null },
    );

    await expect(duelsService.restoreDuel("d1", "recusar", "u1")).rejects.toThrow("mudou");
  });

  it("propaga erro de leitura", async () => {
    db.ler("direct_duels", { data: null, error: new Error("offline") });
    await expect(duelsService.restoreDuel("d1", "recusar", "u1")).rejects.toThrow("offline");
  });
});

describe("duelsService — progresso e conclusão", () => {
  it("updateDuelProgress grava o ganho do desafiante", async () => {
    db.ler("direct_duels",
      { data: { challenger_id: "u1", opponent_id: "u2", challenger_xp_start: 100, opponent_xp_start: 200 }, error: null },
      { data: null, error: null },
    );

    await duelsService.updateDuelProgress("d1", "u1", 140);

    expect(db.daTabela("direct_duels").filter((c: any) => c.op === "update")[0].args[0])
      .toEqual({ challenger_xp_gained: 40 });
  });

  it("updateDuelProgress grava o ganho do oponente", async () => {
    db.ler("direct_duels",
      { data: { challenger_id: "u1", opponent_id: "u2", challenger_xp_start: 100, opponent_xp_start: 200 }, error: null },
      { data: null, error: null },
    );

    await duelsService.updateDuelProgress("d1", "u2", 250);

    expect(db.daTabela("direct_duels").filter((c: any) => c.op === "update")[0].args[0])
      .toEqual({ opponent_xp_gained: 50 });
  });

  it("updateDuelProgress nunca grava ganho negativo", async () => {
    db.ler("direct_duels",
      { data: { challenger_id: "u1", opponent_id: "u2", challenger_xp_start: 100, opponent_xp_start: 200 }, error: null },
      { data: null, error: null },
    );

    await duelsService.updateDuelProgress("d1", "u1", 50);

    expect(db.daTabela("direct_duels").filter((c: any) => c.op === "update")[0].args[0])
      .toEqual({ challenger_xp_gained: 0 });
  });

  it("updateDuelProgress ignora duelo inexistente", async () => {
    db.ler("direct_duels", { data: null, error: null });

    await expect(duelsService.updateDuelProgress("d1", "u1", 10)).resolves.toBeUndefined();
    expect(db.daTabela("direct_duels").some((c: any) => c.op === "update")).toBe(false);
  });

  it("completeDuel encerra e paga no servidor e relê o duelo", async () => {
    db.responderRpc({
      data: [{ id: "d1", status: "completed", winner_id: "u1", xp_pago: 150, coins_pago: 75 }],
      error: null,
    });
    db.ler("direct_duels", {
      data: { id: "d1", status: "completed", winner_id: "u1", xp_reward: 150, coin_reward: 75 },
      error: null,
    });

    const r = await duelsService.completeDuel("d1");

    expect(db.rpcs()[0].args).toEqual(["settle_duel", { p_duel_id: "d1" }]);
    expect(r.winner_id).toBe("u1");
    expect(r.status).toBe("completed");
    expect(r.xp_reward).toBe(150);
  });

  it("completeDuel propaga o erro do servidor sem reler o duelo", async () => {
    db.responderRpc({ data: null, error: new Error("duelo nao encontrado") });

    await expect(duelsService.completeDuel("d1")).rejects.toThrow("duelo nao encontrado");
    expect(db.daTabela("direct_duels")).toHaveLength(0);
  });

  it("settleDueDuels encerra os vencidos e alimenta o progresso dos que estão em prazo", async () => {
    const emPrazo = {
      id: "novo",
      status: "active",
      challenger_id: "u1",
      opponent_id: "u2",
      challenger_xp_start: 100,
      opponent_xp_start: 200,
      ends_at: new Date(Date.now() + 3_600_000).toISOString(),
    };

    db.ler("direct_duels",
      {
        data: [
          {
            id: "velho",
            status: "active",
            challenger_id: "u1",
            opponent_id: "u2",
            ends_at: new Date(Date.now() - 60_000).toISOString(),
          },
          emPrazo,
        ],
        error: null,
      },
      { data: emPrazo, error: null },  // updateDuelProgress: lê o duelo
      { data: null, error: null },     // updateDuelProgress: grava o ganho
    );
    db.responderRpc({
      data: [{ id: "velho", status: "completed", winner_id: "u1", xp_pago: 150, coins_pago: 75 }],
      error: null,
    });

    const encerrados = await duelsService.settleDueDuels("u1", 250);

    expect(db.rpcs()).toHaveLength(1);
    expect(db.rpcs()[0].args).toEqual(["settle_duel", { p_duel_id: "velho" }]);
    expect(encerrados).toEqual([expect.objectContaining({ id: "velho", status: "completed", xp_pago: 150 })]);
    expect(db.daTabela("direct_duels").find((c: any) => c.op === "update").args[0])
      .toEqual({ challenger_xp_gained: 150 });
  });

  it("settleDueDuels não faz nada sem duelo ativo", async () => {
    db.ler("direct_duels", { data: null, error: null });

    await expect(duelsService.settleDueDuels("u1", 10)).resolves.toEqual([]);
    expect(db.rpcs()).toHaveLength(0);
  });

  it("settleDueDuels propaga o erro da leitura", async () => {
    db.ler("direct_duels", { data: null, error: new Error("rls") });

    await expect(duelsService.settleDueDuels("u1", 10)).rejects.toThrow("rls");
  });

  it("getPotentialOpponents exclui o próprio usuário e limita a 20", async () => {
    db.ler("profiles", { data: perfis, error: null });

    const r = await duelsService.getPotentialOpponents("u1");

    expect(r).toHaveLength(2);
    expect(db.daTabela("profiles").find((c: any) => c.op === "neq").args).toEqual(["id", "u1"]);
    expect(db.daTabela("profiles").find((c: any) => c.op === "order").args).toEqual(["xp", { ascending: false }]);
    expect(db.daTabela("profiles").find((c: any) => c.op === "limit").args).toEqual([20]);
  });

  it("getPotentialOpponents devolve [] sem dado e propaga erro", async () => {
    db.ler("profiles", { data: null, error: null });
    await expect(duelsService.getPotentialOpponents("u1")).resolves.toEqual([]);

    db.ler("profiles", { data: null, error: new Error("rls") });
    await expect(duelsService.getPotentialOpponents("u1")).rejects.toThrow("rls");
  });
});
