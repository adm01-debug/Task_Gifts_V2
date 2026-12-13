import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => {
  const state: any = { user: { id: "u1" } as any, filas: new Map<string, any[]>(), calls: [] as any[], rpcResultado: { data: null, error: null } };
  const proxima = (t: string) => {
    const f = state.filas.get(t);
    if (f && f.length > 0) return f.shift();
    return { data: null, error: null };
  };
  const builder = (t: string) => {
    const b: any = { then: (ok: any, err: any) => Promise.resolve(proxima(t)).then(ok, err) };
    for (const op of ["select", "eq", "gte", "lte", "order", "insert", "update", "upsert"]) {
      b[op] = (...a: any[]) => { state.calls.push({ op, args: a, tabela: t }); return b; };
    }
    b.single = async () => proxima(t);
    b.maybeSingle = async () => proxima(t);
    return b;
  };
  return {
    state,
    from: (t: string) => builder(t),
    rpc: (nome: string, args: unknown) => {
      state.calls.push({ op: "rpc", args: [nome, args], tabela: "rpc" });
      return Promise.resolve(state.rpcResultado);
    },
    getUser: () => Promise.resolve({ data: { user: state.user } }),
    ler: (t: string, ...rs: any[]) => state.filas.set(t, rs),
    tabela: (t: string) => state.calls.filter((c: any) => c.tabela === t),
  };
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: h.from, rpc: h.rpc, auth: { getUser: h.getUser } } }));
vi.mock("@/lib/diaLocal", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/lib/diaLocal")>();
  return real;
});

import { celebrationsService } from "@/services/celebrationsService";

beforeEach(() => {
  h.state.user = { id: "u1" };
  h.state.filas.clear();
  h.state.calls.length = 0;
  h.state.rpcResultado = { data: null, error: null };
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-08T12:00:00Z"));
});

afterEach(() => {
  vi.useRealTimers();
});

describe("celebrationsService — consultas", () => {
  it("celebrações de hoje filtram pela data local e por serem públicas", async () => {
    h.ler("celebrations", { data: [], error: null });

    await celebrationsService.getTodayCelebrations();

    const eqs = h.tabela("celebrations").filter((x: any) => x.op === "eq").map((x: any) => x.args);
    expect(eqs).toEqual([["celebration_date", "2026-12-08"], ["is_public", true]]);
  });

  it("celebrações de hoje vêm da mais recente para a mais antiga", async () => {
    h.ler("celebrations", { data: [], error: null });

    await celebrationsService.getTodayCelebrations();

    expect(h.tabela("celebrations").find((x: any) => x.op === "order").args).toEqual(["created_at", { ascending: false }]);
  });

  it("traz o perfil do homenageado junto", async () => {
    h.ler("celebrations", { data: [{ id: "c1", profile: { display_name: "Ana", avatar_url: null } }], error: null });

    const r = await celebrationsService.getTodayCelebrations();

    expect(String(h.tabela("celebrations").find((x: any) => x.op === "select").args[0])).toContain("profile:profiles(display_name, avatar_url)");
    expect(r[0].profile?.display_name).toBe("Ana");
  });

  it("sem celebrações devolve []", async () => {
    h.ler("celebrations", { data: null, error: null });

    await expect(celebrationsService.getTodayCelebrations()).resolves.toEqual([]);
  });

  it("erro propaga", async () => {
    h.ler("celebrations", { data: null, error: { message: "rls" } });

    await expect(celebrationsService.getTodayCelebrations()).rejects.toEqual({ message: "rls" });
  });

  it("próximas celebrações usam a janela de dias pedida e ordem crescente", async () => {
    h.ler("celebrations", { data: [], error: null });

    await celebrationsService.getUpcomingCelebrations(10);

    const c = h.tabela("celebrations");
    expect(c.find((x: any) => x.op === "gte").args[0]).toBe("celebration_date");
    expect(c.find((x: any) => x.op === "lte").args[0]).toBe("celebration_date");
    expect(String(c.find((x: any) => x.op === "lte").args[1])).toBe("2026-12-18");
    expect(c.find((x: any) => x.op === "order").args).toEqual(["celebration_date", { ascending: true }]);
    expect(c.find((x: any) => x.op === "eq").args).toEqual(["is_public", true]);
  });

  it("janela padrão de próximas celebrações é 7 dias", async () => {
    h.ler("celebrations", { data: [], error: null });

    await celebrationsService.getUpcomingCelebrations();

    expect(String(h.tabela("celebrations").find((x: any) => x.op === "lte").args[1])).toBe("2026-12-15");
  });

  it("minhas celebrações filtram pelo usuário logado, mais recentes primeiro", async () => {
    h.ler("celebrations", { data: [], error: null });

    await celebrationsService.getMyCelebrations();

    const c = h.tabela("celebrations");
    expect(c.find((x: any) => x.op === "eq").args).toEqual(["user_id", "u1"]);
    expect(c.find((x: any) => x.op === "order").args).toEqual(["celebration_date", { ascending: false }]);
  });

  it("minhas celebrações exigem sessão", async () => {
    h.state.user = null;

    await expect(celebrationsService.getMyCelebrations()).rejects.toThrow("Sessão expirada. Entre novamente para continuar.");
  });
});

describe("celebrationsService — criação", () => {
  it("cria atribuindo ao usuário logado", async () => {
    h.ler("celebrations", { data: { id: "c1" }, error: null });

    const r = await celebrationsService.createCelebration({ celebration_type: "custom", title: "Meta batida", celebration_date: "2026-12-20" });

    const ins = h.tabela("celebrations").find((x: any) => x.op === "insert").args[0];
    expect(ins).toMatchObject({ celebration_type: "custom", title: "Meta batida", celebration_date: "2026-12-20", user_id: "u1" });
    expect(r).toEqual({ id: "c1" });
  });

  it("exige sessão para criar", async () => {
    h.state.user = null;

    await expect(celebrationsService.createCelebration({ celebration_type: "custom", title: "x", celebration_date: "2026-12-20" })).rejects.toThrow("Sessão expirada");
  });

  it("erro do banco propaga", async () => {
    h.ler("celebrations", { data: null, error: { message: "check" } });

    await expect(celebrationsService.createCelebration({ celebration_type: "custom", title: "x", celebration_date: "2026-12-20" })).rejects.toEqual({ message: "check" });
  });
});

describe("celebrationsService — datas de perfil", () => {
  it("atualiza aniversário e data de admissão", async () => {
    h.ler("profiles", { error: null });

    await celebrationsService.updateProfileDates("1990-05-10", "2020-03-01");

    expect(h.tabela("profiles").find((x: any) => x.op === "update").args[0]).toEqual({ birth_date: "1990-05-10", hire_date: "2020-03-01" });
    expect(h.tabela("profiles").find((x: any) => x.op === "eq").args).toEqual(["id", "u1"]);
  });

  it("grava só o que foi informado", async () => {
    h.ler("profiles", { error: null });

    await celebrationsService.updateProfileDates(undefined, "2020-03-01");

    expect(h.tabela("profiles").find((x: any) => x.op === "update").args[0]).toEqual({ hire_date: "2020-03-01" });
  });

  it("sem datas não chama o banco", async () => {
    await celebrationsService.updateProfileDates();

    expect(h.tabela("profiles")).toHaveLength(0);
  });

  it("exige sessão", async () => {
    h.state.user = null;

    await expect(celebrationsService.updateProfileDates("1990-05-10")).rejects.toThrow("Sessão expirada");
  });

  it("erro ao atualizar propaga", async () => {
    h.ler("profiles", { error: { message: "x" } });

    await expect(celebrationsService.updateProfileDates("1990-05-10")).rejects.toEqual({ message: "x" });
  });
});

describe("celebrationsService — geração anual", () => {
  it("gera aniversário do ano corrente", async () => {
    h.ler("profiles", { data: { display_name: "Ana", birth_date: "1990-05-10", hire_date: null } });
    h.ler("celebrations", { error: null });

    await celebrationsService.generateAnnualCelebrations("u1");

    const c = h.tabela("celebrations").find((x: any) => x.op === "upsert");
    expect(c.args[0]).toMatchObject({
      user_id: "u1",
      celebration_type: "birthday",
      celebration_date: "2026-05-10",
      year_count: 36,
      xp_reward: 50,
      coin_reward: 25,
      is_public: true,
      auto_generated: true,
    });
    expect(c.args[1]).toEqual({ onConflict: "user_id,celebration_type,celebration_date", ignoreDuplicates: true });
  });

  it("usa singular para 1 ano de casa", async () => {
    h.ler("profiles", { data: { display_name: "Bruno", birth_date: null, hire_date: "2025-03-01" } });
    h.ler("celebrations", { error: null });

    await celebrationsService.generateAnnualCelebrations("u1");

    const p = h.tabela("celebrations").find((x: any) => x.op === "upsert").args[0];
    expect(p.title).toContain("1 ano de");
    expect(p.description).toContain("completa 1 ano na empresa");
  });

  it("usa plural e escala a recompensa com o tempo de casa", async () => {
    h.ler("profiles", { data: { display_name: "Carla", birth_date: null, hire_date: "2021-06-15" } });
    h.ler("celebrations", { error: null });

    await celebrationsService.generateAnnualCelebrations("u1");

    const p = h.tabela("celebrations").find((x: any) => x.op === "upsert").args[0];
    expect(p.celebration_type).toBe("work_anniversary");
    expect(p.year_count).toBe(5);
    expect(p.xp_reward).toBe(500);
    expect(p.coin_reward).toBe(250);
    expect(p.celebration_date).toBe("2026-06-15");
  });

  it("admissão no mesmo ano não gera aniversário de casa", async () => {
    h.ler("profiles", { data: { display_name: "Dora", birth_date: null, hire_date: "2026-02-01" } });
    h.ler("celebrations", { error: null });

    await celebrationsService.generateAnnualCelebrations("u1");

    expect(h.tabela("celebrations").filter((x: any) => x.op === "upsert")).toHaveLength(0);
  });

  it("gera as duas celebrações quando há as duas datas", async () => {
    h.ler("profiles", { data: { display_name: "Eva", birth_date: "1995-01-20", hire_date: "2019-09-10" } });
    h.ler("celebrations", { error: null });

    await celebrationsService.generateAnnualCelebrations("u1");

    const tipos = h.tabela("celebrations").filter((x: any) => x.op === "upsert").map((x: any) => x.args[0].celebration_type);
    expect(tipos).toEqual(["birthday", "work_anniversary"]);
  });

  it("perfil inexistente não gera nada", async () => {
    h.ler("profiles", { data: null });

    await celebrationsService.generateAnnualCelebrations("u1");

    expect(h.tabela("celebrations")).toHaveLength(0);
  });

  it("perfil sem datas não gera nada", async () => {
    h.ler("profiles", { data: { display_name: "Fábio", birth_date: null, hire_date: null } });

    await celebrationsService.generateAnnualCelebrations("u1");

    expect(h.tabela("celebrations")).toHaveLength(0);
  });
});

describe("celebrationsService.getCelebrationIcon", () => {
  it.each([
    ["birthday", "🎂"],
    ["work_anniversary", "🎊"],
    ["milestone", "🏆"],
    ["custom", "🎉"],
  ])("%s usa %s", (tipo, icone) => {
    expect(celebrationsService.getCelebrationIcon(tipo as any)).toBe(icone);
  });

  it("tipo desconhecido cai no ícone genérico", () => {
    expect(celebrationsService.getCelebrationIcon("outro" as any)).toBe("🎉");
  });
});

describe("celebrationsService ? premio da celebracao", () => {
  it("propaga o erro do upsert em vez de falhar em silencio", async () => {
    h.ler("profiles", { data: { display_name: "Ana", birth_date: "1990-05-10", hire_date: null } });
    h.ler("celebrations", { error: { message: "no unique or exclusion constraint" } });

    await expect(celebrationsService.generateAnnualCelebrations("u1")).rejects.toEqual({
      message: "no unique or exclusion constraint",
    });
  });

  it("resgate chama a RPC com o id e devolve o valor canonico do servidor", async () => {
    h.state.rpcResultado = { data: { status: "creditado", xp: 500, coins: 250 }, error: null };

    const r = await celebrationsService.claimCelebrationReward("c1");

    expect(h.state.calls.find((c: { op: string; args: unknown }) => c.op === "rpc").args).toEqual([
      "claim_celebration_reward",
      { p_celebration_id: "c1" },
    ]);
    expect(r).toEqual({ status: "creditado", xp: 500, coins: 250 });
  });

  it("status sem premio vem sem numeros inventados", async () => {
    h.state.rpcResultado = { data: { status: "sem_premio" }, error: null };

    await expect(celebrationsService.claimCelebrationReward("c2")).resolves.toEqual({
      status: "sem_premio",
      xp: 0,
      coins: 0,
    });
  });

  it("erro da RPC vira excecao para a tela avisar", async () => {
    h.state.rpcResultado = { data: null, error: { message: "sessao ausente" } };

    await expect(celebrationsService.claimCelebrationReward("c3")).rejects.toEqual({ message: "sessao ausente" });
  });
});
