import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BreadcrumbLabelProvider } from "@/contexts/BreadcrumbLabelContext";
import LearningTrails from "@/pages/LearningTrails";

/**
 * Regressao: LearningTrails.tsx calculava `(completedCount / trails.length) * 100`
 * sem guarda. Com zero trilhas publicadas o valor virava NaN e a barra de
 * "Progressao global" ficava indeterminada (sem aria-valuenow). Agora o
 * percentual cai para 0 quando nao ha trilhas.
 */
vi.mock("@/hooks/useTrails", () => ({
  usePublishedTrails: () => ({ data: [], isLoading: false }),
  useUserEnrollments: () => ({ data: [], isLoading: false }),
  useEnrollInTrail: () => ({ mutate: vi.fn(), isPending: false }),
  useTrailPrerequisites: () => ({ data: [], isLoading: false }),
}));

vi.mock("@/hooks/useDepartments", () => ({
  useDepartments: () => ({ data: [], isLoading: false }),
}));

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ user: { id: "u1" }, profile: null, isLoading: false }),
}));

vi.mock("@/hooks/useCertifications", () => ({
  useCertifications: () => ({ data: [], isLoading: false }),
}));

vi.mock("@/hooks/useSEO", () => ({
  useSEO: () => ({}),
}));

vi.mock("@/hooks/useOrganization", () => ({ useOrganization: () => ({ data: null }) }));

vi.mock("@/hooks/useHaptics", () => {
  const haptics = { buttonPress: vi.fn(), trigger: vi.fn(), triggerHaptic: vi.fn() };
  return { ...haptics, useHapticFeedback: () => haptics, useHaptics: () => haptics };
});

vi.mock("@/components/TrailRecommendations", () => ({
  TrailRecommendations: () => null,
}));

vi.mock("@/components/TrailDependencyTree", () => ({
  TrailDependencyTree: () => null,
}));

vi.mock("@/components/trails/AICourseBuilderDialog", () => ({
  AICourseBuilderDialog: () => null,
}));

vi.mock("@/components/trails/TrailFormDialog", () => ({
  TrailFormDialog: () => null,
}));

describe("LearningTrails - progressao global sem trilhas", () => {
  it("nao gera NaN: a barra fica em 0% quando trails.length e 0", () => {
    const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={cliente}>
        <MemoryRouter>
          <BreadcrumbLabelProvider>
            <LearningTrails />
          </BreadcrumbLabelProvider>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    const barra = screen.getByLabelText("Progresso: Progressão global");
    expect(barra.getAttribute("aria-valuenow")).toBe("0");
    expect(barra.getAttribute("aria-valuetext")).toBe("0%");
    expect(screen.getByText("0/0 Concluídas")).toBeInTheDocument();
  });
});