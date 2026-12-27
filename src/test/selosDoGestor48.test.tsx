import "@testing-library/jest-dom/vitest";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import ManagerDashboard from "@/pages/ManagerDashboard";

// Etapa 48: o formulario do gestor cortava o catalogo nos 4 primeiros selos.
vi.mock("@/hooks/useKudos", () => ({
  useKudosBadges: () => ({
    data: Array.from({ length: 8 }, (_, i) => ({ id: `b${i}`, name: `Selo${i}`, icon: "*" })),
  }),
  useGiveKudos: () => ({ mutateAsync: vi.fn() }),
}));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "g1" } }) }));
vi.mock("@/hooks/useProfiles", () => ({ useProfiles: () => ({ data: [] }) }));
vi.mock("@/hooks/useDepartments", () => ({ useDepartments: () => ({ data: [] }) }));
vi.mock("@/hooks/useAdminUsers", () => ({ useAllTeamMembers: () => ({ data: [] }) }));
vi.mock("@/hooks/useQuests", () => ({ useQuests: () => ({ data: [] }) }));
vi.mock("@/hooks/useSEO", () => ({ useSEO: () => ({ title: "t", description: "d" }) }));
vi.mock("@/components/navigation", () => ({
  PageShell: ({ children }: { children: React.ReactNode }) => <main>{children}</main>,
}));
vi.mock("@/components/SEOHead", () => ({ SEOHead: () => null }));
vi.mock("@/components/ChurnPredictionPanel", () => ({ ChurnPredictionPanel: () => null }));
vi.mock("@/components/manager/AICopilotDashboard", () => ({ AICopilotDashboard: () => null }));

describe("etapa 48: selos no reconhecimento do gestor", () => {
  it("oferece o catálogo inteiro", () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <ManagerDashboard />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    fireEvent.mouseDown(screen.getByRole("tab", { name: /Equipe/ }));
    fireEvent.click(screen.getByRole("button", { name: /Enviar reconhecimento/i }));

    expect(screen.getAllByRole("button", { name: /^Selo Selo\d$/ })).toHaveLength(8);
  });
});
