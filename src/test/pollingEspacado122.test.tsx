import { afterEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { useMyTeamChallenges } from "@/hooks/useMyTeamChallenges";
import { useUserRank } from "@/hooks/useUserRank";

// Etapa 122: sem realtime, o polling destes widgets e' de 5 min, nao de 1 ou 2.
const chamadas = vi.hoisted(() => ({
  desafios: vi.fn(async () => []),
  rank: vi.fn(async () => ({ xp: 0, rank: 1, totalUsers: 1, percentile: 100 })),
}));

vi.mock("@/services/teamChallengesService", () => ({ buscarMeusDesafios: chamadas.desafios }));
vi.mock("@/services/profilesService", () => ({ profilesService: { getRank: chamadas.rank } }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u1" } }) }));
vi.mock("@/components/RankingBadge", () => ({ getRankTier: () => null }));

afterEach(() => {
  vi.useRealTimers();
});

describe("etapa 122: polling espaçado no dashboard", () => {
  it.each([
    ["desafios em equipe", useMyTeamChallenges, chamadas.desafios],
    ["posição no ranking", useUserRank, chamadas.rank],
  ] as const)("%s só repete depois de 5 minutos", async (_nome, usar, consulta) => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { unmount } = renderHook(() => usar(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    });
    await waitFor(() => expect(consulta).toHaveBeenCalledTimes(1));

    await act(() => vi.advanceTimersByTimeAsync(4 * 60_000));
    expect(consulta).toHaveBeenCalledTimes(1);
    await act(() => vi.advanceTimersByTimeAsync(61_000));
    await waitFor(() => expect(consulta).toHaveBeenCalledTimes(2));
    unmount();
  });
});
