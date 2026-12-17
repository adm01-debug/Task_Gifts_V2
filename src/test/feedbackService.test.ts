import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  aggregateFeedbackSummary, allowedRelationshipsForCycle, feedbackService,
} from "@/services/feedbackService";

const h = vi.hoisted(() => {
  const state: any = { filas: new Map<string, any[]>(), calls: [] as any[], user: { id: "me" } as any };
  const proxima = (t: string) => {
    const f = state.filas.get(t);
    if (f && f.length > 0) return f.shift();
    return { data: null, error: null };
  };
  const builder = (t: string) => {
    const b: any = { then: (ok: any, err: any) => Promise.resolve(proxima(t)).then(ok, err) };
    for (const op of ["select", "eq", "in", "order", "limit", "insert", "update", "delete"]) {
      b[op] = (...a: any[]) => { state.calls.push({ op, args: a, tabela: t }); return b; };
    }
    b.single = async () => proxima(t);
    b.maybeSingle = async () => proxima(t);
    return b;
  };
  return {
    state,
    from: (t: string) => builder(t),
    authGetUser: async () => ({ data: { user: state.user } }),
    ler: (t: string, ...rs: any[]) => state.filas.set(t, rs),
    ops: (t: string, op: string) => state.calls.filter((c: any) => c.tabela === t && c.op === op),
  };
});

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: h.from, auth: { getUser: h.authGetUser } },
}));

beforeEach(() => {
  h.state.filas.clear();
  h.state.calls.length = 0;
  h.state.user = { id: "me" };
});

const resp = (over: any = {}) => ({ overall_rating: 4, strengths: null, improvements: null, ...over });

describe("aggregateFeedbackSummary", () => {
  it("média arredondada em uma casa", () => {
    const r = aggregateFeedbackSummary([
      { relationship: "peer", responses: [resp({ overall_rating: 5 }), resp({ overall_rating: 4 }), resp({ overall_rating: 4 })] },
    ]);
    expect(r.avgRating).toBe(4.3);
    expect(r.totalResponses).toBe(3);
  });

  it("sem respostas devolve zero e listas vazias", () => {
    expect(aggregateFeedbackSummary([])).toEqual({
      avgRating: 0, totalResponses: 0, byRelationship: {}, commonStrengths: [], commonImprovements: [],
    });
  });

  it("respostas sem nota não entram na média nem na contagem", () => {
    const r = aggregateFeedbackSummary([
      { relationship: "peer", responses: [resp({ overall_rating: null, strengths: "Organizado" })] },
    ]);
    expect(r.avgRating).toBe(0);
    expect(r.totalResponses).toBe(0);
    expect(r.commonStrengths).toEqual(["Organizado"]);
  });

  it("separa a média por tipo de relação", () => {
    const r = aggregateFeedbackSummary([
      { relationship: "manager", responses: [resp({ overall_rating: 5 })] },
      { relationship: "peer", responses: [resp({ overall_rating: 3 }), resp({ overall_rating: 2 })] },
    ]);
    expect(r.byRelationship.manager).toEqual({ count: 1, avgRating: 5 });
    expect(r.byRelationship.peer).toEqual({ count: 2, avgRating: 2.5 });
  });

  it("resposta anônima não entra no resumo (anonimato do avaliado)", () => {
    const r = aggregateFeedbackSummary([
      { relationship: "peer", responses: [resp({ overall_rating: 5 }), resp({ overall_rating: 1, is_anonymous: true })] },
    ]);
    expect(r.totalResponses).toBe(1);
    expect(r.avgRating).toBe(5);
  });

  it("só anônimas deixa o resumo vazio", () => {
    const r = aggregateFeedbackSummary([
      { relationship: "peer", responses: [resp({ overall_rating: 4, is_anonymous: true })] },
    ]);
    expect(r.totalResponses).toBe(0);
  });

  it("o mesmo pedido enviado duas vezes conta uma única vez", () => {
    const r = aggregateFeedbackSummary([
      { relationship: "peer", responses: [
        resp({ overall_rating: 5, request_id: "r1", submitted_at: "2026-01-01T10:00:00Z" }),
        resp({ overall_rating: 5, request_id: "r1", submitted_at: "2026-01-02T10:00:00Z" }),
      ] },
    ]);
    expect(r.totalResponses).toBe(1);
    expect(r.avgRating).toBe(5);
  });

  it("do pedido duplicado vence a resposta mais recente", () => {
    const r = aggregateFeedbackSummary([
      { relationship: "peer", responses: [
        resp({ overall_rating: 5, request_id: "r1", submitted_at: "2026-01-01T10:00:00Z" }),
        resp({ overall_rating: 1, request_id: "r1", submitted_at: "2026-01-02T10:00:00Z" }),
      ] },
    ]);
    expect(r.avgRating).toBe(1);
  });

  it("respostas sem identificação de pedido contam todas", () => {
    const r = aggregateFeedbackSummary([
      { relationship: "peer", responses: [resp({ overall_rating: 5 }), resp({ overall_rating: 3 })] },
    ]);
    expect(r.totalResponses).toBe(2);
  });

  it("forças repetidas viram uma entrada só", () => {
    const r = aggregateFeedbackSummary([
      { relationship: "peer", responses: [resp({ strengths: "Proativo" }), resp({ strengths: "proativo" })] },
    ]);
    expect(r.commonStrengths).toEqual(["Proativo"]);
  });

  it("comentários ordenados por frequência e depois alfabeticamente", () => {
    const r = aggregateFeedbackSummary([
      { relationship: "peer", responses: [
        resp({ strengths: "Zelo" }),
        resp({ strengths: "Organização" }),
        resp({ strengths: "Zelo" }),
        resp({ strengths: "Organização" }),
        resp({ strengths: "Empatia" }),
      ] },
    ]);
    expect(r.commonStrengths).toEqual(["Organização", "Zelo", "Empatia"]);
  });

  it("espaços extras e quebras são normalizados no agrupamento", () => {
    const r = aggregateFeedbackSummary([
      { relationship: "peer", responses: [resp({ improvements: "Melhorar  prazos" }), resp({ improvements: "melhorar prazos" })] },
    ]);
    expect(r.commonImprovements).toEqual(["Melhorar  prazos"]);
  });

  it("comentários vazios ou só espaços são ignorados", () => {
    const r = aggregateFeedbackSummary([
      { relationship: "peer", responses: [resp({ strengths: "   " }), resp({ strengths: "" }), resp({ strengths: null })] },
    ]);
    expect(r.commonStrengths).toEqual([]);
  });

  it("no máximo 5 destaques e 5 pontos de melhoria", () => {
    const textos = ["A", "B", "C", "D", "E", "F", "G"];
    const r = aggregateFeedbackSummary([
      { relationship: "peer", responses: textos.map((t) => resp({ strengths: t, improvements: t })) },
    ]);
    expect(r.commonStrengths).toHaveLength(5);
    expect(r.commonImprovements).toHaveLength(5);
  });

  it("linha sem respostas não quebra", () => {
    const r = aggregateFeedbackSummary([{ relationship: "peer", responses: undefined as any }]);
    expect(r.totalResponses).toBe(0);
  });
});

describe("allowedRelationshipsForCycle", () => {
  it("ciclo 360 aceita gestor, liderado, par e autoavaliação", () => {
    expect(allowedRelationshipsForCycle("360")).toEqual(["manager", "direct_report", "peer", "self"]);
  });

  it("ciclo de gestor aceita gestor e liderado", () => {
    expect(allowedRelationshipsForCycle("manager")).toEqual(["manager", "direct_report"]);
  });

  it("ciclo de pares aceita só pares", () => {
    expect(allowedRelationshipsForCycle("peer")).toEqual(["peer"]);
  });

  it("ciclo de autoavaliação aceita só a si mesmo", () => {
    expect(allowedRelationshipsForCycle("self")).toEqual(["self"]);
  });

  it("tipo desconhecido cai no 360", () => {
    expect(allowedRelationshipsForCycle("qualquer" as any)).toEqual(["manager", "direct_report", "peer", "self"]);
  });
});

describe("feedbackService — leituras", () => {
  it("pedidos pendentes sem sessão geram erro claro", async () => {
    h.state.user = null;
    await expect(feedbackService.getMyPendingRequests()).rejects.toThrow("Sessão expirada. Entre novamente para continuar.");
  });

  it("pedidos pendentes filtram por avaliador e situação, ordenados por prazo", async () => {
    h.ler("feedback_requests", { data: [{ id: "f1", to_user_id: "u2", cycle: { id: "c1", questions: [] } }], error: null });
    h.ler("profiles", { data: [{ id: "u2", display_name: "Bia", avatar_url: null }], error: null });

    const r = await feedbackService.getMyPendingRequests();

    const c = h.ops("feedback_requests", "eq");
    expect(c.map((x: any) => x.args)).toEqual([["from_user_id", "me"]]);
    expect(h.ops("feedback_requests", "in")[0].args).toEqual(["status", ["pending", "in_progress"]]);
    expect(h.ops("feedback_requests", "order")[0].args).toEqual(["due_date", { ascending: true }]);
    expect(r[0].to_user).toEqual({ display_name: "Bia", avatar_url: null });
  });

  it("pedido sem ciclo não quebra", async () => {
    h.ler("feedback_requests", { data: [{ id: "f1", to_user_id: "u2", cycle: null }], error: null });
    h.ler("profiles", { data: [], error: null });

    const r = await feedbackService.getMyPendingRequests();

    expect(r[0].cycle).toBeUndefined();
  });

  it("pedidos recebidos filtram por avaliado e situação enviada", async () => {
    h.ler("feedback_requests", { data: [{ id: "f1", from_user_id: "u2", cycle: null }], error: null });
    h.ler("profiles", { data: [{ id: "u2", display_name: "Bia", avatar_url: "a.png" }], error: null });

    const r = await feedbackService.getReceivedFeedback();

    expect(h.ops("feedback_requests", "eq").map((x: any) => x.args)).toEqual([["to_user_id", "me"], ["status", "submitted"]]);
    expect(h.ops("feedback_requests", "order")[0].args).toEqual(["updated_at", { ascending: false }]);
    expect(r[0].from_user).toEqual({ display_name: "Bia", avatar_url: "a.png" });
  });

  it("lista vazia não consulta perfis", async () => {
    h.ler("feedback_requests", { data: [], error: null });

    await feedbackService.getMyPendingRequests();

    expect(h.ops("profiles", "select")).toHaveLength(0);
  });

  it("recebidos sem sessão geram erro claro", async () => {
    h.state.user = null;
    await expect(feedbackService.getReceivedFeedback()).rejects.toThrow("Sessão expirada");
  });
});

describe("feedbackService — envio", () => {
  it("cria pedido devolvendo null quando não consegue reler a linha", async () => {
    h.ler("feedback_requests", { data: null, error: null });

    const r = await feedbackService.createFeedbackRequest("c1", "u1", "u2", "peer");

    expect(h.ops("feedback_requests", "insert")[0].args[0]).toMatchObject({ cycle_id: "c1", relationship: "peer" });
    expect(r).toBeNull();
  });

  it("pedido repetido não cria segunda resposta", async () => {
    h.ler("feedback_responses", { data: { id: "resp1" }, error: null });
    h.ler("feedback_requests", { error: null });

    const r = await feedbackService.submitFeedback("f1", { q1: 5 }, "Proativo", "Prazos", 4);

    expect(h.ops("feedback_responses", "insert")).toHaveLength(0);
    expect(r).toMatchObject({ id: "resp1" });
  });

  it("resposta nova é gravada antes de marcar o pedido como enviado", async () => {
    h.ler("feedback_responses", { data: null, error: null }, { data: { id: "resp1" }, error: null });
    h.ler("feedback_requests", { error: null });

    await feedbackService.submitFeedback("f1", { q1: 5 }, "Proativo", "Prazos", 4, true);

    expect(h.ops("feedback_responses", "insert")[0].args[0]).toEqual({
      request_id: "f1", answers: { q1: 5 }, strengths: "Proativo", improvements: "Prazos",
      overall_rating: 4, is_anonymous: true,
    });
    expect(h.ops("feedback_requests", "update")[0].args[0]).toEqual({ status: "submitted" });
  });

  it("falha ao gravar a resposta impede marcar o pedido como enviado", async () => {
    h.ler("feedback_responses", { data: null, error: null }, { data: null, error: { message: "x" } });

    await expect(feedbackService.submitFeedback("f1", { q1: 5 })).rejects.toEqual({ message: "x" });
    expect(h.ops("feedback_requests", "update")).toHaveLength(0);
  });

  it("envio nunca é anônimo por padrão", async () => {
    h.ler("feedback_responses", { data: null, error: null }, { data: { id: "resp1" }, error: null });
    h.ler("feedback_requests", { error: null });

    await feedbackService.submitFeedback("f1", {});

    expect(h.ops("feedback_responses", "insert")[0].args[0].is_anonymous).toBe(false);
  });

  it("falha ao marcar como enviado propaga", async () => {
    h.ler("feedback_responses", { data: { id: "resp1" }, error: null });
    h.ler("feedback_requests", { error: { message: "x" } });

    await expect(feedbackService.submitFeedback("f1", {})).rejects.toEqual({ message: "x" });
  });

  it("busca a resposta existente do pedido", async () => {
    h.ler("feedback_responses", { data: { id: "resp1" }, error: null });

    const r = await feedbackService.getFeedbackResponse("f1");

    expect(h.ops("feedback_responses", "eq")[0].args).toEqual(["request_id", "f1"]);
    expect(r).toMatchObject({ id: "resp1" });
  });
});
