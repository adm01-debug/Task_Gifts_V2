import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactElement, ReactNode } from "react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SuccessionPlanDetails } from "@/components/succession/SuccessionPlanDetails";
import DepartmentWarPage from "@/pages/DepartmentWarPage";
import Pdi from "@/pages/Pdi";
import Postmortems from "@/pages/Postmortems";
import type { SuccessionPlan } from "@/services/successionService";

/** O próximo passo do vazio tem que valer para quem está vendo a tela. */
const h = vi.hoisted(() => ({
  gestor: false,
  postmortems: [] as object[],
}));

vi.mock("@/integrations/supabase/client", () => {
  const consulta = (linhas: () => object[]) => {
    const q: Record<string, unknown> = {
      then: (ok: (r: object) => unknown) => Promise.resolve({ data: linhas(), error: null }).then(ok),
    };
    for (const m of ["select", "order", "limit", "eq", "in"]) q[m] = () => q;
    return q;
  };
  return { supabase: { from: (tabela: string) => consulta(() => (tabela === "postmortems" ? h.postmortems : [])) } };
});
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "eu" } }) }));
vi.mock("@/hooks/useRBAC", () => ({ useRBAC: () => ({ isAdmin: false, isManager: h.gestor }) }));
vi.mock("@/components/navigation", () => ({ PageShell: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock("@/components/navigation/PageContainer", () => ({
  PageContainer: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock("@/components/navigation/BackLink", () => ({ BackLink: () => null }));
vi.mock("@/components/SEOHead", () => ({ SEOHead: () => null }));
vi.mock("@/hooks/useDevelopmentPlans", () => ({
  useMyDevelopmentPlans: () => ({ data: [{ id: "p1", title: "Plano", status: "active" }], isLoading: false }),
}));
vi.mock("@/hooks/usePDI", () => ({ usePDI: () => ({ templates: [], mentors: [], checkins: [] }) }));
vi.mock("@/hooks/useProfiles", () => ({ useProfiles: () => ({ data: [] }) }));
vi.mock("@/hooks/useDepartmentWars", () => {
  const war = {
    id: "w1", title: "Guerra", description: null, status: "cancelled",
    starts_at: "2026-10-01T12:00:00Z", ends_at: "2026-10-15T12:00:00Z",
    fairness_alpha: 0.5, coins_pool: 0, xp_pool: 0, settled_at: null,
  };
  const parado = { mutateAsync: vi.fn(), isPending: false };
  return {
    useDepartmentWars: () => ({ data: [war], isLoading: false }),
    useDepartmentWarBoard: () => ({ data: { success: true, war, standings: [] }, isLoading: false }),
    useDepartmentWarMetrics: () => ({ data: [] }),
    useMyWarContributions: () => ({ data: [] }),
    useSettleDepartmentWar: () => parado,
    useSetDepartmentWarStatus: () => parado,
    useSyncWarHeadcount: () => parado,
  };
});
vi.mock("@/components/war/DepartmentWarConfigDialog", () => ({ DepartmentWarConfigDialog: () => null }));
vi.mock("@/components/war/WarLiveFeed", () => ({ WarLiveFeed: () => null }));
vi.mock("@/components/war/WarLeadershipAlert", () => ({ WarLeadershipAlert: () => null }));

function renderTela(tela: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{tela}</MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("próximo passo verdadeiro", () => {
  beforeEach(() => {
    h.gestor = false;
    h.postmortems = [];
    window.localStorage.clear();
  });

  it("postmortems vazio aponta para onde um postmortem de fato nasce", async () => {
    renderTela(<Postmortems />);
    expect(await screen.findByText(/violação de SLA é resolvida/)).toBeInTheDocument();
    // O estado vazio da lista só entra na tela no render seguinte ao carregamento
    // (o painel monta com o esqueleto); esperar o link resolve sem depender do relógio.
    expect(await screen.findByRole("link", { name: "Ver relatório mensal" })).toHaveAttribute(
      "href",
      "/admin/executive-report",
    );
    expect(screen.queryByRole("link", { name: "Ver incidentes" })).not.toBeInTheDocument();
  });

  it("sucessão sem candidatos fala do departamento, não do Nine Box", () => {
    const plan = {
      position: { id: "c1", title: "Gerente", department: "Vendas", departmentId: "d1" },
      successors: [],
      riskAssessment: { overallRisk: "high", factors: [], recommendations: [] },
      benchStrength: 0,
    } as unknown as SuccessionPlan;
    render(<SuccessionPlanDetails plan={plan} getReadinessColor={() => ""} getReadinessLabel={() => ""} />);
    expect(screen.getByRole("status")).toHaveTextContent("outra pessoa vinculada a esse departamento");
    expect(screen.queryByText(/Nine Box/)).not.toBeInTheDocument();
  });

  it.each([
    [false, "Converse com seu gestor para indicar um mentor."],
    [true, 'Use "Adicionar mentor" para vincular quem vai acompanhar este plano.'],
  ])("PDI sem mentor, gestor=%s", async (gestor, texto) => {
    h.gestor = gestor;
    renderTela(<Pdi />);
    await userEvent.click(screen.getByRole("tab", { name: "Mentores" }));
    expect(screen.getByText(texto)).toBeInTheDocument();
  });

  it("guerra sem departamentos não manda concluir tarefa", () => {
    renderTela(<DepartmentWarPage />);
    expect(screen.getByText("Nenhum departamento nesta guerra")).toBeInTheDocument();
    expect(screen.queryByText(/Conclua tarefas/)).not.toBeInTheDocument();
  });
});
