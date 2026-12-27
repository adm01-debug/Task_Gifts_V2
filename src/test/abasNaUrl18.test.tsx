import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useLocation } from "react-router-dom";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import ShopAdmin from "@/pages/ShopAdmin";
import ManagerDashboard from "@/pages/ManagerDashboard";

/**
 * Plano de navegacao, etapa 18: a aba escolhida vive na URL, para F5 e Voltar
 * devolverem a mesma visao no painel do gestor e na administracao da loja.
 */

vi.mock("@/components/shop-admin/RewardsManager", () => ({ RewardsManager: () => <p>painel de recompensas</p> }));
vi.mock("@/components/shop-admin/PurchasesManager", () => ({ PurchasesManager: () => <p>painel de pedidos</p> }));
vi.mock("@/components/shop-admin/PromotionsManager", () => ({ PromotionsManager: () => <p>painel de promoções</p> }));
vi.mock("@/components/navigation", () => ({ PageShell: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
vi.mock("@/components/SEOHead", () => ({ SEOHead: () => null }));
vi.mock("@/hooks/useSEO", () => ({ useSEO: () => ({}) }));
vi.mock("@/hooks/useScrollHeader", () => ({ useScrollHeader: () => false }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "g1" } }) }));
vi.mock("@/hooks/useProfiles", () => ({ useProfiles: () => ({ data: [], refetch: vi.fn() }) }));
vi.mock("@/hooks/useDepartments", () => ({ useDepartments: () => ({ data: [], refetch: vi.fn() }) }));
vi.mock("@/hooks/useAdminUsers", () => ({ useAllTeamMembers: () => ({ data: [], refetch: vi.fn() }) }));
vi.mock("@/hooks/useQuests", () => ({ useQuests: () => ({ data: [] }) }));
vi.mock("@/hooks/useKudos", () => ({
  useGiveKudos: () => ({ mutate: vi.fn() }),
  useKudosBadges: () => ({ data: [] }),
}));
vi.mock("@/components/manager/AICopilotDashboard", () => ({ AICopilotDashboard: () => <p>copiloto</p> }));
vi.mock("@/components/manager/ManagerConsolidatedDashboard", () => ({ ManagerConsolidatedDashboard: () => <p>consolidado</p> }));
vi.mock("@/components/manager/QuestsList", () => ({ QuestsList: () => <p>lista de quests</p> }));
vi.mock("@/components/ChurnPredictionPanel", () => ({ ChurnPredictionPanel: () => null }));

function Endereco() {
  return <output data-testid="busca">{useLocation().search}</output>;
}

function montar(tela: ReactNode, url: string) {
  return render(
    <MemoryRouter initialEntries={[url]}>
      {tela}
      <Endereco />
    </MemoryRouter>,
  );
}

describe("abas na URL (etapa 18)", () => {
  it("administração da loja abre a aba do link e grava a troca na URL", async () => {
    montar(<ShopAdmin />, "/admin/shop?tab=promotions");
    expect(screen.getByText("painel de promoções")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("tab", { name: /pedidos/i }));
    expect(screen.getByTestId("busca")).toHaveTextContent("?tab=purchases");
  });

  it("painel do gestor abre a aba do link e grava a troca na URL", async () => {
    montar(<ManagerDashboard />, "/manager?tab=consolidated");
    expect(screen.getByText("consolidado")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("tab", { name: /quests|missões/i }));
    expect(screen.getByTestId("busca")).toHaveTextContent("?tab=quests");
  });

  it("busca global (?quest=) segue abrindo direto nas quests", () => {
    montar(<ManagerDashboard />, "/manager?quest=q-1");
    expect(screen.getByText("lista de quests")).toBeInTheDocument();
  });
});
