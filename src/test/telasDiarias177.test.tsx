import "@testing-library/jest-dom/vitest";
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactElement } from "react";
import { AccessibilityProvider } from "@/components/accessibility/AccessibilityProvider";
import { SoundSettingsProvider } from "@/contexts/SoundSettingsContext";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/hooks/useTheme";
import type { IpVerificationResult } from "@/lib/ipAccess";

// A tela de /auth só renderiza o formulário depois do verify-ip. Sem mock, a
// chamada à edge falhava em paralelo aos outros workers e a tela ficava presa
// em "Verificando acesso..." — a suíte passava isolada e caía na CI (falha
// observada em 2026-12-09 no run 48375146054).
vi.mock("@/lib/ipAccess", () => ({
  verificarAcessoIp: async (): Promise<IpVerificationResult> => ({
    allowed: true,
    ip: "127.0.0.1",
    reason: "teste",
    message: "",
  }),
  limparCacheAcessoIp: vi.fn(),
}));

// Etapa 177: as telas do dia a dia nao tinham nenhum teste de renderizacao —
// uma tela branca depois do login so aparecia em producao. Aqui cada pagina e
// montada com os hooks de dados no estado "sem dados", que e o caminho de quem
// acabou de entrar no sistema.

let usuarioAtual: { id: string; email: string } | null = {
  id: "u1",
  email: "colaborador@promo.com",
};

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({
    user: usuarioAtual,
    isAuthenticated: usuarioAtual !== null,
    session: null,
    loading: false,
    signIn: vi.fn(),
    signUp: vi.fn(),
    signOut: vi.fn(),
  }),
}));

vi.mock("@/hooks/useListenToRankChanges", () => ({
  useListenToRankChanges: vi.fn(),
}));
vi.mock("@/hooks/useCompetencyAlerts", () => ({
  useCompetencyAlerts: () => ({ alerts: [] }),
}));
vi.mock("@/contexts/OnboardingTourContext", () => ({
  useTour: () => ({ startTour: vi.fn(), isActive: false, currentStep: 0 }),
}));
vi.mock("@/hooks/useSEO", () => ({
  useSEO: () => ({ title: "t", description: "d" }),
}));
vi.mock("@/hooks/useOnlineStatus", () => ({
  useOnlineStatus: () => ({ isOffline: false }),
}));
vi.mock("@/hooks/use-mobile", () => ({
  useIsMobile: () => false,
  useIsMobileWithHydration: () => ({ isMobile: false, isHydrated: true }),
}));

vi.mock("@/hooks/useCheckins", () => ({
  useCheckins: () => ({
    templates: [],
    checkins: [],
    upcomingCheckins: [],
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
    createCheckin: vi.fn(),
    completeCheckin: vi.fn(),
    addActionItem: vi.fn(),
    toggleActionItem: vi.fn(),
    isCreating: false,
  }),
}));
vi.mock("@/hooks/useProfiles", () => ({
  useProfiles: () => ({ data: [] }),
  useCurrentProfile: () => ({ data: null, isLoading: false, isError: false }),
  useUpdateProfile: () => ({ mutateAsync: vi.fn() }),
  useLeaderboard: () => ({ data: [], isLoading: false }),
  useProfileStats: () => ({ data: null }),
}));
vi.mock("@/hooks/useOneOnOnePreparation", () => ({
  useOneOnOnePreparationManual: () => ({
    preparation: null,
    isLoading: false,
    prepare: vi.fn(),
    clear: vi.fn(),
  }),
}));

vi.mock("@/hooks/useLeagues", () => ({
  useLeagues: () => ({
    leagues: [],
    myLeague: null,
    leaderboard: [],
    history: [],
    isLoading: false,
    error: null,
  }),
}));

vi.mock("@/hooks/useAttendance", () => ({
  useUserStreak: () => ({ data: null }),
  useTodayAttendance: () => ({ data: null }),
  useRecentAttendance: () => ({ data: [] }),
  useAttendanceSettings: () => ({ data: null }),
  useCheckIn: () => ({ mutate: vi.fn(), isPending: false }),
  useCheckOut: () => ({ mutate: vi.fn(), isPending: false }),
  useStreakLeaderboard: () => ({ data: [] }),
  useTeamAttendance: () => ({ data: { records: [], punctualRate: 0, totalCheckins: 0 }, isLoading: false }),
}));

vi.mock("@/hooks/useRBAC", () => ({ useRBAC: () => ({ isAdmin: false, isManager: false, roles: [], permissions: [], hasRole: () => false, hasAnyRole: () => false, hasAllRoles: () => false, hasPermission: () => false, hasAnyPermission: () => false, hasAllPermissions: () => false, hasMinLevel: () => false, canAccess: () => false }) }));

vi.mock("@/services/profilesService", () => ({
  profilesService: {
    getProfileById: async () => null,
    update: async () => null,
  },
}));

function montar(ui: ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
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

describe("Telas diárias renderizam com dados vazios (etapa 177)", () => {
  it("Checkins renderiza as seções de check-in mesmo sem dados", async () => {
    const { default: Checkins } = await import("@/pages/Checkins");
    montar(<Checkins />);
    expect(
      await screen.findByRole("main", { name: "Check-ins 1:1" }),
    ).toBeInTheDocument();
    expect(
      await screen.findByText("Nenhum check-in agendado"),
    ).toBeInTheDocument();
  });

  it("Leagues renderiza a página de ligas", async () => {
    const { default: Leagues } = await import("@/pages/Leagues");
    montar(<Leagues />);
    expect(
      await screen.findByRole("main", { name: "Ligas & divisões" }),
    ).toBeInTheDocument();
  });

  it("Attendance renderiza registro de hoje e recentes", async () => {
    const { default: Attendance } = await import("@/pages/Attendance");
    montar(<Attendance />);
    expect(
      await screen.findByRole("main", { name: "Controle de ponto" }),
    ).toBeInTheDocument();
    expect(await screen.findByText("Registro de hoje")).toBeInTheDocument();
    expect(await screen.findByText("Registros recentes")).toBeInTheDocument();
  });

  it("Index renderiza o dashboard com o título acessível", async () => {
    const { default: Index } = await import("@/pages/Index");
    montar(<Index />);
    const mains = await screen.findAllByRole("main", { name: "Dashboard" });
    expect(mains.length).toBeGreaterThan(0);
  });

  it("Auth renderiza o formulário de entrada quando não há sessão", async () => {
    usuarioAtual = null;
    const { default: Auth } = await import("@/pages/Auth");
    montar(<Auth />);
    expect(
      await screen.findByRole("button", { name: /entrar/i }),
    ).toBeInTheDocument();
    usuarioAtual = { id: "u1", email: "colaborador@promo.com" };
  });

  it("Profile renderiza o perfil do usuário logado", async () => {
    const { default: Profile } = await import("@/pages/Profile");
    montar(<Profile />);
    expect(
      await screen.findByRole("main", { name: "Perfil" }),
    ).toBeInTheDocument();
  });
});
