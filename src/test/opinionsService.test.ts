import { beforeEach, describe, expect, it, vi } from "vitest";
import { opinionsService, type OpinionScope } from "@/services/opinionsService";

const db = vi.hoisted(() => {
  const state: any = { porTabela: new Map<string, any>(), rpcs: new Map<string, any>(), calls: [] as any[] };
  const resposta = (t: string) => state.porTabela.get(t) ?? { data: [], error: null };

  const novoBuilder = () => {
    const b: any = {};
    for (const op of ["select", "eq", "order", "insert", "maybeSingle"]) {
      b[op] = (...a: any[]) => {
        state.calls.push({ op, args: a });
        return op === "maybeSingle" ? Promise.resolve(b._tabela ? resposta(b._tabela) : { data: null, error: null }) : b;
      };
    }
    b.then = (ok: any, err: any) => Promise.resolve(resposta(b._tabela)).then(ok, err);
    return b;
  };

  return {
    state,
    from: (t: string) => {
      const b = novoBuilder();
      b._tabela = t;
      state.calls.push({ op: "from", args: [t] });
      return b;
    },
    rpc: (nome: string, args: any) => {
      state.calls.push({ op: "rpc", args: [nome, args] });
      const r = state.rpcs.get(nome) ?? { data: null, error: null };
      return Promise.resolve(r);
    },
    definir: (t: string, r: any) => state.porTabela.set(t, r),
    definirRpc: (n: string, r: any) => state.rpcs.set(n, r),
  };
});

const espiao = vi.hoisted(() => ({ apiError: vi.fn() }));
const auth = vi.hoisted(() => ({ getUser: vi.fn() }));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: db.from, rpc: db.rpc, auth: { getUser: auth.getUser } },
}));
vi.mock("@/services/loggingService", () => ({ logger: { apiError: espiao.apiError } }));

beforeEach(() => {
  db.state.porTabela.clear();
  db.state.rpcs.clear();
  db.state.calls.length = 0;
  espiao.apiError.mockClear();
  auth.getUser.mockReset();
  auth.getUser.mockResolvedValue({ data: { user: { id: "u1" } } });
});

const rascunhoValido = {
  content: "Sugiro uma pausa semanal para o time de operações respirar.",
  category: "suggestion" as const,
  urgency: "normal" as const,
  isAnonymous: true,
};

describe("opinionsService.listFeed", () => {
  it("chama a RPC com escopo, status e limite 100", async () => {
    db.definirRpc("get_opinion_feed", { data: [], error: null });

    await opinionsService.listFeed("queue", "new");

    const chamada = db.state.calls.find((c: any) => c.op === "rpc");
    expect(chamada.args[0]).toBe("get_opinion_feed");
    expect(chamada.args[1]).toEqual({ p_scope: "queue", p_status: "new", p_limit: 100 });
  });

  it("status padrão é nulo", async () => {
    await opinionsService.listFeed("mine");

    const chamada = db.state.calls.find((c: any) => c.op === "rpc");
    expect(chamada.args[1].p_status).toBeNull();
  });

  it("descarta linhas que a guarda de anonimato rejeita", async () => {
    db.definirRpc("get_opinion_feed", { data: [{ id: null }, { id: "o1", content: "x" }], error: null });

    const r = await opinionsService.listFeed("mine");

    expect(r).toHaveLength(1);
  });

  it("erro da RPC vira Error legível e vai para o log", async () => {
    db.definirRpc("get_opinion_feed", { data: null, error: { message: "sem permissao" } });

    await expect(opinionsService.listFeed("queue")).rejects.toThrow("Não foi possível carregar o canal de opiniões");
    expect(espiao.apiError).toHaveBeenCalledWith("opinion_feed", { message: "sem permissao" }, "opinionsService");
  });

  it("erro que já é Error é repassado como está", async () => {
    const erro = new Error("custom");
    db.definirRpc("get_opinion_feed", { data: null, error: erro });

    await expect(opinionsService.listFeed("mine")).rejects.toBe(erro);
  });
});

describe("opinionsService.create", () => {
  it("valida antes de tocar no banco", async () => {
    await expect(opinionsService.create({ ...rascunhoValido, content: "curto" })).rejects.toThrow(
      "Escreva ao menos 10 caracteres.",
    );

    expect(db.state.calls.filter((c: any) => c.op === "from")).toHaveLength(0);
    expect(auth.getUser).not.toHaveBeenCalled();
  });

  it("exige sessão ativa", async () => {
    auth.getUser.mockResolvedValue({ data: { user: null } });

    await expect(opinionsService.create(rascunhoValido)).rejects.toThrow("Sessão expirada");
  });

  it("grava com o id do usuário logado e devolve o id", async () => {
    db.definir("opinions", { data: { id: "o1" }, error: null });

    const id = await opinionsService.create(rascunhoValido);

    expect(id).toBe("o1");
    const payload = db.state.calls.find((c: any) => c.op === "insert").args[0];
    expect(payload.sender_id).toBe("u1");
    expect(payload.is_anonymous).toBe(true);
    expect(payload.category).toBe("suggestion");
  });

  it("normaliza categoria e urgência inválidas em vez de gravar lixo", async () => {
    db.definir("opinions", { data: { id: "o2" }, error: null });

    await expect(
      opinionsService.create({ ...rascunhoValido, category: "besteira" as any, urgency: "urgentissimo" as any }),
    ).rejects.toThrow("Categoria inválida. Urgência inválida.");
  });

  it("categoria vazia cai para sugestão sem erro", async () => {
    db.definir("opinions", { data: { id: "o3" }, error: null });

    await opinionsService.create({ ...rascunhoValido, category: "" as any });

    const payload = db.state.calls.find((c: any) => c.op === "insert").args[0];
    expect(payload.category).toBe("suggestion");
  });

  it("erro do banco vira mensagem para o usuário", async () => {
    db.definir("opinions", { data: null, error: { message: "fk" } });

    await expect(opinionsService.create(rascunhoValido)).rejects.toThrow("Não foi possível enviar sua manifestação");
    expect(espiao.apiError).toHaveBeenCalledWith("opinion_create", { message: "fk" }, "opinionsService");
  });

  it("id ausente na resposta vira string vazia", async () => {
    db.definir("opinions", { data: null, error: null });

    await expect(opinionsService.create(rascunhoValido)).resolves.toBe("");
  });
});

describe("opinionsService.toggleSupport", () => {
  it("lê a primeira linha quando a RPC devolve array", async () => {
    db.definirRpc("toggle_opinion_support", { data: [{ supported: true, support_count: 7 }], error: null });

    await expect(opinionsService.toggleSupport("o1")).resolves.toEqual({ supported: true, supportCount: 7 });
  });

  it("aceita retorno em objeto único", async () => {
    db.definirRpc("toggle_opinion_support", { data: { supported: false, support_count: 0 }, error: null });

    await expect(opinionsService.toggleSupport("o1")).resolves.toEqual({ supported: false, supportCount: 0 });
  });

  it("resposta vazia vira não apoiado com zero", async () => {
    db.definirRpc("toggle_opinion_support", { data: null, error: null });

    await expect(opinionsService.toggleSupport("o1")).resolves.toEqual({ supported: false, supportCount: 0 });
  });

  it("support_count vem como texto e é convertido em número", async () => {
    db.definirRpc("toggle_opinion_support", { data: { supported: true, support_count: "12" }, error: null });

    await expect(opinionsService.toggleSupport("o1")).resolves.toEqual({ supported: true, supportCount: 12 });
  });

  it("erro vira mensagem para o usuário", async () => {
    db.definirRpc("toggle_opinion_support", { data: null, error: { message: "x" } });

    await expect(opinionsService.toggleSupport("o1")).rejects.toThrow("Não foi possível registrar seu apoio");
    expect(espiao.apiError).toHaveBeenCalledWith("opinion_support", { message: "x" }, "opinionsService");
  });
});

describe("opinionsService.respond", () => {
  it("passa os padrões (não interna, sem mudança de situação)", async () => {
    db.definirRpc("respond_to_opinion", { data: "r1", error: null });

    const id = await opinionsService.respond({ opinionId: "o1", content: "vamos avaliar" });

    expect(id).toBe("r1");
    const chamada = db.state.calls.find((c: any) => c.op === "rpc");
    expect(chamada.args[1]).toEqual({
      p_opinion_id: "o1",
      p_content: "vamos avaliar",
      p_is_internal: false,
      p_status: null,
    });
  });

  it("respeita nota interna e situação informadas", async () => {
    db.definirRpc("respond_to_opinion", { data: "r2", error: null });

    await opinionsService.respond({ opinionId: "o1", content: "nota", isInternal: true, status: "resolved" });

    const chamada = db.state.calls.find((c: any) => c.op === "rpc");
    expect(chamada.args[1].p_is_internal).toBe(true);
    expect(chamada.args[1].p_status).toBe("resolved");
  });

  it("erro vira mensagem para o usuário", async () => {
    db.definirRpc("respond_to_opinion", { data: null, error: { message: "x" } });

    await expect(opinionsService.respond({ opinionId: "o1", content: "y" })).rejects.toThrow(
      "Não foi possível registrar a resposta",
    );
  });
});

describe("opinionsService.setStatus", () => {
  it("repassa opinião e situação para a RPC", async () => {
    await opinionsService.setStatus("o1", "read");

    const chamada = db.state.calls.find((c: any) => c.op === "rpc");
    expect(chamada.args).toEqual(["set_opinion_status", { p_opinion_id: "o1", p_status: "read" }]);
  });

  it("erro vira mensagem para o usuário", async () => {
    db.definirRpc("set_opinion_status", { data: null, error: { message: "x" } });

    await expect(opinionsService.setStatus("o1", "archived")).rejects.toThrow("Não foi possível atualizar a situação");
    expect(espiao.apiError).toHaveBeenCalledWith("opinion_status", { message: "x" }, "opinionsService");
  });
});

describe("opinionsService.generateActionPlan", () => {
  it("devolve o id do plano gerado", async () => {
    db.definirRpc("generate_action_plan_from_opinion", { data: "p1", error: null });

    await expect(opinionsService.generateActionPlan("o1")).resolves.toBe("p1");
  });

  it("resposta vazia vira erro explícito", async () => {
    db.definirRpc("generate_action_plan_from_opinion", { data: "", error: null });

    await expect(opinionsService.generateActionPlan("o1")).rejects.toThrow("O plano de ação não pôde ser criado.");
  });

  it("resposta não textual vira erro explícito", async () => {
    db.definirRpc("generate_action_plan_from_opinion", { data: { id: "p1" }, error: null });

    await expect(opinionsService.generateActionPlan("o1")).rejects.toThrow("O plano de ação não pôde ser criado.");
  });

  it("erro da RPC vira mensagem para o usuário", async () => {
    db.definirRpc("generate_action_plan_from_opinion", { data: null, error: { message: "x" } });

    await expect(opinionsService.generateActionPlan("o1")).rejects.toThrow("Não foi possível gerar o plano de ação");
  });
});

describe("opinionsService.listResponses", () => {
  it("converte as linhas do banco para o formato do feed", async () => {
    db.definir("opinion_responses", {
      data: [{ id: 1, opinion_id: "o1", content: "ok", is_internal: true, created_at: "2026-01-01T00:00:00Z" }],
      error: null,
    });

    await expect(opinionsService.listResponses("o1")).resolves.toEqual([
      { id: "1", opinionId: "o1", content: "ok", isInternal: true, createdAt: "2026-01-01T00:00:00Z" },
    ]);
  });

  it("is_internal só é verdadeiro quando é true de fato", async () => {
    db.definir("opinion_responses", {
      data: [{ id: "r1", opinion_id: "o1", content: null, is_internal: "true", created_at: "x" }],
      error: null,
    });

    const [r] = await opinionsService.listResponses("o1");
    expect(r.isInternal).toBe(false);
    expect(r.content).toBe("");
  });

  it("filtra pela manifestação e ordena por data crescente", async () => {
    db.definir("opinion_responses", { data: [], error: null });

    await opinionsService.listResponses("o1");

    expect(db.state.calls.filter((c: any) => c.op === "eq").map((c: any) => c.args)).toEqual([["opinion_id", "o1"]]);
    expect(db.state.calls.filter((c: any) => c.op === "order").map((c: any) => c.args)).toEqual([
      ["created_at", { ascending: true }],
    ]);
  });

  it("devolve lista vazia quando não há respostas", async () => {
    db.definir("opinion_responses", { data: null, error: null });

    await expect(opinionsService.listResponses("o1")).resolves.toEqual([]);
  });

  it("erro vira mensagem para o usuário", async () => {
    db.definir("opinion_responses", { data: null, error: { message: "x" } });

    await expect(opinionsService.listResponses("o1")).rejects.toThrow("Não foi possível carregar as respostas");
    expect(espiao.apiError).toHaveBeenCalledWith("opinion_responses", { message: "x" }, "opinionsService");
  });
});

describe("tipos de escopo", () => {
  it("só existem dois escopos", () => {
    const escopos: OpinionScope[] = ["mine", "queue"];
    expect(escopos).toHaveLength(2);
  });
});
