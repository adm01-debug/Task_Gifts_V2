import { beforeEach, describe, expect, it, vi } from "vitest";
import { boardTrailService } from "@/services/boardTrailService";

const db = vi.hoisted(() => {
  const state: any = { filas: new Map<string, any[]>(), calls: [] as any[], rpcRes: { data: null, error: null } };
  const responder = (chave: string) => {
    const fila = state.filas.get(chave);
    if (fila && fila.length > 0) return fila.shift();
    return { data: null, error: null };
  };
  const builder = (tabela: string) => {
    const b: any = {};
    for (const op of ["select", "eq", "in", "order", "limit", "insert", "update", "delete"]) {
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
      return Promise.resolve(state.rpcRes);
    },
    ler: (t: string, ...rs: any[]) => state.filas.set(t, rs),
  };
});

const espiao = vi.hoisted(() => ({ error: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: db.from, rpc: db.rpc } }));
vi.mock("@/services/loggingService", () => ({ logger: { error: espiao.error, warn: vi.fn() } }));

beforeEach(() => {
  db.state.filas.clear();
  db.state.calls.length = 0;
  db.state.rpcRes = { data: null, error: null };
  espiao.error.mockReset();
});

describe("boardTrailService — leitura", () => {
  it("listTrails só traz trilhas ativas, ordenadas por título", async () => {
    db.ler("board_trails", { data: [{ id: "t1" }], error: null });

    const r = await boardTrailService.listTrails();

    expect(r).toHaveLength(1);
    expect(db.state.calls.find((c: any) => c.op === "eq").args).toEqual(["status", "active"]);
    expect(db.state.calls.find((c: any) => c.op === "order").args).toEqual(["title", { ascending: true }]);
  });

  it("listTrails devolve [] com data null", async () => {
    db.ler("board_trails", { data: null, error: null });
    await expect(boardTrailService.listTrails()).resolves.toEqual([]);
  });

  it("listTrails registra e propaga o erro", async () => {
    const e = new Error("negado");
    db.ler("board_trails", { data: null, error: e });

    await expect(boardTrailService.listTrails()).rejects.toThrow("negado");
    expect(espiao.error).toHaveBeenCalled();
  });

  it("getTrail ordena as casas por posição e mapeia os campos", async () => {
    db.ler("board_trails", {
      data: {
        id: "t1", title: "Trilha",
        board_tiles: [
          { id: "b2", position: 2, tile_type: "bonus", label: "Bônus", coins: 10, xp: 5, move_by: 2, challenge_id: null },
          { id: "b1", position: 1, tile_type: "start", label: "Início", coins: null, xp: null, move_by: null, challenge_id: null },
        ],
      },
      error: null,
    });

    const r = await boardTrailService.getTrail("t1");

    expect(r?.tiles.map((t) => t.position)).toEqual([1, 2]);
    expect(r?.tiles[1]).toMatchObject({ id: "b2", type: "bonus", moveBy: 2, challengeId: null });
  });

  it("getTrail devolve tiles [] quando não há tabuleiro", async () => {
    db.ler("board_trails", { data: { id: "t1", board_tiles: null }, error: null });
    const r = await boardTrailService.getTrail("t1");
    expect(r?.tiles).toEqual([]);
  });

  it("getTrail devolve null quando a trilha não existe", async () => {
    db.ler("board_trails", { data: null, error: null });
    await expect(boardTrailService.getTrail("t1")).resolves.toBeNull();
  });

  it("getPlayerState normaliza campos ausentes", async () => {
    db.ler("board_player_states", { data: { position: 3, checkpoints: null, challenge_attempts: null }, error: null });

    const r = await boardTrailService.getPlayerState("t1");

    expect(r?.checkpoints).toEqual([]);
    expect(r?.challenge_attempts).toBe(0);
  });

  it("getPlayerState devolve null quando não há progresso", async () => {
    db.ler("board_player_states", { data: null, error: null });
    await expect(boardTrailService.getPlayerState("t1")).resolves.toBeNull();
  });

  it("getPlayerState preserva checkpoints existentes", async () => {
    db.ler("board_player_states", { data: { checkpoints: [1, 5], challenge_attempts: 2 }, error: null });
    const r = await boardTrailService.getPlayerState("t1");
    expect(r?.checkpoints).toEqual([1, 5]);
    expect(r?.challenge_attempts).toBe(2);
  });

  it("getChallenge nunca devolve o gabarito e ordena as alternativas", async () => {
    db.ler("quiz_questions", {
      data: {
        id: "q1", question: "?",
        quiz_options: [
          { id: "o2", text: "B", order_index: 1, is_correct: true },
          { id: "o1", text: "A", order_index: null },
        ],
      },
      error: null,
    });

    const r = await boardTrailService.getChallenge("q1");

    expect(r?.options).toEqual([{ id: "o1", text: "A" }, { id: "o2", text: "B" }]);
    expect(db.state.calls.some((c: any) => JSON.stringify(c.args ?? []).includes("is_correct"))).toBe(false);
  });

  it("getChallenge devolve null quando a pergunta não existe", async () => {
    db.ler("quiz_questions", { data: null, error: null });
    await expect(boardTrailService.getChallenge("q1")).resolves.toBeNull();
  });

  it("listAllTrails não filtra status", async () => {
    db.ler("board_trails", { data: null, error: null });

    await expect(boardTrailService.listAllTrails()).resolves.toEqual([]);
    expect(db.state.calls.some((c: any) => c.op === "eq")).toBe(false);
    expect(db.state.calls.find((c: any) => c.op === "order").args).toEqual(["created_at", { ascending: false }]);
  });
});

describe("boardTrailService — RPCs de jogo", () => {
  it("advance envia a chave idempotente", async () => {
    db.state.rpcRes = { data: { position: 4, finished: false }, error: null };

    const r = await boardTrailService.advance("t1", "abc");

    expect(r).toEqual({ position: 4, finished: false });
    expect(db.state.calls.find((c: any) => c.op === "rpc").args)
      .toEqual(["advance_board_trail", { p_trail_id: "t1", p_dedupe_key: "abc" }]);
  });

  it("advance propaga erro", async () => {
    db.state.rpcRes = { data: null, error: new Error("sem limite") };
    await expect(boardTrailService.advance("t1", "k")).rejects.toThrow("sem limite");
  });

  it("resolveChallenge envia opção e chave", async () => {
    db.state.rpcRes = { data: { correct: true }, error: null };

    await boardTrailService.resolveChallenge("t1", "o1", "k1");

    expect(db.state.calls.find((c: any) => c.op === "rpc").args)
      .toEqual(["resolve_board_challenge", { p_trail_id: "t1", p_option_id: "o1", p_dedupe_key: "k1" }]);
  });

  it("resolveChallenge propaga erro", async () => {
    db.state.rpcRes = { data: null, error: new Error("pergunta inválida") };
    await expect(boardTrailService.resolveChallenge("t1", "o1", "k")).rejects.toThrow("pergunta inválida");
  });

  it("getLeaderboard aplica o limite padrão e o informado", async () => {
    db.state.rpcRes = { data: null, error: null };
    await expect(boardTrailService.getLeaderboard("t1")).resolves.toEqual([]);
    expect(db.state.calls.find((c: any) => c.op === "rpc").args[1].p_limit).toBe(50);

    await boardTrailService.getLeaderboard("t1", 5);
    expect(db.state.calls.filter((c: any) => c.op === "rpc")[1].args[1].p_limit).toBe(5);
  });

  it("getChallengeStats devolve [] sem dado", async () => {
    db.state.rpcRes = { data: null, error: null };
    await expect(boardTrailService.getChallengeStats("t1")).resolves.toEqual([]);
  });

  it("getChallengeStats recusa quem não é gestor", async () => {
    db.state.rpcRes = { data: null, error: new Error("not allowed") };
    await expect(boardTrailService.getChallengeStats("t1")).rejects.toThrow("not allowed");
    expect(espiao.error).toHaveBeenCalled();
  });
});

describe("boardTrailService — gestão", () => {
  it("saveTrail repassa todos os parâmetros da RPC", async () => {
    db.state.rpcRes = { data: "t1", error: null };
    const tiles = [{ tile_type: "coins", label: "Moedas", coins: 5, xp: null, move_by: null, challenge_id: null }];

    const id = await boardTrailService.saveTrail({
      trailId: null, title: "Nova", description: null, departmentId: null,
      status: "draft", maxMovesPerDay: 3, tiles: tiles as any,
    });

    expect(id).toBe("t1");
    expect(db.state.calls.find((c: any) => c.op === "rpc").args).toEqual([
      "save_board_trail",
      {
        p_trail_id: null, p_title: "Nova", p_description: null, p_department_id: null,
        p_status: "draft", p_max_moves_per_day: 3, p_tiles: tiles,
      },
    ]);
  });

  it("saveTrail propaga erro de validação do servidor", async () => {
    db.state.rpcRes = { data: null, error: new Error("titulo obrigatorio") };
    await expect(boardTrailService.saveTrail({
      trailId: "t1", title: "", description: null, departmentId: null,
      status: "draft", maxMovesPerDay: 3, tiles: [],
    })).rejects.toThrow("titulo obrigatorio");
  });

  it("deleteTrail propaga erro e resolve sem erro", async () => {
    db.state.rpcRes = { data: null, error: new Error("trilha em andamento") };
    await expect(boardTrailService.deleteTrail("t1")).rejects.toThrow("trilha em andamento");

    db.state.rpcRes = { data: null, error: null };
    await expect(boardTrailService.deleteTrail("t1")).resolves.toBeUndefined();
  });

  it("listStuckPlayers encaminha horas e trilha opcional", async () => {
    db.state.rpcRes = { data: [{ user_id: "u1" }], error: null };

    const r = await boardTrailService.listStuckPlayers(24, null);

    expect(r).toHaveLength(1);
    expect(db.state.calls.find((c: any) => c.op === "rpc").args)
      .toEqual(["list_stuck_board_players", { p_max_hours: 24, p_trail_id: null }]);
  });

  it("unblockPlayers devolve os desbloqueados", async () => {
    db.state.rpcRes = { data: [{ user_id: "u1" }, { user_id: "u2" }], error: null };

    const r = await boardTrailService.unblockPlayers(48, "t1");

    expect(r).toHaveLength(2);
    expect(db.state.calls.find((c: any) => c.op === "rpc").args)
      .toEqual(["unblock_board_players", { p_max_hours: 48, p_trail_id: "t1" }]);
  });

  it("unblockPlayers propaga erro de autorização", async () => {
    db.state.rpcRes = { data: null, error: new Error("admin only") };
    await expect(boardTrailService.unblockPlayers(24, null)).rejects.toThrow("admin only");
  });
});
