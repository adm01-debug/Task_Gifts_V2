import { beforeEach, describe, expect, it, vi } from "vitest";
import { notificationsService } from "@/services/notificationsService";

const h = vi.hoisted(() => {
  const state: any = { filas: new Map<string, any[]>(), calls: [] as any[], edge: [] as any[] };
  const proxima = (t: string) => {
    const f = state.filas.get(t);
    if (f && f.length > 0) return f.shift();
    return { data: null, error: null, count: 0 };
  };
  const builder = (t: string) => {
    const b: any = { then: (ok: any, err: any) => Promise.resolve(proxima(t)).then(ok, err) };
    for (const op of ["select", "eq", "order", "limit", "update", "insert", "delete"]) {
      b[op] = (...a: any[]) => { state.calls.push({ op, args: a, tabela: t }); return b; };
    }
    b.single = async () => proxima(t);
    return b;
  };
  return {
    state,
    from: (t: string) => builder(t),
    ler: (t: string, ...rs: any[]) => state.filas.set(t, rs),
    tabela: (t: string) => state.calls.filter((c: any) => c.tabela === t),
  };
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: h.from } }));
vi.mock("@/lib/requestId", () => ({
  invokeEdgeSafe: (fn: string, opts: any) => { h.state.edge.push({ fn, opts }); return Promise.resolve({ data: null, error: null }); },
}));

const nota = { id: "n1", user_id: "u1", type: "achievement", title: "t", message: "m", data: {}, read: false, created_at: "2026-01-01T00:00:00Z" };

beforeEach(() => {
  h.state.filas.clear();
  h.state.calls.length = 0;
  h.state.edge.length = 0;
});

describe("notificationsService — leitura", () => {
  it("lista as notificações do usuário, mais recentes primeiro, com limite padrão 50", async () => {
    h.ler("notifications", { data: [nota], error: null });

    const r = await notificationsService.getAll("u1");

    const c = h.tabela("notifications");
    expect(c.find((x: any) => x.op === "eq").args).toEqual(["user_id", "u1"]);
    expect(c.find((x: any) => x.op === "order").args).toEqual(["created_at", { ascending: false }]);
    expect(c.find((x: any) => x.op === "limit").args).toEqual([50]);
    expect(r).toHaveLength(1);
  });

  it("respeita o limite pedido", async () => {
    h.ler("notifications", { data: [], error: null });

    await notificationsService.getAll("u1", 5);

    expect(h.tabela("notifications").find((x: any) => x.op === "limit").args).toEqual([5]);
  });

  it("sem notificações devolve []", async () => {
    h.ler("notifications", { data: null, error: null });

    await expect(notificationsService.getAll("u1")).resolves.toEqual([]);
  });

  it("filtra apenas não lidas", async () => {
    h.ler("notifications", { data: [nota], error: null });

    await notificationsService.getUnread("u1");

    const eqs = h.tabela("notifications").filter((x: any) => x.op === "eq").map((x: any) => x.args);
    expect(eqs).toEqual([["user_id", "u1"], ["read", false]]);
  });

  it("conta não lidas usando contagem exata sem trazer linhas", async () => {
    h.ler("notifications", { data: null, count: 7, error: null });

    const r = await notificationsService.getUnreadCount("u1");

    const sel = h.tabela("notifications").find((x: any) => x.op === "select");
    expect(sel.args).toEqual(["*", { count: "exact", head: true }]);
    expect(r).toBe(7);
  });

  it("contagem nula vira zero", async () => {
    h.ler("notifications", { data: null, count: null, error: null });

    await expect(notificationsService.getUnreadCount("u1")).resolves.toBe(0);
  });

  it("erros de leitura propagam", async () => {
    h.ler("notifications", { data: null, error: { message: "rls" } });

    await expect(notificationsService.getAll("u1")).rejects.toEqual({ message: "rls" });
  });
});

describe("notificationsService — marcar como lida", () => {
  it("marca uma notificação pelo id", async () => {
    h.ler("notifications", { error: null });

    await notificationsService.markAsRead("n1");

    const c = h.tabela("notifications");
    expect(c.find((x: any) => x.op === "update").args[0]).toEqual({ read: true });
    expect(c.find((x: any) => x.op === "eq").args).toEqual(["id", "n1"]);
  });

  it("marca todas as não lidas do usuário", async () => {
    h.ler("notifications", { error: null });

    await notificationsService.markAllAsRead("u1");

    const eqs = h.tabela("notifications").filter((x: any) => x.op === "eq").map((x: any) => x.args);
    expect(eqs).toEqual([["user_id", "u1"], ["read", false]]);
  });

  it("erro ao marcar propaga", async () => {
    h.ler("notifications", { error: { message: "x" } });

    await expect(notificationsService.markAsRead("n1")).rejects.toEqual({ message: "x" });
  });
});

describe("notificationsService — exclusão", () => {
  it("apaga uma notificação pelo id", async () => {
    h.ler("notifications", { error: null });

    await notificationsService.delete("n1");

    expect(h.tabela("notifications").find((x: any) => x.op === "eq").args).toEqual(["id", "n1"]);
  });

  it("apaga todas as notificações do usuário", async () => {
    h.ler("notifications", { error: null });

    await notificationsService.deleteAll("u1");

    expect(h.tabela("notifications").find((x: any) => x.op === "eq").args).toEqual(["user_id", "u1"]);
  });

  it("erro ao apagar propaga", async () => {
    h.ler("notifications", { error: { message: "fk" } });

    await expect(notificationsService.deleteAll("u1")).rejects.toEqual({ message: "fk" });
  });
});

describe("notificationsService — criação direta", () => {
  it("insere e devolve a notificação criada", async () => {
    h.ler("notifications", { data: nota, error: null });

    const r = await notificationsService.create({ user_id: "u1", title: "Olá" });

    expect(h.tabela("notifications").find((x: any) => x.op === "insert").args[0]).toEqual({ user_id: "u1", title: "Olá" });
    expect(r).toEqual(nota);
  });

  it("erro ao inserir propaga", async () => {
    h.ler("notifications", { data: null, error: { message: "not null" } });

    await expect(notificationsService.create({ user_id: "u1", title: "x" })).rejects.toEqual({ message: "not null" });
  });
});

describe("notificationsService — notificações por tipo", () => {
  const capturar = async (fn: () => Promise<any>) => {
    h.ler("notifications", { data: nota, error: null });
    await fn();
    return h.tabela("notifications").find((x: any) => x.op === "insert").args[0];
  };

  it("conquista desbloqueada", async () => {
    const p = await capturar(() => notificationsService.notifyAchievement("u1", "Mestre do Quiz", 250));

    expect(p).toMatchObject({ type: "achievement", title: "🏆 Nova Conquista!", message: "Você desbloqueou: Mestre do Quiz", data: { achievement: "Mestre do Quiz", xp: 250 } });
  });

  it("subida no ranking com mensagem de melhora", async () => {
    const p = await capturar(() => notificationsService.notifyLeaderboardChange("u1", 3, 9));

    expect(p.title).toBe("📈 Subiu no Ranking!");
    expect(p.message).toBe("Você subiu para a posição #3!");
    expect(p.data).toEqual({ newRank: 3, previousRank: 9 });
  });

  it("queda no ranking com mensagem neutra", async () => {
    const p = await capturar(() => notificationsService.notifyLeaderboardChange("u1", 12, 5));

    expect(p.title).toBe("📉 Mudança no Ranking");
    expect(p.message).toBe("Você agora está na posição #12");
  });

  it("mesma posição não conta como melhora", async () => {
    const p = await capturar(() => notificationsService.notifyLeaderboardChange("u1", 5, 5));

    expect(p.title).toBe("📉 Mudança no Ranking");
  });

  it("quest atribuída", async () => {
    const p = await capturar(() => notificationsService.notifyQuestAssigned("u1", "Revisar SOP", "q9"));

    expect(p).toMatchObject({ type: "quest", message: "Você recebeu a missão: Revisar SOP", data: { questId: "q9", questTitle: "Revisar SOP" } });
  });

  it("subiu de nível", async () => {
    const p = await capturar(() => notificationsService.notifyLevelUp("u1", 7));

    expect(p).toMatchObject({ type: "level_up", message: "Parabéns! Você chegou ao nível 7!", data: { level: 7 } });
  });

  it("XP ganho", async () => {
    const p = await capturar(() => notificationsService.notifyXpGain("u1", 30, "check-in"));

    expect(p).toMatchObject({ type: "xp", message: "+30 XP de check-in", data: { amount: 30, source: "check-in" } });
  });

  it("gaps de competência são listados com ícone", async () => {
    const p = await capturar(() =>
      notificationsService.notifyCompetencyGap("u1", [
        { area: "Comunicação", value: 2, icon: "🗣️" },
        { area: "Liderança", value: 1, icon: "🎯" },
      ]),
    );

    expect(p.type).toBe("competency_gap");
    expect(p.message).toBe("Áreas que precisam de atenção: 🗣️ Comunicação, 🎯 Liderança");
    expect(p.data.gaps).toHaveLength(2);
  });

  it("gaps vazios geram mensagem sem áreas", async () => {
    const p = await capturar(() => notificationsService.notifyCompetencyGap("u1", []));

    expect(p.message).toBe("Áreas que precisam de atenção: ");
    expect(p.data.gaps).toEqual([]);
  });

  it("dica de desenvolvimento", async () => {
    const p = await capturar(() => notificationsService.notifyDevelopmentTip("u1", "Comunicação", "🗣️", "Curso de oratória"));

    expect(p).toMatchObject({ type: "development_tip", message: "Desenvolva sua competência em 🗣️ Comunicação", data: { area: "Comunicação", recommendation: "Curso de oratória" } });
  });

  it("todas as notificações saem com o destinatário correto", async () => {
    const p = await capturar(() => notificationsService.notifyLevelUp("dest-1", 2));

    expect(p.user_id).toBe("dest-1");
  });
});

describe("notificationsService — análise de competência", () => {
  it("dispara a função de alerta com o usuário", async () => {
    await notificationsService.triggerCompetencyAnalysis("u1");

    expect(h.state.edge).toEqual([{ fn: "competency-alerts", opts: { body: { userId: "u1" } } }]);
  });
});
