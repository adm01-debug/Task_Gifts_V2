import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

/**
 * `useMoodTracker` nasceu com duas janelas fixas (historico 30 dias, equipe 7).
 * Outros paineis precisam de recortes diferentes, entao as janelas viram
 * parametro — com os valores antigos como default para nao mudar quem ja usava.
 */
const espias = {
  historico: vi.fn(async (_dias: number) => []),
  media: vi.fn(async (_dias: number) => 0),
  equipe: vi.fn(async (_departamento: string | undefined, _dias: number) => []),
  hoje: vi.fn(async () => null),
};

vi.mock("@/services/moodTrackerService", () => ({
  moodTrackerService: {
    getTodayMood: () => espias.hoje(),
    getMyMoodHistory: (dias: number) => espias.historico(dias),
    getAverageMood: (dias: number) => espias.media(dias),
    getTeamMoodStats: (departamento: string | undefined, dias: number) =>
      espias.equipe(departamento, dias),
    getMoodEmoji: () => "🙂",
    getMoodColor: () => "#22c55e",
  },
}));

import { useMoodTracker } from "@/hooks/useMoodTracker";

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider
    client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
  >
    {children}
  </QueryClientProvider>
);

describe("useMoodTracker — janelas de consulta", () => {
  beforeEach(() => {
    Object.values(espias).forEach((e) => e.mockClear());
  });

  it("sem parametro mantem 30 dias de historico e 7 de equipe", async () => {
    renderHook(() => useMoodTracker(), { wrapper });
    await waitFor(() => expect(espias.historico).toHaveBeenCalledWith(30));
    expect(espias.media).toHaveBeenCalledWith(7);
    expect(espias.equipe).toHaveBeenCalledWith(undefined, 7);
  });

  it("respeita a janela pedida pelo chamador", async () => {
    renderHook(() => useMoodTracker({ diasHistorico: 90, diasEquipe: 90 }), { wrapper });
    await waitFor(() => expect(espias.historico).toHaveBeenCalledWith(90));
    expect(espias.media).toHaveBeenCalledWith(90);
    expect(espias.equipe).toHaveBeenCalledWith(undefined, 90);
  });
});