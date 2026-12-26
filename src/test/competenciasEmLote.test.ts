import { describe, it, expect, beforeEach, vi } from "vitest";

/**
 * Painel de competências da equipe: o N+1.
 *
 * `TeamCompetencyDashboard` rodava `for (const member of teamMembers) await
 * competencyService.getUserCompetencies(member.id)`, e cada chamada faz 5
 * consultas ao Supabase. Time de 40 pessoas = 200 ida-e-volta ENCADEADOS; a
 * 100 ms de latência (celular em 4G) são ~20 s de skeleton, e quanto maior o
 * time pior — justo quando o painel mais serve.
 *
 * Este teste conta as consultas de verdade: com N usuários têm que ser 5, não
 * 5×N. Se alguém reintroduzir o laço por usuário, a contagem estoura.
 */

const h = vi.hoisted(() => {
  const state: { rows: Map<string, unknown[]>; chamadas: string[] } = {
    rows: new Map(),
    chamadas: [],
  };
  const builder = (table: string) => {
    state.chamadas.push(table);
    const b: Record<string, unknown> = {
      select() { return b; },
      eq() { return b; },
      in() { return b; },
      not() { return b; },
      maybeSingle() {
        return Promise.resolve({ data: (state.rows.get(table) ?? [])[0] ?? null, error: null });
      },
      then(onFulfilled: (v: unknown) => unknown) {
        return Promise.resolve({ data: state.rows.get(table) ?? [], error: null }).then(onFulfilled);
      },
    };
    return b;
  };
  return { state, builder };
});

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: (t: string) => h.builder(t) },
}));

const porArea = (lista: { area: string; value: number }[], area: string) =>
  lista.find((c) => c.area === area);

describe("competencyService.getCompetenciesForUsers", () => {
  let svc: typeof import("@/services/competencyService").competencyService;

  beforeEach(async () => {
    h.state.rows.clear();
    h.state.chamadas = [];
    svc = (await import("@/services/competencyService")).competencyService;
  });

  it("40 pessoas custam 5 consultas, não 200", async () => {
    const ids = Array.from({ length: 40 }, (_, i) => `u${i}`);

    const resultado = await svc.getCompetenciesForUsers(ids);

    expect(h.state.chamadas).toHaveLength(5);
    expect(new Set(h.state.chamadas)).toEqual(
      new Set([
        "module_progress",
        "quest_assignments",
        "user_achievements",
        "kudos",
        "attendance_streaks",
      ]),
    );
    expect(resultado.size).toBe(40);
  });

  it("cada pessoa recebe só o histórico dela", async () => {
    h.state.rows.set("module_progress", [
      { user_id: "ana", score: 100, trail_modules: { content_type: "video" } },
      { user_id: "ana", score: 80, trail_modules: { content_type: "text" } },
      { user_id: "bruno", score: 50, trail_modules: { content_type: "video" } },
    ]);
    h.state.rows.set("kudos", [
      { id: "k1", to_user_id: "bruno" },
      { id: "k2", to_user_id: "bruno" },
    ]);

    const resultado = await svc.getCompetenciesForUsers(["ana", "bruno", "carla"]);

    // Ana: 2 aulas * 10 + média 90 * 0.5 = 65 — a mesma conta de antes.
    expect(porArea(resultado.get("ana")!, "Conhecimento Técnico")!.value).toBe(65);
    // Bruno: 1 aula * 10 + 50 * 0.5 = 35, e 2 elogios * 15 = 30 de colaboração.
    expect(porArea(resultado.get("bruno")!, "Conhecimento Técnico")!.value).toBe(35);
    expect(porArea(resultado.get("bruno")!, "Colaboração")!.value).toBe(30);
    // Os elogios do Bruno não podem vazar para a Ana.
    expect(porArea(resultado.get("ana")!, "Colaboração")!.value).toBe(0);
    // Carla não tem histórico, mas ainda recebe as 6 áreas zeradas.
    expect(resultado.get("carla")).toHaveLength(6);
    expect(resultado.get("carla")!.every((c) => c.value === 0)).toBe(true);
  });

  it("o caminho antigo, por comparação, custava 200 consultas", async () => {
    // Não é teste de regressão: é a medida do que o painel fazia antes, para
    // que o número desta correção tenha com o que ser comparado. Se um dia
    // alguém voltar ao laço por membro, é isto que volta junto.
    const ids = Array.from({ length: 40 }, (_, i) => `u${i}`);

    for (const id of ids) {
      await svc.getUserCompetencies(id);
    }

    expect(h.state.chamadas).toHaveLength(200);
  });

  it("lista vazia não consulta nada", async () => {
    const resultado = await svc.getCompetenciesForUsers([]);

    expect(h.state.chamadas).toHaveLength(0);
    expect(resultado.size).toBe(0);
  });

  it("id repetido não vira consulta a mais nem entrada duplicada", async () => {
    const resultado = await svc.getCompetenciesForUsers(["ana", "ana", "bruno"]);

    expect(h.state.chamadas).toHaveLength(5);
    expect(resultado.size).toBe(2);
  });
});
