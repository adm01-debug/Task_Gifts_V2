import { describe, it, expect, beforeEach, vi } from "vitest";

const h = vi.hoisted(() => {
  const state: any = { rows: new Map(), error: null };
  const builder = (table: string) => {
    const b: any = {
      select() { return b; },
      eq() { return b; },
      not() { return b; },
      maybeSingle() {
        return Promise.resolve({ data: (state.rows.get(table) ?? [])[0] ?? null, error: state.error });
      },
      then(onFulfilled: any) {
        return Promise.resolve({ data: state.rows.get(table) ?? [], error: state.error }).then(onFulfilled);
      },
    };
    return b;
  };
  return { state, builder };
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: (t: string) => h.builder(t) } }));

const setRows = (t: string, rows: unknown[]) => h.state.rows.set(t, rows);
const porArea = (lista: any[], area: string) => lista.find((c) => c.area === area);

describe("competencyService.getUserCompetencies", () => {
  let svc: any;
  beforeEach(async () => {
    h.state.rows.clear();
    h.state.error = null;
    svc = (await import("@/services/competencyService")).competencyService;
  });

  it("usuário sem histórico recebe as 6 áreas zeradas", async () => {
    const r = await svc.getUserCompetencies("u1");

    expect(r).toHaveLength(6);
    expect(r.every((c: any) => c.value === 0)).toBe(true);
    expect(r.map((c: any) => c.area)).toEqual([
      "Conhecimento Técnico",
      "Resolução de Problemas",
      "Colaboração",
      "Disciplina",
      "Liderança",
      "Comunicação",
    ]);
  });

  it("conhecimento técnico soma aulas concluídas e nota média", async () => {
    setRows("module_progress", [
      { score: 100, trail_modules: { content_type: "video" } },
      { score: 80, trail_modules: { content_type: "text" } },
    ]);

    const r = await svc.getUserCompetencies("u1");

    // 2 aulas * 10 + média 90 * 0.5 = 65
    expect(porArea(r, "Conhecimento Técnico").value).toBe(65);
  });

  it("nunca passa de 100 mesmo com muito histórico", async () => {
    setRows("module_progress", Array.from({ length: 20 }, () => ({ score: 100, trail_modules: { content_type: "video" } })));

    const r = await svc.getUserCompetencies("u1");

    expect(porArea(r, "Conhecimento Técnico").value).toBe(100);
    expect(porArea(r, "Comunicação").value).toBe(100);
  });

  it("tarefas de dificuldade maior pesam mais", async () => {
    setRows("quest_assignments", [
      { custom_quests: { difficulty: "easy" } },
      { custom_quests: { difficulty: "medium" } },
      { custom_quests: { difficulty: "hard" } },
      { custom_quests: { difficulty: "expert" } },
    ]);

    const r = await svc.getUserCompetencies("u1");

    expect(porArea(r, "Resolução de Problemas").value).toBe(65);
  });

  it("tarefa com dificuldade desconhecida não quebra a conta", async () => {
    setRows("quest_assignments", [{ custom_quests: { difficulty: "impossivel" } }, { custom_quests: null }]);

    const r = await svc.getUserCompetencies("u1");

    expect(porArea(r, "Resolução de Problemas").value).toBe(5);
  });

  it("elogios recebidos movem colaboração e liderança", async () => {
    setRows("kudos", [{ badge_id: "b1" }, { badge_id: "b2" }]);

    const r = await svc.getUserCompetencies("u1");

    expect(porArea(r, "Colaboração").value).toBe(30);
    expect(porArea(r, "Liderança").value).toBe(10);
  });

  it("conquistas de liderança e sociais contam para liderança", async () => {
    setRows("user_achievements", [
      { achievements: { category: "leadership" } },
      { achievements: { category: "social" } },
      { achievements: { category: "technical" } },
    ]);

    const r = await svc.getUserCompetencies("u1");

    expect(porArea(r, "Liderança").value).toBe(40);
  });

  it("sequência de presença alimenta disciplina", async () => {
    setRows("attendance_streaks", [{ current_streak: 10, best_streak: 20, total_punctual_days: 15 }]);

    const r = await svc.getUserCompetencies("u1");

    // 10 * 5 + 15 * 2 = 80
    expect(porArea(r, "Disciplina").value).toBe(80);
  });

  it("todas as áreas têm teto 100", async () => {
    const r = await svc.getUserCompetencies("u1");
    expect(r.every((c: any) => c.maxValue === 100)).toBe(true);
  });
});
