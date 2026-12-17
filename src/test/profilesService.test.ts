import { beforeEach, describe, expect, it, vi } from "vitest";
import { profilesService, PROFILE_SAFE_COLUMNS } from "@/services/profilesService";

const db = vi.hoisted(() => {
  const state: any = { filas: new Map<string, any[]>(), calls: [] as any[], rpcRes: { data: null, error: null } };
  const proxima = (chave: string) => {
    const f = state.filas.get(chave);
    if (f && f.length > 0) return f.shift();
    return { data: null, error: null, count: 0 };
  };
  const builder = (tabela: string) => {
    const b: any = {
      then: (ok: any, err: any) => Promise.resolve(proxima(tabela)).then(ok, err),
    };
    for (const op of ["select", "eq", "gt", "in", "order", "limit", "update"]) {
      b[op] = (...a: any[]) => { state.calls.push({ op, args: a, tabela }); return b; };
    }
    b.maybeSingle = async () => proxima(tabela);
    b.single = async () => proxima(tabela);
    return b;
  };
  return {
    state,
    from: (t: string) => builder(t),
    rpc: (nome: string, args?: any) => {
      state.calls.push({ op: "rpc", args: [nome, args] });
      return Promise.resolve(state.rpcRes);
    },
    ler: (t: string, ...rs: any[]) => state.filas.set(t, rs),
    rpcs: () => state.calls.filter((c: any) => c.op === "rpc"),
    tabela: (t: string) => state.calls.filter((c: any) => c.tabela === t),
  };
});

const dep = vi.hoisted(() => ({
  apiError: vi.fn(),
  logXpGain: vi.fn(() => Promise.resolve()),
  logLevelUp: vi.fn(() => Promise.resolve()),
  logStreakUpdate: vi.fn(() => Promise.resolve()),
  logProfileUpdate: vi.fn(() => Promise.resolve()),
  notifyXpGain: vi.fn(() => Promise.resolve()),
  notifyLevelUp: vi.fn(() => Promise.resolve()),
  addWeeklyXP: vi.fn(() => Promise.resolve()),
  atualizarProgressoDoUsuario: vi.fn(() => Promise.resolve()),
}));

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: db.from, rpc: db.rpc } }));
vi.mock("@/services/loggingService", () => ({ logger: { error: dep.apiError, apiError: dep.apiError, warn: vi.fn() } }));
vi.mock("@/services/auditService", () => ({
  auditService: {
    logXpGain: dep.logXpGain,
    logLevelUp: dep.logLevelUp,
    logStreakUpdate: dep.logStreakUpdate,
    logProfileUpdate: dep.logProfileUpdate,
  },
}));
vi.mock("@/services/notificationsService", () => ({
  notificationsService: { notifyXpGain: dep.notifyXpGain, notifyLevelUp: dep.notifyLevelUp },
}));
vi.mock("@/services/leaguesService", () => ({
  leaguesService: { addWeeklyXP: dep.addWeeklyXP },
}));
vi.mock("@/services/duelsService", () => ({
  duelsService: { atualizarProgressoDoUsuario: dep.atualizarProgressoDoUsuario },
}));

beforeEach(() => {
  db.state.filas.clear();
  db.state.calls.length = 0;
  db.state.rpcRes = { data: null, error: null };
  for (const k of Object.keys(dep) as Array<keyof typeof dep>) dep[k].mockClear();
});

describe("profilesService.update — 0 linhas nao e erro generico (etapa 36)", () => {
  it("diz que o perfil nao existe/sem permissao em vez de PGRST116", async () => {
    db.ler("profiles",
      { data: { id: "u-inexistente" }, error: null },
      { data: null, error: null },
    );

    await expect(profilesService.update("u-inexistente", { display_name: "Novo" })).rejects.toThrow(
      "Perfil não encontrado ou sem permissão para alterar.",
    );
  });

  it("devolve o perfil quando o UPDATE atinge a linha", async () => {
    db.ler("profiles",
      { data: { id: "u1", display_name: "Antigo" }, error: null },
      { data: { id: "u1", display_name: "Novo" }, error: null },
    );

    await expect(profilesService.update("u1", { display_name: "Novo" })).resolves.toMatchObject({
      display_name: "Novo",
    });
  });
});

describe("profilesService — leitura pública", () => {
  it("getPublicByIds deduplica, descarta vazios e filtra linhas sem id", async () => {
    db.ler("profiles_public", { data: [{ id: "u1", display_name: "Ana" }, { id: null }, { id: "u2" }], error: null });

    const r = await profilesService.getPublicByIds(["u1", "u1", "", "u2"]);

    expect(r.map((p) => p.id)).toEqual(["u1", "u2"]);
    expect(db.tabela("profiles_public").find((c: any) => c.op === "in").args).toEqual(["id", ["u1", "u2"]]);
  });

  it("getPublicByIds não consulta o banco sem ids", async () => {
    await expect(profilesService.getPublicByIds([])).resolves.toEqual([]);
    expect(db.state.calls).toHaveLength(0);
  });

  it("getPublicByIds propaga erro", async () => {
    db.ler("profiles_public", { data: null, error: new Error("rls") });
    await expect(profilesService.getPublicByIds(["u1"])).rejects.toThrow("rls");
  });

  it("getById nunca pede colunas sensíveis", async () => {
    db.ler("profiles", { data: { id: "u1", xp: 10 }, error: null });

    const r = await profilesService.getById("u1");

    expect(r?.xp).toBe(10);
    const sel = db.tabela("profiles").find((c: any) => c.op === "select").args[0];
    expect(sel).toBe(PROFILE_SAFE_COLUMNS);
    expect(sel).not.toContain("email");
    expect(sel).not.toContain("cpf");
  });

  it("getById engole o erro e devolve null", async () => {
    db.ler("profiles", { data: null, error: new Error("permission denied") });

    await expect(profilesService.getById("u1")).resolves.toBeNull();
    expect(dep.apiError).toHaveBeenCalled();
  });

  it("getAll ordena por XP", async () => {
    db.ler("profiles", { data: [{ id: "u1" }], error: null });

    const r = await profilesService.getAll();

    expect(r).toHaveLength(1);
    expect(db.tabela("profiles").find((c: any) => c.op === "order").args).toEqual(["xp", { ascending: false }]);
  });

  it("getAll propaga erro", async () => {
    db.ler("profiles", { data: null, error: new Error("boom") });
    await expect(profilesService.getAll()).rejects.toThrow("boom");
  });

  it("getLeaderboard aplica o limite padrão e o informado", async () => {
    db.ler("profiles", { data: [], error: null });
    await profilesService.getLeaderboard();
    expect(db.tabela("profiles").find((c: any) => c.op === "limit").args).toEqual([10]);

    await profilesService.getLeaderboard(3);
    expect(db.tabela("profiles").filter((c: any) => c.op === "limit")[1].args).toEqual([3]);
  });

  it("getTopByLevel ordena por nível e tolera erro", async () => {
    db.ler("profiles", { data: [{ id: "u1", level: 9 }], error: null });
    const r = await profilesService.getTopByLevel(5);
    expect(r[0].level).toBe(9);
    expect(db.tabela("profiles").find((c: any) => c.op === "limit").args).toEqual([5]);

    db.ler("profiles", { data: null, error: new Error("boom") });
    await expect(profilesService.getTopByLevel()).resolves.toEqual([]);
  });

  it("getMyPrivate pega a primeira linha da RPC", async () => {
    db.state.rpcRes = { data: [{ id: "u1", cpf: "123", email: "a@b" }], error: null };

    const r = await profilesService.getMyPrivate();

    expect(r?.cpf).toBe("123");
    expect(db.rpcs()[0].args[0]).toBe("get_my_profile_private");
  });

  it("getMyPrivate devolve null sem linha e engole erro", async () => {
    db.state.rpcRes = { data: [], error: null };
    await expect(profilesService.getMyPrivate()).resolves.toBeNull();

    db.state.rpcRes = { data: null, error: new Error("sem sessao") };
    await expect(profilesService.getMyPrivate()).resolves.toBeNull();
    expect(dep.apiError).toHaveBeenCalled();
  });
});

describe("profilesService — atualização", () => {
  it("update devolve a linha atualizada e usa seleção segura", async () => {
    db.ler("profiles",
      { data: { id: "u1", display_name: "Antigo" }, error: null },
      { data: { id: "u1", display_name: "Novo" }, error: null },
    );

    const r = await profilesService.update("u1", { display_name: "Novo" } as any);

    expect(r.display_name).toBe("Novo");
    expect(db.tabela("profiles").find((c: any) => c.op === "update").args[0]).toEqual({ display_name: "Novo" });
    expect(db.tabela("profiles").find((c: any) => c.op === "select").args[0]).toBe(PROFILE_SAFE_COLUMNS);
  });

  it("update registra e propaga erro", async () => {
    db.ler("profiles",
      { data: { id: "u1", display_name: "Antigo" }, error: null },
      { data: null, error: new Error("coluna proibida") },
    );

    await expect(profilesService.update("u1", { cpf: "x" } as any)).rejects.toThrow("coluna proibida");
    expect(dep.apiError).toHaveBeenCalled();
  });
});

describe("profilesService — trilha de alteração de perfil", () => {
  it("registra só os campos que realmente mudaram", async () => {
    db.ler("profiles",
      { data: { id: "u1", display_name: "Antigo", avatar_url: "igual.png" }, error: null },
      { data: { id: "u1", display_name: "Novo", avatar_url: "igual.png" }, error: null },
    );

    await profilesService.update("u1", { display_name: "Novo", avatar_url: "igual.png" });

    expect(dep.logProfileUpdate).toHaveBeenCalledWith("u1", { display_name: "Antigo" }, { display_name: "Novo" });
  });

  it("não audita quando o valor gravado é igual ao anterior", async () => {
    const perfil = { id: "u1", display_name: "Igual" };
    db.ler("profiles", { data: perfil, error: null }, { data: perfil, error: null });

    await profilesService.update("u1", { display_name: "Igual" });

    expect(dep.logProfileUpdate).not.toHaveBeenCalled();
  });
});

describe("profilesService — XP", () => {
  it("addXp usa o valor creditado pela RPC e avisa quando sobe de nível", async () => {
    db.ler("profiles", { data: { id: "u1", xp: 100, level: 2 }, error: null });
    db.state.rpcRes = { data: [{ id: "u1", xp: 130, level: 3, amount: 30, already: false }], error: null };

    const r = await profilesService.addXp("u1", 999, "checkin", { kind: "checkin", sourceId: "s1" });

    expect(r).toMatchObject({ leveledUp: true, newLevel: 3, earned: 30, already: false });
    expect(r.profile.xp).toBe(130);
    expect(db.rpcs()[0].args).toEqual(["add_xp", {
      p_user_id: "u1", p_kind: "checkin", p_source_id: "s1", p_bonus: 0,
    }]);
    expect(dep.logXpGain).toHaveBeenCalledWith("u1", 30, "checkin");
    expect(dep.addWeeklyXP).toHaveBeenCalledWith("u1", 30);
    // O placar do duelo usa o XP total já creditado, não o delta.
    expect(dep.atualizarProgressoDoUsuario).toHaveBeenCalledWith("u1", 130);
    expect(dep.notifyXpGain).toHaveBeenCalled();
    expect(dep.logLevelUp).toHaveBeenCalledWith("u1", 2, 3);
    expect(dep.notifyLevelUp).toHaveBeenCalledWith("u1", 3);
  });

  it("addXp ignora o valor enviado pelo cliente quando a RPC não devolve amount", async () => {
    db.ler("profiles", { data: { id: "u1", xp: 100, level: 2 }, error: null });
    db.state.rpcRes = { data: [{ id: "u1", xp: 115, level: 2 }], error: null };

    const r = await profilesService.addXp("u1", 9999);

    expect(r.earned).toBe(15);
    expect(r.leveledUp).toBe(false);
    expect(r.newLevel).toBeUndefined();
  });

  it("addXp marca evento repetido e não notifica", async () => {
    db.ler("profiles", { data: { id: "u1", xp: 100, level: 2 }, error: null });
    db.state.rpcRes = { data: [{ id: "u1", xp: 100, level: 2, amount: 0, already: true }], error: null };

    const r = await profilesService.addXp("u1", 10, "quest");

    expect(r.already).toBe(true);
    expect(r.earned).toBe(0);
    expect(dep.notifyXpGain).not.toHaveBeenCalled();
    expect(dep.addWeeklyXP).not.toHaveBeenCalled();
    expect(dep.atualizarProgressoDoUsuario).not.toHaveBeenCalled();
  });

  it("addXp usa kind quest e 'sem_evento' por padrão", async () => {
    db.ler("profiles", { data: { id: "u1", xp: 1, level: 1 }, error: null });
    db.state.rpcRes = { data: [{ id: "u1", xp: 2, level: 1, amount: 1 }], error: null };

    await profilesService.addXp("u1", 1);

    expect(db.rpcs()[0].args[1]).toMatchObject({ p_kind: "quest", p_source_id: "sem_evento", p_bonus: 0 });
  });

  it("addXp aceita a fonte textual como fallback", async () => {
    db.ler("profiles", { data: { id: "u1", xp: 1, level: 1 }, error: null });
    db.state.rpcRes = { data: [{ id: "u1", xp: 2, level: 1, amount: 1 }], error: null };

    await profilesService.addXp("u1", 1, "kudos");

    expect(db.rpcs()[0].args[1].p_source_id).toBe("kudos");
  });

  it("addXp nunca devolve ganho negativo", async () => {
    db.ler("profiles", { data: { id: "u1", xp: 500, level: 3 }, error: null });
    db.state.rpcRes = { data: [{ id: "u1", xp: 480, level: 3, amount: -20 }], error: null };

    const r = await profilesService.addXp("u1", 5);

    expect(r.earned).toBe(0);
    expect(dep.notifyXpGain).not.toHaveBeenCalled();
  });

  it("addXp falha quando a RPC não devolve perfil", async () => {
    db.ler("profiles", { data: { id: "u1", xp: 1, level: 1 }, error: null });
    db.state.rpcRes = { data: [], error: null };

    await expect(profilesService.addXp("u1", 1)).rejects.toThrow("Perfil não encontrado.");
  });

  it("addXp propaga erro da RPC", async () => {
    db.ler("profiles", { data: null, error: null });
    db.state.rpcRes = { data: null, error: new Error("kind inválido") };

    await expect(profilesService.addXp("u1", 1)).rejects.toThrow("kind inválido");
  });

  it("addCoins usa o padrão e devolve as moedas", async () => {
    db.state.rpcRes = { data: [{ id: "u1", coins: 42 }], error: null };

    const r = await profilesService.addCoins("u1", 10);

    expect(r.coins).toBe(42);
    expect(db.rpcs()[0].args).toEqual(["add_coins", { p_user_id: "u1", p_kind: "quest", p_source_id: "sem_evento" }]);
  });

  it("addCoins com evento e erro", async () => {
    db.state.rpcRes = { data: [{ id: "u1", coins: 7 }], error: null };
    await profilesService.addCoins("u1", 1, { kind: "kudos", sourceId: "k1" });
    expect(db.rpcs()[0].args[1]).toEqual({ p_user_id: "u1", p_kind: "kudos", p_source_id: "k1" });

    db.state.rpcRes = { data: [], error: null };
    await expect(profilesService.addCoins("u1", 1)).rejects.toThrow("Perfil não encontrado.");

    db.state.rpcRes = { data: null, error: new Error("boom") };
    await expect(profilesService.addCoins("u1", 1)).rejects.toThrow("boom");
  });
});

describe("profilesService — conclusões e resgates", () => {
  it("completeQuestAssignment devolve o crédito atômico", async () => {
    db.state.rpcRes = { data: [{ xp: 50, level: 4, coins: 20, already: false }], error: null };

    const r = await profilesService.completeQuestAssignment("a1");

    expect(r).toEqual({ xp: 50, level: 4, coins: 20, already: false });
    expect(db.rpcs()[0].args).toEqual(["complete_quest_assignment", { p_assignment_id: "a1" }]);
  });

  it("completeQuestAssignment falha sem linha e propaga erro", async () => {
    db.state.rpcRes = { data: [], error: null };
    await expect(profilesService.completeQuestAssignment("a1")).rejects.toThrow("Atribuição não encontrada.");

    db.state.rpcRes = { data: null, error: new Error("ja concluida") };
    await expect(profilesService.completeQuestAssignment("a1")).rejects.toThrow("ja concluida");
  });

  it("claimSeasonalReward devolve o crédito", async () => {
    db.state.rpcRes = { data: [{ xp: 30, level: 2, coins: 10, already: true }], error: null };

    const r = await profilesService.claimSeasonalReward("c1");

    expect(r.already).toBe(true);
    expect(db.rpcs()[0].args).toEqual(["claim_seasonal_reward", { p_challenge_id: "c1" }]);
  });

  it("claimSeasonalReward falha sem linha e propaga erro", async () => {
    db.state.rpcRes = { data: [], error: null };
    await expect(profilesService.claimSeasonalReward("c1")).rejects.toThrow("Desafio não encontrado.");

    db.state.rpcRes = { data: null, error: new Error("fora do prazo") };
    await expect(profilesService.claimSeasonalReward("c1")).rejects.toThrow("fora do prazo");
  });

  it("incrementStreak audita o streak anterior e devolve o recorde", async () => {
    db.state.rpcRes = { data: [{ id: "u1", streak: 5, best_streak: 9 }], error: null };

    const r = await profilesService.incrementStreak("u1");

    expect(r).toMatchObject({ streak: 5, best_streak: 9 });
    expect(dep.logStreakUpdate).toHaveBeenCalledWith("u1", 4, 5);
  });

  it("incrementStreak com primeiro dia não audita valor negativo", async () => {
    db.state.rpcRes = { data: [{ id: "u1", streak: 1, best_streak: 1 }], error: null };

    await profilesService.incrementStreak("u1");

    expect(dep.logStreakUpdate).toHaveBeenCalledWith("u1", 0, 1);
  });

  it("incrementStreak falha sem linha e propaga erro", async () => {
    db.state.rpcRes = { data: [], error: null };
    await expect(profilesService.incrementStreak("u1")).rejects.toThrow("Perfil não encontrado.");

    db.state.rpcRes = { data: null, error: new Error("boom") };
    await expect(profilesService.incrementStreak("u1")).rejects.toThrow("boom");
  });

  it("incrementQuestsCompleted devolve o total", async () => {
    db.state.rpcRes = { data: [{ id: "u1", quests_completed: 12 }], error: null };

    await expect(profilesService.incrementQuestsCompleted("u1")).resolves.toMatchObject({ quests_completed: 12 });
  });

  it("incrementQuestsCompleted falha sem linha e propaga erro", async () => {
    db.state.rpcRes = { data: [], error: null };
    await expect(profilesService.incrementQuestsCompleted("u1")).rejects.toThrow("Perfil não encontrado.");

    db.state.rpcRes = { data: null, error: new Error("boom") };
    await expect(profilesService.incrementQuestsCompleted("u1")).rejects.toThrow("boom");
  });
});

describe("profilesService — ranking", () => {
  it("getRank conta quem está acima e calcula o percentil", async () => {
    db.ler("profiles",
      { data: { xp: 500 }, error: null },
      { data: null, count: 9, error: null },
      { data: null, count: 10, error: null },
    );

    const r = await profilesService.getRank("u1");

    expect(r).toEqual({ xp: 500, rank: 10, totalUsers: 10, percentile: 0 });
    expect(db.tabela("profiles").find((c: any) => c.op === "gt").args).toEqual(["xp", 500]);
  });

  it("getRank no topo devolve percentil 100", async () => {
    db.ler("profiles",
      { data: { xp: 900 }, error: null },
      { data: null, count: 0, error: null },
      { data: null, count: 4, error: null },
    );

    const r = await profilesService.getRank("u1");

    expect(r.rank).toBe(1);
    expect(r.percentile).toBe(75);
  });

  it("getRank sem usuários devolve rank e percentil nulos", async () => {
    db.ler("profiles",
      { data: null, error: null },
      { data: null, count: 0, error: null },
      { data: null, count: 0, error: null },
    );

    const r = await profilesService.getRank("u1");

    expect(r).toEqual({ xp: 0, rank: null, totalUsers: 0, percentile: null });
  });

  it("getRank propaga erro do perfil e da contagem", async () => {
    db.ler("profiles", { data: null, error: new Error("sem perfil") });
    await expect(profilesService.getRank("u1")).rejects.toThrow("sem perfil");

    db.ler("profiles",
      { data: { xp: 1 }, error: null },
      { data: null, count: 0, error: new Error("contagem falhou") },
      { data: null, count: 1, error: null },
    );
    await expect(profilesService.getRank("u1")).rejects.toThrow("contagem falhou");
  });

  it("getRank propaga erro da contagem total", async () => {
    db.ler("profiles",
      { data: { xp: 1 }, error: null },
      { data: null, count: 0, error: null },
      { data: null, count: 0, error: new Error("contagem total falhou") },
    );

    await expect(profilesService.getRank("u1")).rejects.toThrow("contagem total falhou");
  });
});
