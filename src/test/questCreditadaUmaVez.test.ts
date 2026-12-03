import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * completeQuestAssignment é idempotente no banco (`already`). O serviço tem de
 * respeitar isso: segundo clique não repete notificação, combo, contador nem
 * conquistas.
 */
const chamadas: string[] = [];
const estado = vi.hoisted(() => ({
  already: false,
}));

vi.mock("@/integrations/supabase/client", () => {
  const api: Record<string, unknown> = {};
  api.select = () => api;
  api.eq = () => api;
  api.maybeSingle = async () => ({
    data: { id: "a1", user_id: "u1", quest_id: "q1", completed_at: new Date().toISOString() },
    error: null,
  });
  return { supabase: { from: () => api } };
});

vi.mock("@/services/profilesService", () => ({
  profilesService: {
    completeQuestAssignment: async () => {
      chamadas.push("completeQuestAssignment");
      return { xp: 100, level: 2, coins: 10, already: estado.already };
    },
    incrementQuestsCompleted: async () => {
      chamadas.push("incrementQuestsCompleted");
    },
  },
}));

vi.mock("@/services/notificationsService", () => ({
  notificationsService: { create: async () => { chamadas.push("notificacao"); } },
}));

vi.mock("@/services/auditService", () => ({
  auditService: { logQuestCompleted: async () => { chamadas.push("auditoria"); } },
}));

vi.mock("@/services/comboService", () => ({
  comboService: {
    registerAction: async () => {
      chamadas.push("combo");
      return { combo: { current_multiplier: 1 } };
    },
  },
}));

vi.mock("@/services/missionsService", () => ({
  missionsService: { incrementByMetricKey: async () => { chamadas.push("missao"); } },
}));

vi.mock("@/services/achievementsService", () => ({
  achievementsService: { checkQuestAchievements: async () => { chamadas.push("conquista"); } },
}));

vi.mock("@/services/loggingService", () => ({
  logger: { apiError: () => undefined, error: () => undefined, warn: () => undefined },
}));

import { questsService } from "@/services/questsService";

describe("questsService.completeQuest", () => {
  beforeEach(() => {
    chamadas.length = 0;
  });

  it("primeira conclusão dispara os efeitos colaterais", async () => {
    estado.already = false;
    vi.spyOn(questsService, "getById").mockResolvedValue({ id: "q1", title: "Missão" } as never);

    const r = await questsService.completeQuest("a1");

    expect(r.quest).not.toBeNull();
    expect(chamadas).toEqual([
      "completeQuestAssignment",
      "auditoria",
      "combo",
      "incrementQuestsCompleted",
      "notificacao",
      "missao",
      "conquista",
    ]);
  });

  it("conclusão repetida não repete efeito nenhum", async () => {
    estado.already = true;
    const getById = vi.spyOn(questsService, "getById");

    const r = await questsService.completeQuest("a1");

    expect(r.assignment.id).toBe("a1");
    expect(r.comboResult).toBeNull();
    expect(r.quest).toBeNull();
    expect(getById).not.toHaveBeenCalled();
    expect(chamadas).toEqual(["completeQuestAssignment"]);
  });
});
