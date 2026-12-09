import { beforeEach, describe, expect, it, vi } from "vitest";
import { leaguesService } from "@/services/leaguesService";
import { semanaLocal } from "@/lib/semanaLiga";

const db = vi.hoisted(() => {
  const state: any = {
    filas: new Map<string, any[]>(),
    calls: [] as any[],
    user: { id: "u1", email: "ana@promo.com" } as any,
  };
  const responder = (chave: string) => {
    const fila = state.filas.get(chave);
    if (fila && fila.length > 0) return fila.shift();
    return { data: null, error: null };
  };
  const builder = (tabela: string) => {
    const b: any = {};
    for (const op of ["select", "eq", "in", "order", "limit", "insert", "update", "delete", "upsert"]) {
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
    auth: { getUser: async () => ({ data: { user: state.user } }) },
    ler: (t: string, ...rs: any[]) => state.filas.set(t, rs),
  };
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: db.from, auth: db.auth } }));

const bronze = { id: "L1", name: "Bronze", tier: 1, promotion_slots: 10, demotion_slots: 0 };
const userLeague = { id: "ul1", user_id: "u1", league_id: "L1", weekly_xp: 0 };

beforeEach(() => {
  db.state.filas.clear();
  db.state.calls.length = 0;
  db.state.user = { id: "u1", email: "ana@promo.com" };
  vi.restoreAllMocks();
});

describe("leaguesService", () => {
  it("getAllLeagues ordena por tier", async () => {
    db.ler("leagues", { data: [bronze], error: null });
    await expect(leaguesService.getAllLeagues()).resolves.toHaveLength(1);
    expect(db.state.calls.find((c: any) => c.op === "order").args).toEqual(["tier", { ascending: true }]);
  });

  it("getAllLeagues devolve [] com data null", async () => {
    db.ler("leagues", { data: null, error: null });
    await expect(leaguesService.getAllLeagues()).resolves.toEqual([]);
  });

  it("getMyLeague sem usuário logado devolve null", async () => {
    db.state.user = null;
    await expect(leaguesService.getMyLeague()).resolves.toBeNull();
    expect(db.state.calls).toHaveLength(0);
  });

  it("getMyLeague devolve a liga existente", async () => {
    db.ler("user_leagues", { data: { ...userLeague, league: bronze }, error: null });
    const r = await leaguesService.getMyLeague();
    expect(r?.league?.name).toBe("Bronze");
  });

  it("getMyLeague cria a liga inicial quando o usuário não tem nenhuma", async () => {
    db.ler("user_leagues",
      { data: null, error: null },                      // leitura inicial
      { data: null, error: null },                      // insert
      { data: { ...userLeague, league: bronze }, error: null }); // read back
    db.ler("leagues", { data: bronze, error: null });
    db.ler("league_history", { data: null, error: null }, { data: null, error: null });

    const r = await leaguesService.getMyLeague();

    expect(r?.league?.name).toBe("Bronze");
    expect(db.state.calls.some((c: any) => c.tabela === "league_history" && c.op === "insert")).toBe(true);
  });

  it("initializeUserLeague lança quando não existe a liga Bronze", async () => {
    db.ler("leagues", { data: null, error: null });
    await expect(leaguesService.initializeUserLeague("u1")).rejects.toThrow("Liga Bronze não encontrada.");
  });

  it("initializeUserLeague tolera corrida (23505) no insert do vínculo", async () => {
    db.ler("leagues", { data: bronze, error: null });
    db.ler("user_leagues",
      { data: null, error: { code: "23505", message: "duplicado" } },
      { data: { ...userLeague, league: bronze }, error: null });
    db.ler("league_history", { data: { id: "h1" }, error: null });

    const r = await leaguesService.initializeUserLeague("u1");

    expect(r.league_id).toBe("L1");
    expect(db.state.calls.some((c: any) => c.tabela === "league_history" && c.op === "insert")).toBe(false);
  });

  it("initializeUserLeague propaga erro de insert que não é corrida", async () => {
    db.ler("leagues", { data: bronze, error: null });
    db.ler("user_leagues", { data: null, error: { code: "23503", message: "fk violada" } });

    await expect(leaguesService.initializeUserLeague("u1")).rejects.toMatchObject({ code: "23503" });
  });

  it("ensureProfile faz upsert ignorando duplicados", async () => {
    db.ler("profiles", { data: null, error: null });

    await leaguesService.ensureProfile("u1");

    const up = db.state.calls.find((c: any) => c.op === "upsert");
    expect(up.args[0]).toMatchObject({ id: "u1", email: "ana@promo.com", display_name: "ana" });
    expect(up.args[1]).toEqual({ onConflict: "id", ignoreDuplicates: true });
  });

  it("ensureProfile usa e-mail vazio quando não há e-mail", async () => {
    db.state.user = { id: "u1", email: null };
    db.ler("profiles", { data: null, error: null });

    await leaguesService.ensureProfile("u1");

    const up = db.state.calls.find((c: any) => c.op === "upsert");
    expect(up.args[0].display_name).toBe("user");
  });

  it("ensureProfile não bloqueia quando o upsert falha", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    db.ler("profiles", { data: null, error: new Error("negado") });

    await expect(leaguesService.ensureProfile("u1")).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalled();
  });

  it("getLeagueLeaderboard ordena por XP com desempate estável", async () => {
    db.ler("user_leagues", { data: [userLeague], error: null });

    await leaguesService.getLeagueLeaderboard("L1", 20);

    const orders = db.state.calls.filter((c: any) => c.op === "order").map((c: any) => c.args);
    expect(orders[0]).toEqual(["weekly_xp", { ascending: false }]);
    expect(orders[1]).toEqual(["created_at", { ascending: true }]);
    expect(orders[2]).toEqual(["user_id", { ascending: true }]);
    expect(db.state.calls.find((c: any) => c.op === "limit").args[0]).toBe(20);
  });

  it("getMyLeagueHistory sem usuário devolve []", async () => {
    db.state.user = null;
    await expect(leaguesService.getMyLeagueHistory()).resolves.toEqual([]);
  });

  it("getMyLeagueHistory usa o limite recebido", async () => {
    db.ler("league_history", { data: null, error: null });

    await expect(leaguesService.getMyLeagueHistory(3)).resolves.toEqual([]);
    expect(db.state.calls.find((c: any) => c.op === "limit").args[0]).toBe(3);
  });

  it("addWeeklyXP soma ao total existente", async () => {
    db.ler("user_leagues",
      { data: { weekly_xp: 40 }, error: null },
      { data: null, error: null });

    await leaguesService.addWeeklyXP("u1", 15);

    const upd = db.state.calls.find((c: any) => c.op === "update");
    expect(upd.args[0]).toEqual({ weekly_xp: 55 });
  });

  it("addWeeklyXP trata weekly_xp nulo como zero", async () => {
    db.ler("user_leagues", { data: { weekly_xp: null }, error: null }, { data: null, error: null });

    await leaguesService.addWeeklyXP("u1", 7);

    expect(db.state.calls.find((c: { op: string; args: unknown[] }) => c.op === "update").args[0]).toEqual({ weekly_xp: 7 });
  });

  it("addWeeklyXP recomeça o contador quando o ciclo virou semana", async () => {
    const semanaPassada = semanaLocal(new Date(Date.now() - 7 * 24 * 60 * 60 * 1000));
    db.ler("user_leagues",
      { data: { weekly_xp: 400, week_start: semanaPassada }, error: null },
      { data: null, error: null });

    await leaguesService.addWeeklyXP("u1", 25);

    expect(db.state.calls.find((c: { op: string; args: unknown[] }) => c.op === "update").args[0])
      .toEqual({ weekly_xp: 25, week_start: semanaLocal() });
  });

  it("addWeeklyXP mantém a soma dentro do mesmo ciclo", async () => {
    db.ler("user_leagues",
      { data: { weekly_xp: 40, week_start: semanaLocal() }, error: null },
      { data: null, error: null });

    await leaguesService.addWeeklyXP("u1", 10);

    expect(db.state.calls.find((c: { op: string; args: unknown[] }) => c.op === "update").args[0]).toEqual({ weekly_xp: 50 });
  });

  it("addWeeklyXP inicializa a liga e reaplica quando não há vínculo", async () => {
    db.ler("user_leagues",
      { data: null, error: null },                                 // leitura
      { data: null, error: null },                                 // insert do initialize
      { data: { ...userLeague, league: bronze }, error: null },    // read back
      { data: { weekly_xp: 0 }, error: null },                     // leitura do retry
      { data: null, error: null });                                // update
    db.ler("leagues", { data: bronze, error: null });
    db.ler("league_history", { data: { id: "h1" }, error: null });

    await leaguesService.addWeeklyXP("u1", 5);

    const upd = db.state.calls.find((c: any) => c.op === "update" && c.tabela === "user_leagues");
    expect(upd.args[0]).toEqual({ weekly_xp: 5 });
  });

  it("getPromotionZone limita pelos slots de promoção", async () => {
    db.ler("leagues", { data: { promotion_slots: 3 }, error: null });
    db.ler("user_leagues", { data: null, error: null });

    await expect(leaguesService.getPromotionZone("L1")).resolves.toEqual([]);
    expect(db.state.calls.find((c: any) => c.op === "limit").args[0]).toBe(3);
  });

  it("getPromotionZone devolve [] quando a liga não existe", async () => {
    db.ler("leagues", { data: null, error: null });

    await expect(leaguesService.getPromotionZone("L1")).resolves.toEqual([]);
    expect(db.state.calls.some((c: any) => c.tabela === "user_leagues")).toBe(false);
  });

  it("getDemotionZone devolve [] quando não há slots de rebaixamento", async () => {
    db.ler("leagues", { data: { demotion_slots: 0 }, error: null });

    await expect(leaguesService.getDemotionZone("L1")).resolves.toEqual([]);
    expect(db.state.calls.some((c: any) => c.tabela === "user_leagues")).toBe(false);
  });

  it("getDemotionZone ordena ao contrário do ranking", async () => {
    db.ler("leagues", { data: { demotion_slots: 5 }, error: null });
    db.ler("user_leagues", { data: null, error: null });

    await leaguesService.getDemotionZone("L1");

    const orders = db.state.calls.filter((c: any) => c.op === "order").map((c: any) => c.args);
    expect(orders).toContainEqual(["weekly_xp", { ascending: true }]);
  });

  it("createLeague insere e devolve a linha criada", async () => {
    db.ler("leagues", { data: bronze, error: null });

    const r = await leaguesService.createLeague({ name: "Bronze", tier: 1 } as any);

    expect(r).toEqual(bronze);
    expect(db.state.calls.find((c: any) => c.op === "insert").args[0]).toMatchObject({ name: "Bronze" });
  });

  it("createLeague propaga erro", async () => {
    db.ler("leagues", { data: null, error: new Error("negado") });
    await expect(leaguesService.createLeague({} as any)).rejects.toThrow("negado");
  });

  it("updateLeague aplica patch e devolve a linha", async () => {
    db.ler("leagues", { data: { ...bronze, promotion_slots: 5 }, error: null });

    const r = await leaguesService.updateLeague("L1", { promotion_slots: 5 });

    expect(r.promotion_slots).toBe(5);
    expect(db.state.calls.find((c: any) => c.op === "eq").args).toEqual(["id", "L1"]);
  });

  it("deleteLeague propaga erro", async () => {
    db.ler("leagues", { data: null, error: new Error("tem vínculos") });
    await expect(leaguesService.deleteLeague("L1")).rejects.toThrow("tem vínculos");
  });

  it("deleteLeague sem erro resolve", async () => {
    db.ler("leagues", { data: null, error: null });
    await expect(leaguesService.deleteLeague("L1")).resolves.toBeUndefined();
  });
});
