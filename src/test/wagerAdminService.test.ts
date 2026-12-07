import { beforeEach, describe, expect, it, vi } from "vitest";
import { wagerAdminService } from "@/services/wagerAdminService";
import type { WagerQuestionDraft } from "@/lib/wagerAuthoring";

const db = vi.hoisted(() => {
  const state: any = { filas: new Map<string, any[]>(), calls: [] as any[] };
  const proxima = (chave: string) => {
    const f = state.filas.get(chave);
    if (f && f.length > 0) return f.shift();
    return { data: null, error: null };
  };
  const builder = (tabela: string) => {
    const b: any = {};
    for (const op of ["delete", "eq", "select"]) {
      b[op] = (...a: any[]) => { state.calls.push({ op, args: a, tabela }); return b; };
    }
    b.then = (ok: any, err: any) => Promise.resolve(proxima(tabela)).then(ok, err);
    return b;
  };
  return {
    state,
    from: (t: string) => builder(t),
    rpc: (nome: string, args: any) => {
      state.calls.push({ op: "rpc", args: [nome, args], tabela: "rpc" });
      return Promise.resolve(proxima(`rpc:${nome}`));
    },
    ler: (chave: string, ...rs: any[]) => state.filas.set(chave, rs),
    rpcs: () => state.calls.filter((c: any) => c.op === "rpc"),
    rpcArgs: (nome: string) => state.calls.filter((c: any) => c.op === "rpc" && c.args[0] === nome).map((c: any) => c.args[1]),
  };
});

const espiao = vi.hoisted(() => ({ error: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: db.from, rpc: db.rpc } }));
vi.mock("@/services/loggingService", () => ({ logger: { error: espiao.error } }));

function linha(over: Record<string, any> = {}) {
  return {
    id: "q1",
    question: "Qual  time  vence?",
    options: [
      { id: "a", label: "Time A" },
      { id: "b", label: "Time B" },
    ],
    correct_option: "a",
    explanation: "  Porque sim  ",
    difficulty: "hard",
    base_multiplier: 2.567,
    max_stake: 250,
    scheduled_date: "2026-12-10T00:00:00.000Z",
    is_active: true,
    total_entries: 12,
    correct_entries: 7,
    total_staked: 900,
    coins_delta: -30,
    ...over,
  };
}

function rascunho(over: Partial<WagerQuestionDraft> = {}): WagerQuestionDraft {
  return {
    question: "Qual time vence o clássico?",
    options: [
      { id: "a", label: "Time A" },
      { id: "b", label: "Time B" },
    ],
    correctOption: "a",
    explanation: "Time A está melhor.",
    difficulty: "medium",
    multiplier: 2,
    maxStake: 100,
    scheduledDate: "2026-12-10",
    isActive: true,
    ...over,
  };
}

beforeEach(() => {
  db.state.filas.clear();
  db.state.calls.length = 0;
  espiao.error.mockClear();
});

describe("wagerAdminService.list", () => {
  it("mapeia o payload do banco para o formato do painel", async () => {
    db.ler("rpc:list_wager_questions", { data: { success: true, questions: [linha()] }, error: null });

    const [q] = await wagerAdminService.list();

    expect(q.id).toBe("q1");
    expect(q.question).toBe("Qual time vence?");
    expect(q.options).toEqual([
      { id: "a", label: "Time A" },
      { id: "b", label: "Time B" },
    ]);
    expect(q.correctOption).toBe("a");
    expect(q.explanation).toBe("Porque sim");
    expect(q.difficulty).toBe("hard");
    expect(q.maxStake).toBe(250);
    expect(q.scheduledDate).toBe("2026-12-10");
    expect(q.isActive).toBe(true);
    expect(q.totalEntries).toBe(12);
    expect(q.correctEntries).toBe(7);
    expect(q.totalStaked).toBe(900);
    expect(q.coinsDelta).toBe(-30);
  });

  it("passa o intervalo de datas para a RPC", async () => {
    db.ler("rpc:list_wager_questions", { data: { success: true, questions: [] }, error: null });

    await wagerAdminService.list("2026-12-01", "2026-12-31");

    expect(db.rpcArgs("list_wager_questions")[0]).toEqual({ p_from: "2026-12-01", p_to: "2026-12-31" });
  });

  it("sem intervalo envia undefined", async () => {
    db.ler("rpc:list_wager_questions", { data: { success: true, questions: [] }, error: null });

    await wagerAdminService.list();

    expect(db.rpcArgs("list_wager_questions")[0]).toEqual({ p_from: undefined, p_to: undefined });
  });

  it("dificuldade desconhecida cai em medium", async () => {
    db.ler("rpc:list_wager_questions", { data: { success: true, questions: [linha({ difficulty: "impossivel" })] }, error: null });

    const [q] = await wagerAdminService.list();

    expect(q.difficulty).toBe("medium");
  });

  it("multiplicador e aposta são limitados aos valores do jogo", async () => {
    db.ler("rpc:list_wager_questions", {
      data: { success: true, questions: [linha({ base_multiplier: 99, max_stake: 1 }), linha({ id: "q2", base_multiplier: 0, max_stake: 999999 })] },
      error: null,
    });

    const [alto, baixo] = await wagerAdminService.list();

    expect(alto.multiplier).toBe(5);
    expect(alto.maxStake).toBe(10);
    expect(baixo.multiplier).toBe(1.1);
    expect(baixo.maxStake).toBe(1000);
  });

  it("descarta alternativas sem id ou repetidas e usa o id como label", async () => {
    db.ler("rpc:list_wager_questions", {
      data: {
        success: true,
        questions: [
          linha({
            options: [{ id: "a" }, { id: "a", label: "Repetida" }, { label: "sem id" }, null, "texto", { id: "c", label: "C" }],
          }),
        ],
      },
      error: null,
    });

    const [q] = await wagerAdminService.list();

    expect(q.options).toEqual([
      { id: "a", label: "a" },
      { id: "c", label: "C" },
    ]);
  });

  it("options que não é array vira lista vazia", async () => {
    db.ler("rpc:list_wager_questions", { data: { success: true, questions: [linha({ options: "nada" })] }, error: null });

    const [q] = await wagerAdminService.list();

    expect(q.options).toEqual([]);
  });

  it("explanation vazia vira null", async () => {
    db.ler("rpc:list_wager_questions", { data: { success: true, questions: [linha({ explanation: "   " })] }, error: null });

    const [q] = await wagerAdminService.list();

    expect(q.explanation).toBeNull();
  });

  it("descarta perguntas sem id", async () => {
    db.ler("rpc:list_wager_questions", {
      data: { success: true, questions: [linha({ id: null }), null, linha({ id: "q9" })] },
      error: null,
    });

    const lista = await wagerAdminService.list();

    expect(lista).toHaveLength(1);
    expect(lista[0].id).toBe("q9");
  });

  it("números de participação nunca ficam negativos", async () => {
    db.ler("rpc:list_wager_questions", {
      data: { success: true, questions: [linha({ total_entries: -5, correct_entries: "abc", total_staked: -1 })] },
      error: null,
    });

    const [q] = await wagerAdminService.list();

    expect(q.totalEntries).toBe(0);
    expect(q.correctEntries).toBe(0);
    expect(q.totalStaked).toBe(0);
  });

  it("is_active só é verdadeiro quando vem true", async () => {
    db.ler("rpc:list_wager_questions", {
      data: { success: true, questions: [linha({ is_active: "true" }), linha({ id: "q2", is_active: 1 })] },
      error: null,
    });

    const lista = await wagerAdminService.list();

    expect(lista[0].isActive).toBe(false);
    expect(lista[1].isActive).toBe(false);
  });

  it("resposta sem a chave questions vira lista vazia", async () => {
    db.ler("rpc:list_wager_questions", { data: { success: true }, error: null });

    await expect(wagerAdminService.list()).resolves.toEqual([]);
  });

  it("success falso lança o motivo devolvido", async () => {
    db.ler("rpc:list_wager_questions", { data: { success: false, reason: "sem_permissao" }, error: null });

    await expect(wagerAdminService.list()).rejects.toThrow("sem_permissao");
  });

  it("success falso sem motivo lança unknown_error", async () => {
    db.ler("rpc:list_wager_questions", { data: { success: false }, error: null });

    await expect(wagerAdminService.list()).rejects.toThrow("unknown_error");
  });

  it("data null vira unknown_error em vez de estourar", async () => {
    db.ler("rpc:list_wager_questions", { data: null, error: null });

    await expect(wagerAdminService.list()).rejects.toThrow("unknown_error");
  });

  it("erro da RPC é registrado no log e propagado", async () => {
    const erro = new Error("rpc caiu");
    db.ler("rpc:list_wager_questions", { data: null, error: erro });

    await expect(wagerAdminService.list()).rejects.toBe(erro);
    expect(espiao.error).toHaveBeenCalledWith("Falha ao listar perguntas do dia", "wagerAdminService.list", erro);
  });
});

describe("wagerAdminService.save", () => {
  it("rascunho inválido não chama o banco e devolve o primeiro problema", async () => {
    const r = await wagerAdminService.save(rascunho({ question: "  " }));

    expect(r.success).toBe(false);
    expect(r.reason).toBe("Escreva o enunciado da pergunta.");
    expect(db.rpcs()).toHaveLength(0);
  });

  it("envia o rascunho normalizado e limitado", async () => {
    db.ler("rpc:save_wager_question", { data: { success: true, id: "q1" }, error: null });

    await wagerAdminService.save(
      rascunho({ question: "  Qual   time  vence?  ", multiplier: 4.567, maxStake: 1000, id: "q1", explanation: "  ok  " })
    );

    const args = db.rpcArgs("save_wager_question")[0];
    expect(args.p_question).toBe("Qual time vence?");
    expect(args.p_explanation).toBe("ok");
    expect(args.p_multiplier).toBe(4.57);
    expect(args.p_max_stake).toBe(1000);
    expect(args.p_id).toBe("q1");
    expect(args.p_scheduled_date).toBe("2026-12-10");
    expect(args.p_difficulty).toBe("medium");
    expect(args.p_is_active).toBe(true);
  });

  it("pergunta nova não envia p_id", async () => {
    db.ler("rpc:save_wager_question", { data: { success: true, id: "novo" }, error: null });

    await wagerAdminService.save(rascunho({ id: null }));

    expect(db.rpcArgs("save_wager_question")[0].p_id).toBeUndefined();
  });

  it("explicação vazia é enviada como undefined", async () => {
    db.ler("rpc:save_wager_question", { data: { success: true }, error: null });

    await wagerAdminService.save(rascunho({ explanation: "   " }));

    expect(db.rpcArgs("save_wager_question")[0].p_explanation).toBeUndefined();
  });

  it("devolve o corpo da resposta do banco", async () => {
    db.ler("rpc:save_wager_question", { data: { success: true, id: "q1", locked: true, entries: 4 }, error: null });

    const r = await wagerAdminService.save(rascunho());

    expect(r).toEqual({ success: true, id: "q1", locked: true, entries: 4 });
  });

  it("resposta vazia do banco vira falha", async () => {
    db.ler("rpc:save_wager_question", { data: null, error: null });

    await expect(wagerAdminService.save(rascunho())).resolves.toEqual({ success: false });
  });

  it("erro da RPC é registrado e propagado", async () => {
    const erro = new Error("unique");
    db.ler("rpc:save_wager_question", { data: null, error: erro });

    await expect(wagerAdminService.save(rascunho())).rejects.toBe(erro);
    expect(espiao.error).toHaveBeenCalledWith("Falha ao salvar pergunta do dia", "wagerAdminService.save", erro);
  });
});

describe("wagerAdminService.saveMany", () => {
  it("conta salvas e falhas sem parar no primeiro erro", async () => {
    db.ler(
      "rpc:save_wager_question",
      { data: { success: true }, error: null },
      { data: { success: false, reason: "data_ocupada" }, error: null },
      { data: null, error: new Error("timeout") }
    );

    const r = await wagerAdminService.saveMany([
      rascunho({ scheduledDate: "2026-12-10" }),
      rascunho({ scheduledDate: "2026-12-11" }),
      rascunho({ scheduledDate: "2026-12-12" }),
    ]);

    expect(r.saved).toBe(1);
    expect(r.failures).toEqual([
      { date: "2026-12-11", reason: "data_ocupada" },
      { date: "2026-12-12", reason: "timeout" },
    ]);
  });

  it("salva em sequência, na ordem das datas", async () => {
    db.ler("rpc:save_wager_question", { data: { success: true }, error: null }, { data: { success: true }, error: null });

    await wagerAdminService.saveMany([
      rascunho({ scheduledDate: "2026-12-01" }),
      rascunho({ scheduledDate: "2026-12-02" }),
    ]);

    expect(db.rpcArgs("save_wager_question").map((a: any) => a.p_scheduled_date)).toEqual(["2026-12-01", "2026-12-02"]);
  });

  it("rascunho inválido entra como falha sem tocar no banco", async () => {
    const r = await wagerAdminService.saveMany([rascunho({ question: "" })]);

    expect(r.saved).toBe(0);
    expect(r.failures).toHaveLength(1);
    expect(db.rpcs()).toHaveLength(0);
  });

  it("lista vazia devolve zero", async () => {
    await expect(wagerAdminService.saveMany([])).resolves.toEqual({ saved: 0, failures: [] });
  });

  it("erro sem mensagem usa texto padrão", async () => {
    db.ler("rpc:save_wager_question", { data: null, error: "erro em texto" });

    const r = await wagerAdminService.saveMany([rascunho()]);

    expect(r.failures[0].reason).toBe("erro desconhecido");
  });
});

describe("wagerAdminService.remove", () => {
  it("apaga pelo id", async () => {
    db.ler("wager_questions", { data: null, error: null });

    await wagerAdminService.remove("q1");

    const eq = db.state.calls.filter((c: any) => c.op === "eq" && c.tabela === "wager_questions");
    expect(eq[0].args).toEqual(["id", "q1"]);
  });

  it("erro é registrado e propagado", async () => {
    const erro = new Error("fk");
    db.ler("wager_questions", { data: null, error: erro });

    await expect(wagerAdminService.remove("q1")).rejects.toBe(erro);
    expect(espiao.error).toHaveBeenCalledWith("Falha ao remover pergunta do dia", "wagerAdminService.remove", erro);
  });
});
