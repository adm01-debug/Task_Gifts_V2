import { beforeEach, describe, expect, it, vi } from "vitest";
import { auditService } from "@/services/auditService";

const h = vi.hoisted(() => {
  const state: any = { filas: new Map<string, any[]>(), calls: [] as any[] };
  const proxima = (t: string) => {
    const f = state.filas.get(t);
    if (f && f.length > 0) return f.shift();
    return { data: null, error: null };
  };
  const builder = (t: string) => {
    const b: any = { then: (ok: any, err: any) => Promise.resolve(proxima(t)).then(ok, err) };
    for (const op of ["select", "eq", "gte", "lte", "order", "limit", "insert"]) {
      b[op] = (...a: any[]) => { state.calls.push({ op, args: a, tabela: t }); return b; };
    }
    return b;
  };
  return {
    state,
    from: (t: string) => builder(t),
    auth: {
      getSession: async () => ({ data: { session: state.atorId ? { user: { id: state.atorId } } : null }, error: null }),
    },
    ler: (t: string, ...rs: any[]) => state.filas.set(t, rs),
    tabela: (t: string) => state.calls.filter((c: any) => c.tabela === t),
  };
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: h.from, auth: h.auth } }));

beforeEach(() => {
  h.state.filas.clear();
  h.state.calls.length = 0;
  h.state.atorId = "u1";
});

describe("auditService.log", () => {
  it("grava o evento com os campos informados", async () => {
    h.ler("audit_logs", { error: null });

    const r = await auditService.log({ user_id: "u1", action: "xp_gained", entity_type: "profile", entity_id: "u1" });

    const ins = h.tabela("audit_logs").find((x: any) => x.op === "insert").args[0];
    expect(ins).toMatchObject({ user_id: "u1", action: "xp_gained", entity_type: "profile", entity_id: "u1" });
    expect(r).toBeUndefined();
  });

  it("completa campos opcionais com null e objeto vazio", async () => {
    h.ler("audit_logs", { error: null });

    await auditService.log({ user_id: "u1", action: "user_login", entity_type: "auth" });

    expect(h.tabela("audit_logs").find((x: any) => x.op === "insert").args[0]).toMatchObject({
      entity_id: null, old_data: null, new_data: null, metadata: {},
    });
  });

  it("captura o navegador do usuário", async () => {
    h.ler("audit_logs", { error: null });

    await auditService.log({ user_id: "u1", action: "user_login", entity_type: "auth" });

    expect(String(h.tabela("audit_logs").find((x: any) => x.op === "insert").args[0].user_agent)).toContain("jsdom");
  });

  it("falha ao gravar nunca quebra o fluxo do app", async () => {
    h.ler("audit_logs", { error: { message: "rls" } });

    await expect(auditService.log({ user_id: "u1", action: "user_login", entity_type: "auth" })).resolves.toBeUndefined();
  });

  it("exceção inesperada também é silenciada", async () => {
    h.ler("audit_logs", { data: { get boom() { throw new Error("quebrou"); } } });

    await expect(auditService.log({ user_id: "u1", action: "user_login", entity_type: "auth" })).resolves.toBeUndefined();
  });

  it("evento sobre outra pessoa é gravado com o ator da sessão", async () => {
    h.ler("audit_logs", { error: null });

    await auditService.log({ user_id: "u2", action: "kudos_received", entity_type: "kudos", entity_id: "k1" });

    const ins = h.tabela("audit_logs").find((x: any) => x.op === "insert").args[0];
    expect(ins.user_id).toBe("u1");
    expect(ins.metadata.subject_user_id).toBe("u2");
  });

  it("sem sessão legível mantém o user_id pedido", async () => {
    h.state.atorId = null;
    h.ler("audit_logs", { error: null });

    await auditService.log({ user_id: "u2", action: "kudos_received", entity_type: "kudos" });

    const ins = h.tabela("audit_logs").find((x: any) => x.op === "insert").args[0];
    expect(ins.user_id).toBe("u2");
    expect(ins.metadata.subject_user_id).toBeUndefined();
  });

  it("falha de gravação deixa rastro no console em produção", async () => {
    h.ler("audit_logs", { error: { message: "new row violates row-level security policy" } });
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    await auditService.log({ user_id: "u1", action: "user_login", entity_type: "auth" });

    expect(warn).toHaveBeenCalledWith("[auditService] insert failed:", expect.stringContaining("row-level security"));
    warn.mockRestore();
  });
});

describe("auditService — consultas", () => {
  it("busca por usuário, mais recentes primeiro", async () => {
    h.ler("audit_logs", { data: [{ id: "a" }], error: null });

    const r = await auditService.getByUserId("u1", 10);

    const c = h.tabela("audit_logs");
    expect(c.find((x: any) => x.op === "eq").args).toEqual(["user_id", "u1"]);
    expect(c.find((x: any) => x.op === "order").args).toEqual(["created_at", { ascending: false }]);
    expect(c.find((x: any) => x.op === "limit").args).toEqual([10]);
    expect(r).toHaveLength(1);
  });

  it("limite padrão de 50", async () => {
    h.ler("audit_logs", { data: [], error: null });

    await auditService.getByUserId("u1");

    expect(h.tabela("audit_logs").find((x: any) => x.op === "limit").args).toEqual([50]);
  });

  it("busca por ação", async () => {
    h.ler("audit_logs", { data: [], error: null });

    await auditService.getByAction("quest_completed");

    expect(h.tabela("audit_logs").find((x: any) => x.op === "eq").args).toEqual(["action", "quest_completed"]);
  });

  it("busca por entidade combina tipo e identificador", async () => {
    h.ler("audit_logs", { data: [], error: null });

    await auditService.getByEntity("quest", "q1", 5);

    const eqs = h.tabela("audit_logs").filter((x: any) => x.op === "eq").map((x: any) => x.args);
    expect(eqs).toEqual([["entity_type", "quest"], ["entity_id", "q1"]]);
  });

  it("recentes usam 100 por padrão", async () => {
    h.ler("audit_logs", { data: [], error: null });

    await auditService.getRecent();

    expect(h.tabela("audit_logs").find((x: any) => x.op === "limit").args).toEqual([100]);
  });

  it("intervalo de datas usa limites inclusivos em ISO", async () => {
    h.ler("audit_logs", { data: [], error: null });

    await auditService.getByDateRange(new Date("2026-12-01T00:00:00Z"), new Date("2026-12-31T23:59:59Z"));

    const c = h.tabela("audit_logs");
    expect(c.find((x: any) => x.op === "gte").args).toEqual(["created_at", "2026-12-01T00:00:00.000Z"]);
    expect(c.find((x: any) => x.op === "lte").args).toEqual(["created_at", "2026-12-31T23:59:59.000Z"]);
    expect(c.find((x: any) => x.op === "limit").args).toEqual([500]);
  });

  it("listas vazias viram []", async () => {
    h.ler("audit_logs", { data: null, error: null });

    await expect(auditService.getRecent()).resolves.toEqual([]);
  });

  it("erros de leitura propagam", async () => {
    h.ler("audit_logs", { data: null, error: { message: "rls" } });

    await expect(auditService.getRecent()).rejects.toEqual({ message: "rls" });
  });
});

describe("auditService — histórico de XP", () => {
  it("busca só xp_gained do usuário desde a data, em ordem cronológica", async () => {
    h.ler("audit_logs", { data: [{ created_at: "x", new_data: {}, metadata: {} }], error: null });

    const r = await auditService.listXpGained("u1", "2026-12-01T00:00:00Z");

    const c = h.tabela("audit_logs");
    expect(String(c.find((x: any) => x.op === "select").args[0])).toBe("created_at, new_data, metadata");
    expect(c.filter((x: any) => x.op === "eq").map((x: any) => x.args)).toEqual([["user_id", "u1"], ["action", "xp_gained"]]);
    expect(c.find((x: any) => x.op === "gte").args).toEqual(["created_at", "2026-12-01T00:00:00Z"]);
    expect(c.find((x: any) => x.op === "order").args).toEqual(["created_at", { ascending: true }]);
    expect(r).toHaveLength(1);
  });

  it("erro propaga", async () => {
    h.ler("audit_logs", { data: null, error: { message: "x" } });

    await expect(auditService.listXpGained("u1", "2026-12-01")).rejects.toEqual({ message: "x" });
  });
});

describe("auditService — eventos prontos", () => {
  const capturar = async (fn: () => Promise<void>) => {
    h.ler("audit_logs", { error: null });
    await fn();
    return h.tabela("audit_logs").find((x: any) => x.op === "insert").args[0];
  };

  it("ganho de XP", async () => {
    const p = await capturar(() => auditService.logXpGain("u1", 30, "check-in"));

    expect(p).toMatchObject({ action: "xp_gained", entity_type: "profile", entity_id: "u1", new_data: { xp_amount: 30, source: "check-in" } });
  });

  it("subida de nível guarda antes e depois", async () => {
    const p = await capturar(() => auditService.logLevelUp("u1", 3, 4));

    expect(p).toMatchObject({ action: "level_up", old_data: { level: 3 }, new_data: { level: 4 } });
  });

  it("atualização de streak guarda antes e depois", async () => {
    const p = await capturar(() => auditService.logStreakUpdate("u1", 5, 6));

    expect(p).toMatchObject({ action: "streak_updated", old_data: { streak: 5 }, new_data: { streak: 6 } });
  });

  it("kudos enviado registra o destinatário", async () => {
    const p = await capturar(() => auditService.logKudosGiven("u1", "u2", "k1", "b1"));

    expect(p).toMatchObject({ user_id: "u1", action: "kudos_given", entity_type: "kudos", entity_id: "k1", new_data: { to_user_id: "u2", badge_id: "b1" } });
  });

  it("kudos recebido grava o remetente como ator e o destinatário como sujeito", async () => {
    const p = await capturar(() => auditService.logKudosReceived("u2", "u1", "k1"));

    // A policy de INSERT exige user_id = auth.uid(); quem dá o kudos é "u1".
    expect(p).toMatchObject({
      user_id: "u1",
      action: "kudos_received",
      new_data: { from_user_id: "u1", badge_id: undefined },
      metadata: { subject_user_id: "u2" },
    });
  });

  it("quest criada", async () => {
    const p = await capturar(() => auditService.logQuestCreated("u1", "q1", "Revisar"));

    expect(p).toMatchObject({ action: "quest_created", entity_type: "quest", entity_id: "q1", new_data: { title: "Revisar" } });
  });

  it("quest concluída registra as recompensas", async () => {
    const p = await capturar(() => auditService.logQuestCompleted("u1", "q1", 120, 30));

    expect(p).toMatchObject({ action: "quest_completed", new_data: { xp_earned: 120, coins_earned: 30 } });
  });

  it("atualização de perfil guarda antes e depois", async () => {
    const p = await capturar(() => auditService.logProfileUpdate("u1", { bio: "a" }, { bio: "b" }));

    expect(p).toMatchObject({ action: "profile_update", entity_type: "profile", old_data: { bio: "a" }, new_data: { bio: "b" } });
  });
});

describe("etapa 118: listas sem select('*')", () => {
  it.each([
    ["getRecent", () => auditService.getRecent(10)],
    ["getByAction", () => auditService.getByAction("xp_gained", 10)],
    ["getByDateRange", () => auditService.getByDateRange(new Date(0), new Date(1), 10)],
  ])("%s pede só as colunas que as telas leem", async (_nome, chamar) => {
    h.ler("audit_logs", { data: [], error: null });

    await chamar();

    expect(h.tabela("audit_logs").find((x: any) => x.op === "select").args[0]).toBe(
      "id, user_id, action, entity_type, entity_id, metadata, created_at",
    );
  });
});
