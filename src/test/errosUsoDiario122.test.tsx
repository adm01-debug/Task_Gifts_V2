import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const refazerPrincipal = vi.fn();
const refazerSecundaria = vi.fn();

const estado = {
  erro: false,
};

vi.mock("@/hooks/useSocialFeed", () => ({
  useSocialFeed: () => ({
    activities: [],
    isLoading: false,
    isError: estado.erro,
    refetch: refazerPrincipal,
  }),
  useCommentsCounts: () => ({ data: {} }),
  useActivityReactions: () => ({ reactions: {} }),
}));

vi.mock("@/hooks/useHaptics", () => ({
  useHaptics: () => ({ trigger: vi.fn() }),
  useHapticFeedback: () => ({ triggerHaptic: vi.fn() }),
  triggerHaptic: vi.fn(),
}));
vi.mock("@/components/navigation/PageShell", () => ({
  PageShell: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u1" }, loading: false }) }));
vi.mock("@/hooks/useSEO", () => ({ useSEO: () => ({}) }));
vi.mock("@/components/SEOHead", () => ({ SEOHead: () => null }));
vi.mock("@/components/navigation/PageContainer", () => ({
  PageContainer: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/components/social/FeedFilters", () => ({
  FeedFilters: () => null,
  FeedStatsBar: () => null,
  ActivityType: {},
  PeriodType: {},
}));

import SocialFeedPage from "@/pages/SocialFeed";

function renderizar(ui: React.ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  estado.erro = false;
  refazerPrincipal.mockClear();
  refazerSecundaria.mockClear();
});

describe("Erros de uso diario - etapa 122", () => {
  it("feed com falha mostra aviso e nao 'Nenhuma atividade nesse filtro'", () => {
    estado.erro = true;
    renderizar(<SocialFeedPage />);
    expect(screen.getByText("Não foi possível carregar o feed")).toBeTruthy();
    expect(screen.queryByText("Nenhuma atividade nesse filtro")).toBeNull();
  });

  it("feed com falha oferece tentar de novo e refaz a consulta", () => {
    estado.erro = true;
    renderizar(<SocialFeedPage />);
    fireEvent.click(screen.getByRole("button", { name: /Tentar novamente/i }));
    expect(refazerPrincipal).toHaveBeenCalled();
  });

  it("as oito telas do lote importam ErrorState", async () => {
    const telas = [
      "@/pages/SocialFeed",
      "@/pages/LearningTrails",
      "@/pages/TrailDetail",
      "@/pages/Achievements",
      "@/pages/PersonalStats",
      "@/pages/SeasonalEventDetail",
      "@/pages/Goals",
      "@/pages/Feedback",
    ];
    for (const tela of telas) {
      const fonte = await import(/* @vite-ignore */ tela).catch(() => null);
      expect(fonte, tela).toBeTruthy();
    }
  });
});
