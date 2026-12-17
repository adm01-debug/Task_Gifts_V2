import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

/**
 * O rodape do painel de missoes diarias mostrava "ACTIVE_OPS_STREAK: 7D" e
 * "V4.0_DELTA" fixos — uma sequencia de sete dias que nao vinha de lugar
 * nenhum. Agora sai de `profiles.streak` e do progresso real das missoes.
 */

const estado = {
  perfil: { streak: 12 } as { streak: number } | null,
  missoes: [] as Array<Record<string, unknown>>,
};

vi.mock("@/hooks/useProfiles", () => ({
  useCurrentProfile: () => ({ data: estado.perfil }),
}));

vi.mock("@/hooks/useMissions", () => ({
  useAllMissions: () => ({ data: estado.missoes, isLoading: false }),
  useClaimMissionReward: () => ({ mutate: vi.fn(), isPending: false }),
}));

import { DailyQuests } from "@/components/DailyQuests";

describe("DailyQuests — rodapé", () => {
  beforeEach(() => {
    estado.perfil = { streak: 12 };
    estado.missoes = [
      {
        id: "m1",
        title: "Responder pesquisas",
        frequency: "daily",
        target_value: 2,
        progress: { id: "p1", current_value: 2, completed_at: "2026-12-11T10:00:00Z", claimed: false },
      },
      {
        id: "m2",
        title: "Elogiar um colega",
        frequency: "daily",
        target_value: 1,
        progress: { id: "p2", current_value: 1, completed_at: "2026-12-11T11:00:00Z", claimed: true },
      },
    ];
  });

  it("mostra a sequência do perfil e o progresso real do dia", () => {
    render(<DailyQuests />);
    expect(screen.getByText("Sequência: 12 dias")).toBeTruthy();
    expect(screen.getByText("2 de 2 concluídas hoje")).toBeTruthy();
  });

  it("não exibe mais a telemetria fixa", () => {
    const { container } = render(<DailyQuests />);
    const texto = container.textContent ?? "";
    expect(texto).not.toContain("ACTIVE_OPS_STREAK");
    expect(texto).not.toContain("V4.0_DELTA");
  });

  it("sem perfil carregado não inventa sequência", () => {
    estado.perfil = null;
    render(<DailyQuests />);
    expect(screen.getByText("Sequência: —")).toBeTruthy();
  });
});
