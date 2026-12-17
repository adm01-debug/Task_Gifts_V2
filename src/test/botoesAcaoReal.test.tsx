import "@testing-library/jest-dom/vitest";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactElement } from "react";
import { AccessibilityProvider } from "@/components/accessibility/AccessibilityProvider";
import { SoundSettingsProvider } from "@/contexts/SoundSettingsContext";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/hooks/useTheme";
import { AtRiskAlert, type TeamMember } from "@/components/manager/ManagerComponents";

// Etapa de resgate: tres botoes existiam na UI sem nenhum handler — "Ver
// detalhes" do alerta de risco, "Analyze All Divisions" e "Exportar" do BI.
// Cada teste falha se o onClick voltar a sumir.

const exportReport = vi.fn();
vi.mock("@/lib/exportReports", () => ({
  exportReport: (...args: unknown[]) => exportReport(...args),
}));

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ user: { id: "u1", email: "gestor@promo.com" } }),
}));

vi.mock("@/hooks/useSEO", () => ({ useSEO: () => ({}) }));

const liga = {
  id: "l1",
  name: "Liga Prata",
  tier: 2,
  icon: "shield",
  color: "#ccc",
  min_xp_weekly: 500,
  promotion_slots: 5,
  demotion_slots: 5,
  xp_bonus_percent: 10,
  created_at: "2026-01-01T00:00:00Z",
};

vi.mock("@/hooks/useLeagues", () => ({
  useLeagues: () => ({
    leagues: [liga],
    myLeague: {
      id: "ul1",
      user_id: "u1",
      league_id: "l1",
      week_start: "2026-12-01T00:00:00Z",
      weekly_xp: 320,
      rank_in_league: 4,
      promoted_at: null,
      demoted_at: null,
      created_at: "2026-12-01T00:00:00Z",
      updated_at: "2026-12-01T00:00:00Z",
      league: liga,
    },
    leaderboard: [
      {
        id: "b1",
        user_id: "u2",
        league_id: "l1",
        week_start: "2026-12-01T00:00:00Z",
        weekly_xp: 900,
        rank_in_league: 1,
        promoted_at: null,
        demoted_at: null,
        created_at: "2026-12-01T00:00:00Z",
        updated_at: "2026-12-01T00:00:00Z",
        profile: { display_name: "Ana Souza", avatar_url: null, level: 7 },
      },
    ],
    history: [],
    isLoading: false,
    error: null,
  }),
}));

vi.mock("@/hooks/useExecutiveMetrics", () => ({
  useExecutiveMetrics: () => ({
    data: {
      totalUsers: 120,
      dau: 55,
      punctualityRate: 91,
      trainingCompletionRate: 88,
      totalXpEarned: 120000,
      totalQuestsCompleted: 640,
      totalKudos: 75,
      level5Plus: 30,
      level5PlusRate: 25,
    },
    isLoading: false,
    refetch: vi.fn(),
  }),
  useMonthlyTrends: () => ({
    data: [
      { month: "2026-11", totalUsers: 100, totalXp: 50000, punctualityRate: 90, trainingRate: 85, adoption: 60 },
    ],
    isLoading: false,
    refetch: vi.fn(),
  }),
  useDepartmentMetrics: () => ({
    data: [
      { name: "Comercial", employeeCount: 20, totalXp: 30000, avgLevel: 5, punctualityRate: 92, questsCompleted: 120, score: 70 },
    ],
    isLoading: false,
    refetch: vi.fn(),
  }),
}));

vi.mock("@/hooks/useEngagementReports", () => ({
  useCompletionTrend: () => ({ data: [] }),
  useWeeklyEngagement: () => ({ data: [] }),
}));

function montar(ui: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <ThemeProvider>
          <TooltipProvider>
            <SoundSettingsProvider>
              <AccessibilityProvider>{ui}</AccessibilityProvider>
            </SoundSettingsProvider>
          </TooltipProvider>
        </ThemeProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const membroEmRisco: TeamMember = {
  id: "u9",
  name: "Bruno Lima",
  avatar: "B",
  level: 3,
  xp: 450,
  xpToNext: 1000,
  questsCompleted: 2,
  questsTotal: 10,
  questsAssigned: 10,
  streak: 0,
  lastActive: "há 12 dias",
  trend: "down",
  riskLevel: "high",
  department: "Comercial",
};

describe("Botoes com acao real", () => {
  beforeEach(() => exportReport.mockClear());

  it("AtRiskAlert abre os detalhes do membro em risco", async () => {
    const user = userEvent.setup();
    montar(<AtRiskAlert members={[membroEmRisco]} />);
    await user.click(screen.getByRole("button", { name: "Ver detalhes dos membros em risco" }));
    expect(await screen.findByText("Membros em risco alto")).toBeInTheDocument();
    expect(screen.getByText(/há 12 dias/)).toBeInTheDocument();
    expect(screen.getByText(/Departamento: Comercial/)).toBeInTheDocument();
  });

  it("Analyze All Divisions abre a analise com a divisao e o placar", async () => {
    const user = userEvent.setup();
    const { default: Leagues } = await import("@/pages/Leagues");
    montar(<Leagues />);
    await user.click(await screen.findByRole("button", { name: "Analisar todas as divisões" }));
    expect(await screen.findByText("Análise das divisões")).toBeInTheDocument();
    expect(screen.getAllByText("Ana Souza").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Liga Prata").length).toBeGreaterThan(0);
  });

  it("Exportar do BI gera o relatorio em CSV", async () => {
    const user = userEvent.setup();
    const { default: BIDashboard } = await import("@/pages/BIDashboard");
    montar(<BIDashboard />);
    await user.click(await screen.findByRole("button", { name: "Exportar indicadores de BI em CSV" }));
    expect(exportReport).toHaveBeenCalledTimes(1);
    const [relatorio, opcoes] = exportReport.mock.calls[0];
    expect(relatorio.title).toBe("Relatório de Business Intelligence");
    expect(relatorio.generatedBy).toBe("gestor@promo.com");
    expect(relatorio.sections.map((s: { title: string }) => s.title)).toContain("Departamentos");
    expect(opcoes.format).toBe("csv");
  });
});
