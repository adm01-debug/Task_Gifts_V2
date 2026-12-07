import { describe, it, expect, beforeEach, vi } from "vitest";

const h = vi.hoisted(() => {
  const state: any = { user: { id: "u1" }, rpc: new Map(), rpcArgs: [], error: null, inserted: null, insertedId: "op1" };
  const b: any = {
    insert(row: any) { state.inserted = row; return b; },
    select() { return b; },
    maybeSingle() { return Promise.resolve({ data: state.insertedId ? { id: state.insertedId } : null, error: state.error }); },
  };
  return { state, b };
});

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => h.b,
    auth: { getUser: () => Promise.resolve({ data: { user: h.state.user } }) },
    rpc: (n: string, args: unknown) => {
      h.state.rpcArgs.push({ n, args });
      return Promise.resolve({ data: h.state.rpc.get(n) ?? null, error: h.state.error });
    },
  },
}));
vi.mock("@/services/loggingService", () => ({
  logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn(), apiError: vi.fn() },
}));

const rascunhoValido = {
  recipientType: "hr" as const,
  category: "suggestion" as const,
  urgency: "normal" as const,
  subject: "Café",
  content: "Sugiro uma máquina de café nova na copa do terceiro andar.",
  isAnonymous: false,
};

describe("opinionsService.create", () => {
  let svc: typeof import("@/services/opinionsService").opinionsService;
  beforeEach(async () => {
    h.state.user = { id: "u1" };
    h.state.error = null;
    h.state.inserted = null;
    h.state.insertedId = "op1";
    h.state.rpc.clear();
    h.state.rpcArgs.length = 0;
    svc = (await import("@/services/opinionsService")).opinionsService;
  });

  it("grava a manifestação em nome de quem enviou", async () => {
    await expect(svc.create(rascunhoValido)).resolves.toBe("op1");
    expect(h.state.inserted).toMatchObject({ sender_id: "u1", category: "suggestion", recipient_type: "hr" });
  });

  it("recusa texto curto sem gravar", async () => {
    await expect(svc.create({ ...rascunhoValido, content: "curto" })).rejects.toThrow(/caracteres/i);
    expect(h.state.inserted).toBeNull();
  });

  it("recusa categoria inventada sem gravar", async () => {
    await expect(
      svc.create({ ...rascunhoValido, category: "hackeada" as never }),
    ).rejects.toThrow(/inválida/i);
    expect(h.state.inserted).toBeNull();
  });

  it("exige sessão para enviar", async () => {
    h.state.user = null;
    await expect(svc.create(rascunhoValido)).rejects.toThrow(/sess/i);
    expect(h.state.inserted).toBeNull();
  });

  it("erro do banco vira mensagem para o usuário", async () => {
    h.state.error = { message: "falha" };
    await expect(svc.create(rascunhoValido)).rejects.toBeInstanceOf(Error);
  });
});

describe("opinionsService RPCs", () => {
  let svc: typeof import("@/services/opinionsService").opinionsService;
  beforeEach(async () => {
    h.state.error = null;
    h.state.rpc.clear();
    h.state.rpcArgs.length = 0;
    svc = (await import("@/services/opinionsService")).opinionsService;
  });

  it("feed vazio devolve lista vazia", async () => {
    await expect(svc.listFeed("mine")).resolves.toEqual([]);
    expect(h.state.rpcArgs[0].args).toMatchObject({ p_scope: "mine", p_limit: 100 });
  });

  it("descarta linha do feed sem id (não pode virar cartão fantasma)", async () => {
    h.state.rpc.set("get_opinion_feed", [{ category: "suggestion" }, null]);
    await expect(svc.listFeed("queue", "open" as never)).resolves.toEqual([]);
  });

  it("apoio devolve estado e contagem", async () => {
    h.state.rpc.set("toggle_opinion_support", [{ supported: true, support_count: 7 }]);

    await expect(svc.toggleSupport("op1")).resolves.toEqual({ supported: true, supportCount: 7 });
  });

  it("apoio com resposta vazia não inventa contagem", async () => {
    await expect(svc.toggleSupport("op1")).resolves.toEqual({ supported: false, supportCount: 0 });
  });

  it("resposta padrão não é interna", async () => {
    h.state.rpc.set("respond_to_opinion", "r1");

    await expect(svc.respond({ opinionId: "op1", content: "vamos avaliar" })).resolves.toBe("r1");
    expect(h.state.rpcArgs[0].args).toMatchObject({ p_is_internal: false, p_status: null });
  });

  it("resposta interna e mudança de situação são enviadas juntas", async () => {
    h.state.rpc.set("respond_to_opinion", "r2");

    await svc.respond({ opinionId: "op1", content: "nota", isInternal: true, status: "in_progress" as never });

    expect(h.state.rpcArgs[0].args).toMatchObject({ p_is_internal: true, p_status: "in_progress" });
  });

  it("gerar plano exige id de volta", async () => {
    h.state.rpc.set("generate_action_plan_from_opinion", "");
    await expect(svc.generateActionPlan("op1")).rejects.toThrow(/plano/i);
  });

  it("gerar plano devolve o id criado", async () => {
    h.state.rpc.set("generate_action_plan_from_opinion", "plan9");
    await expect(svc.generateActionPlan("op1")).resolves.toBe("plan9");
  });

  it("falha ao mudar situação vira mensagem para o usuário", async () => {
    h.state.error = { message: "sem papel" };
    await expect(svc.setStatus("op1", "closed" as never)).rejects.toThrow(/situação/i);
  });
});
