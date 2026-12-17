import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => {
  const state: any = { user: { id: "u1" } as any, filas: new Map<string, any[]>(), calls: [] as any[] };
  const proxima = (t: string) => {
    const f = state.filas.get(t);
    if (f && f.length > 0) return f.shift();
    return { data: null, error: null };
  };
  const builder = (t: string) => {
    const b: any = { then: (ok: any, err: any) => Promise.resolve(proxima(t)).then(ok, err) };
    for (const op of ["select", "eq", "or", "in", "gte", "order", "limit", "insert", "update"]) {
      b[op] = (...a: any[]) => { state.calls.push({ op, args: a, tabela: t }); return b; };
    }
    b.single = async () => proxima(t);
    b.maybeSingle = async () => proxima(t);
    return b;
  };
  return {
    state,
    from: (t: string) => builder(t),
    getUser: () => Promise.resolve({ data: { user: state.user } }),
    ler: (t: string, ...rs: any[]) => state.filas.set(t, rs),
    tabela: (t: string) => state.calls.filter((c: any) => c.tabela === t),
  };
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: h.from, auth: { getUser: h.getUser } } }));

import { checkinsService } from "@/services/checkinsService";

const checkin = (over: any = {}) => ({
 id: "c1", manager_id: "m1", employee_id: "e1", template_id: null,
  scheduled_at: "2026-12-10T10:00:00Z", completed_at: null, status: "scheduled",
  notes: null, action_items: null, responses: null, mood_rating: null, xp_reward: 0,
  created_at: "2026-12-01T00:00:00Z", updated_at: "2026-12-01T00:00:00Z", ...over });

beforeEach(() => {
  h.state.user = { id: "u1" };
  h.state.filas.clear();
  h.state.calls.length = 0;
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-08T12:00:00Z"));
});

afterEach(() => vi.useRealTimers());

describe("checkinsService — templates", () => {
  it("lista templates com o padrão primeiro", async () => {
    h.ler("checkin_templates", { data: [], error: null });

    await checkinsService.getTemplates();

    expect(h.tabela("checkin_templates").find((x: any) => x.op === "order").args).toEqual(["is_default", { ascending: false }]);
  });

  it("devolve as perguntas do template", async () => {
    h.ler("checkin_templates", { data: [{ id: "t1", questions: [{ id: "q1", question: "Como vai?", type: "text" }] }], error: null });

    const r = await checkinsService.getTemplates();

    expect(r[0].questions[0].question).toBe("Como vai?");
  });

  it("sem templates devolve []", async () => {
    h.ler("checkin_templates", { data: null, error: null });

    await expect(checkinsService.getTemplates()).resolves.toEqual([]);
  });

  it("erro propaga", async () => {
    h.ler("checkin_templates", { data: null, error: { message: "rls" } });

    await expect(checkinsService.getTemplates()).rejects.toEqual({ message: "rls" });
  });
});

describe("checkinsService — consultas do usuário", () => {
  it("traz check-ins em que sou gestor ou colaborador, mais recentes primeiro", async () => {
    h.ler("checkins", { data: [], error: null });

    await checkinsService.getMyCheckins();

    const c = h.tabela("checkins");
    expect(c.find((x: any) => x.op === "or").args).toEqual(["manager_id.eq.u1,employee_id.eq.u1"]);
    expect(c.find((x: any) => x.op === "order").args).toEqual(["scheduled_at", { ascending: false }]);
  });

  it("normaliza itens de ação e respostas ausentes", async () => {
    h.ler("checkins", { data: [checkin({ action_items: null, responses: null })], error: null });

    const [r] = await checkinsService.getMyCheckins();

    expect(r.action_items).toEqual([]);
    expect(r.responses).toEqual({});
  });

  it("preserva itens de ação e respostas existentes", async () => {
    h.ler("checkins", { data: [checkin({ action_items: [{ id: "a1", text: "x", completed: false }], responses: { q1: 4 } })], error: null });

    const [r] = await checkinsService.getMyCheckins();

    expect(r.action_items).toHaveLength(1);
    expect(r.responses).toEqual({ q1: 4 });
  });

  it("exige sessão", async () => {
    h.state.user = null;

    await expect(checkinsService.getMyCheckins()).rejects.toThrow("Sessão expirada");
  });

  it("próximos check-ins são pendentes, a partir de agora, em ordem crescente, no máximo 10", async () => {
    h.ler("checkins", { data: [], error: null });

    await checkinsService.getUpcomingCheckins();

    const c = h.tabela("checkins");
    expect(c.find((x: any) => x.op === "in").args).toEqual(["status", ["scheduled", "in_progress"]]);
    expect(c.find((x: any) => x.op === "gte").args).toEqual(["scheduled_at", "2026-12-08T12:00:00.000Z"]);
    expect(c.find((x: any) => x.op === "order").args).toEqual(["scheduled_at", { ascending: true }]);
    expect(c.find((x: any) => x.op === "limit").args).toEqual([10]);
  });

  it("próximos exige sessão", async () => {
    h.state.user = null;

    await expect(checkinsService.getUpcomingCheckins()).rejects.toThrow("Sessão expirada");
  });

  it("histórico filtra por colaborador e por concluídos", async () => {
    h.ler("checkins", { data: [], error: null });

    await checkinsService.getCheckinHistory("e1", 5);

    const eqs = h.tabela("checkins").filter((x: any) => x.op === "eq").map((x: any) => x.args);
    expect(eqs).toEqual([["employee_id", "e1"], ["status", "completed"]]);
    expect(h.tabela("checkins").find((x: any) => x.op === "order").args).toEqual(["completed_at", { ascending: false }]);
    expect(h.tabela("checkins").find((x: any) => x.op === "limit").args).toEqual([5]);
  });

  it("histórico usa limite 10 por padrão", async () => {
    h.ler("checkins", { data: [], error: null });

    await checkinsService.getCheckinHistory("e1");

    expect(h.tabela("checkins").find((x: any) => x.op === "limit").args).toEqual([10]);
  });
});

describe("checkinsService — criação", () => {
  it("atribui o gestor como o usuário logado", async () => {
    h.ler("checkins", { data: checkin(), error: null });

    const r = await checkinsService.createCheckin({ employee_id: "e1", scheduled_at: "2026-12-15T10:00:00Z" });

    expect(h.tabela("checkins").find((x: any) => x.op === "insert").args[0]).toMatchObject({ employee_id: "e1", manager_id: "u1" });
    expect(r.action_items).toEqual([]);
    expect(r.responses).toEqual({});
  });

  it("exige sessão", async () => {
    h.state.user = null;

    await expect(checkinsService.createCheckin({ employee_id: "e1", scheduled_at: "2026-12-15T10:00:00Z" })).rejects.toThrow("Sessão expirada");
  });

  it("erro do banco propaga", async () => {
    h.ler("checkins", { data: null, error: { message: "fk" } });

    await expect(checkinsService.createCheckin({ employee_id: "e1", scheduled_at: "2026-12-15T10:00:00Z" })).rejects.toEqual({ message: "fk" });
  });
});

describe("checkinsService — atualização", () => {
  it("atualiza pelo id e devolve a versão salva", async () => {
    h.ler("checkins", { data: checkin({ notes: "ok" }), error: null });

    const r = await checkinsService.updateCheckin("c1", { notes: "ok" });

    expect(h.tabela("checkins").find((x: any) => x.op === "update").args[0]).toEqual({ notes: "ok" });
    expect(h.tabela("checkins").find((x: any) => x.op === "eq").args).toEqual(["id", "c1"]);
    expect(r.notes).toBe("ok");
  });

  it("erro na atualização propaga", async () => {
    h.ler("checkins", { data: null, error: { message: "x" } });

    await expect(checkinsService.updateCheckin("c1", { notes: "ok" })).rejects.toEqual({ message: "x" });
  });

  it("concluir grava status, data e nota de humor", async () => {
    h.ler("checkins", { data: checkin({ status: "completed", mood_rating: 4 }), error: null });

    await checkinsService.completeCheckin("c1", { q1: "bem" }, 4);

    expect(h.tabela("checkins").find((x: any) => x.op === "update").args[0]).toEqual({
      status: "completed",
      completed_at: "2026-12-08T12:00:00.000Z",
      responses: { q1: "bem" },
      mood_rating: 4,
    });
  });

  it("concluir sem nota grava undefined", async () => {
    h.ler("checkins", { data: checkin(), error: null });

    await checkinsService.completeCheckin("c1", {});

    expect(h.tabela("checkins").find((x: any) => x.op === "update").args[0].mood_rating).toBeUndefined();
  });
});

describe("checkinsService — itens de ação", () => {
  it("adiciona item com identificador gerado", async () => {
    h.ler("checkins", { data: { action_items: [{ id: "a1", text: "antigo", completed: true }] }, error: null }, { data: checkin(), error: null });

    await checkinsService.addActionItem("c1", { text: "Revisar PDI", completed: false });

    const salvo = h.tabela("checkins").find((x: any) => x.op === "update").args[0].action_items;
    expect(salvo).toHaveLength(2);
    expect(salvo[1]).toMatchObject({ text: "Revisar PDI", completed: false });
    expect(typeof salvo[1].id).toBe("string");
    expect(salvo[1].id.length).toBeGreaterThan(10);
  });

  it("adiciona item quando a lista está nula", async () => {
    h.ler("checkins", { data: { action_items: null }, error: null }, { data: checkin(), error: null });

    await checkinsService.addActionItem("c1", { text: "Primeiro", completed: false });

    expect(h.tabela("checkins").find((x: any) => x.op === "update").args[0].action_items).toHaveLength(1);
  });

  it("preserva prazo e responsável informados", async () => {
    h.ler("checkins", { data: { action_items: [] }, error: null }, { data: checkin(), error: null });

    await checkinsService.addActionItem("c1", { text: "x", completed: false, due_date: "2026-12-31", assigned_to: "e1" });

    expect(h.tabela("checkins").find((x: any) => x.op === "update").args[0].action_items[0]).toMatchObject({ due_date: "2026-12-31", assigned_to: "e1" });
  });

  it("recusa adicionar a check-in inexistente", async () => {
    h.ler("checkins", { data: null, error: null });

    await expect(checkinsService.addActionItem("c1", { text: "x", completed: false })).rejects.toThrow("Check-in não encontrado.");
  });

  it("erro na leitura do item propaga", async () => {
    h.ler("checkins", { data: null, error: { message: "x" } });

    await expect(checkinsService.addActionItem("c1", { text: "x", completed: false })).rejects.toEqual({ message: "x" });
  });

  it("alterna o item pedido sem tocar nos demais", async () => {
    h.ler("checkins", { data: { action_items: [{ id: "a1", text: "um", completed: false }, { id: "a2", text: "dois", completed: false }] }, error: null }, { data: checkin(), error: null });

    await checkinsService.toggleActionItem("c1", "a2");

    const salvos = h.tabela("checkins").find((x: any) => x.op === "update").args[0].action_items;
    expect(salvos[0].completed).toBe(false);
    expect(salvos[1].completed).toBe(true);
  });

  it("alternar duas vezes volta ao estado original", async () => {
    h.ler("checkins",
      { data: { action_items: [{ id: "a1", text: "um", completed: true }] }, error: null },
      { data: checkin(), error: null },
      { data: { action_items: [{ id: "a1", text: "um", completed: false }] }, error: null },
      { data: checkin(), error: null });

    await checkinsService.toggleActionItem("c1", "a1");
    await checkinsService.toggleActionItem("c1", "a1");

    const updates = h.tabela("checkins").filter((x: any) => x.op === "update");
    expect(updates[0].args[0].action_items[0].completed).toBe(false);
    expect(updates[1].args[0].action_items[0].completed).toBe(true);
  });

  it("item inexistente não altera a lista", async () => {
    h.ler("checkins", { data: { action_items: [{ id: "a1", text: "um", completed: false }] }, error: null }, { data: checkin(), error: null });

    await checkinsService.toggleActionItem("c1", "naoexiste");

    expect(h.tabela("checkins").find((x: any) => x.op === "update").args[0].action_items[0].completed).toBe(false);
  });

  it("recusa alternar em check-in inexistente", async () => {
    h.ler("checkins", { data: null, error: null });

    await expect(checkinsService.toggleActionItem("c1", "a1")).rejects.toThrow("Check-in não encontrado.");
  });
});
