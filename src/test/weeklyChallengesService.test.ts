import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { weeklyChallengesService } from "@/services/weeklyChallengesService";

const h = vi.hoisted(() => {
  const state: any = { filas: new Map<string, any[]>(), calls: [] as any[] };
  const proxima = (t: string) => {
    const f = state.filas.get(t);
    if (f && f.length > 0) return f.shift();
    return { data: null, error: null };
  };
  const builder = (t: string) => {
    const b: any = { then: (ok: any, err: any) => Promise.resolve(proxima(t)).then(ok, err) };
    for (const op of ["select", "eq", "in", "or", "order", "limit", "insert", "update"]) {
      b[op] = (...a: any[]) => { state.calls.push({ op, args: a, tabela: t }); return b; };
    }
    b.single = async () => proxima(t);
    b.maybeSingle = async () => proxima(t);
    return b;
  };
  return {
    state,
    from: (t: string) => builder(t),
    ler: (t: string, ...rs: any[]) => state.filas.set(t, rs),
    ops: (t: string, op: string) => state.calls.filter((c: any) => c.tabela === t && c.op === op),
  };
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: h.from } }));

beforeEach(() => {
  h.state.filas.clear();
  h.state.calls.length = 0;
  vi.useFakeTimers();
  // Quarta-feira, 9 de dezembro de 2026, meio-dia em Brasília.
  vi.setSystemTime(new Date("2026-12-09T15:00:00Z"));
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("weeklyChallengesService — semanas", () => {
  it("cria o desafio com segunda e domingo da semana corrente (fuso de Brasília)", async () => {
    h.ler("weekly_challenges", { data: { id: "w1" }, error: null });

    await weeklyChallengesService.createChallenge("u1", "u2", 100, 120);

    const payload = h.ops("weekly_challenges", "insert")[0].args[0];
    expect(payload.week_start).toBe("2026-12-07"); // segunda
    expect(payload.week_end).toBe("2026-12-13");   // domingo
  });

  it("o desafio nasce zerado e com os XP iniciais", async () => {
    h.ler("weekly_challenges", { data: { id: "w1" }, error: null });

    await weeklyChallengesService.createChallenge("u1", "u2", 100, 120);

    expect(h.ops("weekly_challenges", "insert")[0].args[0]).toMatchObject({
      challenger_id: "u1", opponent_id: "u2",
      challenger_xp_start: 100, opponent_xp_start: 120,
      challenger_xp_gained: 0, opponent_xp_gained: 0,
    });
  });

  it("domingo à noite ainda pertence à mesma semana", async () => {
    vi.setSystemTime(new Date("2026-12-14T02:30:00Z")); // domingo 23:30 em Brasília
    h.ler("weekly_challenges", { data: { id: "w1" }, error: null });

    await weeklyChallengesService.createChallenge("u1", "u2", 0, 0);

    const payload = h.ops("weekly_challenges", "insert")[0].args[0];
    expect(payload.week_start).toBe("2026-12-07");
    expect(payload.week_end).toBe("2026-12-13");
  });

  it("segunda de madrugada já pertence à nova semana", async () => {
    vi.setSystemTime(new Date("2026-12-14T04:00:00Z")); // segunda 01:00 em Brasília
    h.ler("weekly_challenges", { data: { id: "w1" }, error: null });

    await weeklyChallengesService.createChallenge("u1", "u2", 0, 0);

    expect(h.ops("weekly_challenges", "insert")[0].args[0].week_start).toBe("2026-12-14");
  });

  it("erro ao criar propaga", async () => {
    h.ler("weekly_challenges", { error: { message: "x" } });

    await expect(weeklyChallengesService.createChallenge("u1", "u2", 0, 0)).rejects.toEqual({ message: "x" });
  });
});

describe("weeklyChallengesService.getCurrentChallenge", () => {
  it("busca o desafio ativo da semana do usuário", async () => {
    h.ler("weekly_challenges", { data: { id: "w1" }, error: null });

    const r = await weeklyChallengesService.getCurrentChallenge("u1");

    const c = h.state.calls;
    expect(h.ops("weekly_challenges", "or")[0].args[0]).toBe("challenger_id.eq.u1,opponent_id.eq.u1");
    expect(h.ops("weekly_challenges", "eq").map((x: any) => x.args)).toEqual([
      ["week_start", "2026-12-07"], ["status", "active"],
    ]);
    expect(r).toMatchObject({ id: "w1" });
  });

  it("sem desafio devolve null", async () => {
    h.ler("weekly_challenges", { data: null, error: null });

    await expect(weeklyChallengesService.getCurrentChallenge("u1")).resolves.toBeNull();
  });

  it("erro propaga", async () => {
    h.ler("weekly_challenges", { error: { message: "x" } });

    await expect(weeklyChallengesService.getCurrentChallenge("u1")).rejects.toEqual({ message: "x" });
  });
});

describe("weeklyChallengesService — atualização", () => {
  it("atualiza o XP do desafiante", async () => {
    h.ler("weekly_challenges", { error: null });

    await weeklyChallengesService.updateXpGained("w1", "u1", true, 40);

    expect(h.ops("weekly_challenges", "update")[0].args[0]).toEqual({ challenger_xp_gained: 40 });
  });

  it("atualiza o XP do desafiado", async () => {
    h.ler("weekly_challenges", { error: null });

    await weeklyChallengesService.updateXpGained("w1", "u2", false, 25);

    expect(h.ops("weekly_challenges", "update")[0].args[0]).toEqual({ opponent_xp_gained: 25 });
  });

  it("erro na atualização propaga", async () => {
    h.ler("weekly_challenges", { error: { message: "x" } });

    await expect(weeklyChallengesService.updateXpGained("w1", "u1", true, 1)).rejects.toEqual({ message: "x" });
  });

  it("conclui com vencedor", async () => {
    h.ler("weekly_challenges", { error: null });

    await weeklyChallengesService.completeChallenge("w1", "u2");

    expect(h.ops("weekly_challenges", "update")[0].args[0]).toEqual({ status: "completed", winner_id: "u2" });
  });

  it("conclui empatado sem vencedor", async () => {
    h.ler("weekly_challenges", { error: null });

    await weeklyChallengesService.completeChallenge("w1", null);

    expect(h.ops("weekly_challenges", "update")[0].args[0].winner_id).toBeNull();
  });
});

describe("weeklyChallengesService.findOpponent", () => {
  const perfis = Array.from({ length: 12 }, (_, i) => ({ id: `u${i}`, xp: 1000 - i * 10 }));

  it("escolhe alguém entre as 5 posições acima ou abaixo", async () => {
    h.ler("profiles", { data: perfis, error: null });
    const sorteio = vi.spyOn(Math, "random").mockReturnValue(0);

    const r = await weeklyChallengesService.findOpponent("u6", 7);

    // candidatos: índices 1..5 e 7..11 → o primeiro é u1
    expect(r).toEqual({ id: "u1", xp: 990 });
    sorteio.mockRestore();
  });

  it("o sorteio escolhe dentro da faixa de candidatos", async () => {
    h.ler("profiles", { data: perfis, error: null });
    const sorteio = vi.spyOn(Math, "random").mockReturnValue(0.999);

    const r = await weeklyChallengesService.findOpponent("u6", 7);

    expect(r?.id).toBe("u11");
    sorteio.mockRestore();
  });

  it("nunca escolhe o próprio usuário", async () => {
    h.ler("profiles", { data: perfis, error: null });
    vi.spyOn(Math, "random").mockReturnValue(0.5);

    const r = await weeklyChallengesService.findOpponent("u6", 7);

    expect(r?.id).not.toBe("u6");
  });

  it("sem perfis suficientes devolve null", async () => {
    h.ler("profiles", { data: [{ id: "u1", xp: 10 }], error: null });

    await expect(weeklyChallengesService.findOpponent("u1", 1)).resolves.toBeNull();
  });

  it("usuário fora do ranking devolve null", async () => {
    h.ler("profiles", { data: perfis, error: null });

    await expect(weeklyChallengesService.findOpponent("fantasma", 1)).resolves.toBeNull();
  });

  it("quem está no fim do ranking usa a faixa de candidatos disponível", async () => {
    const quatro = perfis.slice(0, 4);
    h.ler("profiles", { data: quatro, error: null });
    vi.spyOn(Math, "random").mockReturnValue(0);

    const r = await weeklyChallengesService.findOpponent("u3", 4);

    // sorteio = 0 → o primeiro da faixa disponível (u0, a 3 posições do fim)
    expect(r?.id).toBe("u0");
  });

  it("fora da faixa de ±5 cai no perfil mais próximo do topo", async () => {
    const cinco = perfis.slice(0, 5);
    h.ler("profiles", { data: cinco, error: null });
    vi.spyOn(Math, "random").mockReturnValue(0.999);

    const r = await weeklyChallengesService.findOpponent("u0", 1);

    // sorteio = 0.999 → o último da faixa
    expect(r?.id).toBe("u4");
  });

  it("ordena o ranking por XP decrescente", async () => {
    h.ler("profiles", { data: perfis, error: null });

    await weeklyChallengesService.findOpponent("u1", 1);

    expect(h.ops("profiles", "order")[0].args).toEqual(["xp", { ascending: false }]);
  });

  it("erro na consulta propaga", async () => {
    h.ler("profiles", { error: { message: "x" } });

    await expect(weeklyChallengesService.findOpponent("u1", 1)).rejects.toEqual({ message: "x" });
  });
});

describe("weeklyChallengesService.getPastChallenges", () => {
  it("busca desafios encerrados, mais recentes primeiro", async () => {
    h.ler("weekly_challenges", { data: [{ id: "w0" }], error: null });

    const r = await weeklyChallengesService.getPastChallenges("u1");

    expect(h.ops("weekly_challenges", "or")[0].args[0]).toBe("challenger_id.eq.u1,opponent_id.eq.u1");
    expect(h.ops("weekly_challenges", "in")[0].args).toEqual(["status", ["completed", "expired"]]);
    expect(h.ops("weekly_challenges", "order")[0].args).toEqual(["week_end", { ascending: false }]);
    expect(h.ops("weekly_challenges", "limit")[0].args).toEqual([10]);
    expect(r).toHaveLength(1);
  });

  it("limite configurável", async () => {
    h.ler("weekly_challenges", { data: [], error: null });

    await weeklyChallengesService.getPastChallenges("u1", 3);

    expect(h.ops("weekly_challenges", "limit")[0].args).toEqual([3]);
  });

  it("lista vazia vira []", async () => {
    h.ler("weekly_challenges", { data: null, error: null });

    await expect(weeklyChallengesService.getPastChallenges("u1")).resolves.toEqual([]);
  });
});
