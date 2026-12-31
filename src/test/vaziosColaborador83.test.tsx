import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u1" }, loading: false }) }));
vi.mock("@/hooks/useMissions", () => ({
  useDepartmentMissions: () => ({ data: [], isLoading: false }),
  useClaimMissionReward: () => ({ mutate: vi.fn() }),
}));
vi.mock("@/hooks/useDepartments", () => ({ useDepartments: () => ({ data: [] }) }));
vi.mock("@/hooks/useDuels", () => ({ useActiveDuels: () => ({ data: [], isLoading: false }) }));
vi.mock("@/hooks/useProfiles", () => ({
  useLeaderboard: () => ({ data: [], isLoading: false }),
  useProfiles: () => ({ data: [] }),
}));
vi.mock("@/hooks/useWeeklyChallenge", () => ({
  useWeeklyChallenge: () => ({ challenge: null, isLoading: false, showVictory: false, victoryData: null, closeVictory: vi.fn() }),
}));
vi.mock("@/hooks/useAchievements", () => ({
  useAllAchievements: () => ({ data: [], isLoading: false }),
  useUserAchievements: () => ({ data: [], isLoading: false }),
}));
vi.mock("@/hooks/useCheckins", () => ({
  useCheckins: () => ({ templates: [], checkins: [], upcomingCheckins: [], isLoading: false, isError: false, refetch: vi.fn() }),
}));
vi.mock("@/hooks/useOneOnOnePreparation", () => ({
  useOneOnOnePreparationManual: () => ({ preparation: null, isLoading: false, prepare: vi.fn(), clear: vi.fn() }),
}));
vi.mock("@/components/checkins/CheckinHistoryPanel", () => ({ CheckinHistoryPanel: () => null }));
vi.mock("@/components/navigation", () => ({
  PageShell: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import DepartmentMissions from "@/components/DepartmentMissions";
import { ActiveDuelsCard } from "@/components/ActiveDuelsCard";
import { LiveLeaderboard } from "@/components/LiveLeaderboard";
import { WeeklyChallengeCard } from "@/components/WeeklyChallengeCard";
import { ProfileAchievements } from "@/components/profile/ProfileAchievements";
import { PersonalStatsCharts } from "@/components/stats/PersonalStatsCharts";
import Checkins from "@/pages/Checkins";

const montar = (ui: ReactNode) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );

const links = () => screen.getAllByRole("link").map((a) => [a.textContent, a.getAttribute("href")]);

describe("etapa 83: vazio do colaborador diz o próximo passo", () => {
  it.each([
    ["missões do departamento", <DepartmentMissions />, "Ver minhas missões", "/minhas-missoes"],
    ["duelos do painel", <ActiveDuelsCard />, "Criar duelo", "/duelos?novo=1"],
    ["classificação", <LiveLeaderboard />, "Ver minhas missões", "/minhas-missoes"],
    ["desafio semanal", <WeeklyChallengeCard />, "Criar duelo", "/duelos?novo=1"],
    ["conquistas do perfil", <ProfileAchievements />, "Ver minhas missões", "/minhas-missoes"],
  ])("%s", (_nome, ui, rotulo, destino) => {
    montar(ui);
    expect(links()).toContainEqual([rotulo, destino]);
  });

  it("gráficos pessoais sem dados levam a conquistas e missões", () => {
    montar(<PersonalStatsCharts rarityData={[]} difficultyData={[]} achievementHistory={[]} questStats={null} />);
    expect(links()).toEqual([
      ["Ver conquistas", "/conquistas"],
      ["Ver minhas missões", "/minhas-missoes"],
      ["Ver conquistas", "/conquistas"],
    ]);
  });

  it("aba Todos do check-in oferece agendar", () => {
    montar(<Checkins />);
    fireEvent.mouseDown(screen.getByRole("tab", { name: /Todos/ }), { button: 0 });
    fireEvent.click(screen.getByRole("button", { name: "Agendar check-in" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("Agendar Check-in 1:1");
  });

  it("aba Templates do check-in explica o vazio e oferece agendar", () => {
    montar(<Checkins />);
    fireEvent.mouseDown(screen.getByRole("tab", { name: /Templates/ }), { button: 0 });
    expect(screen.getByRole("button", { name: "Agendar check-in" })).toBeInTheDocument();
  });
});
