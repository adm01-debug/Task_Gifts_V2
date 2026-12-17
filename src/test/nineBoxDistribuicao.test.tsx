import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { NineBoxMatrix } from "@/components/admin/NineBoxMatrix";

/**
 * A RPC admin-only `get_nine_box_distribution` conta a ultima avaliacao de cada
 * pessoa; `useNineBoxDistribution` existia sem nenhuma tela exibindo isso.
 */

vi.mock("@/hooks/useProfiles", () => ({ useProfiles: () => ({ data: [] }) }));
vi.mock("@/hooks/useDepartments", () => ({ useDepartments: () => ({ data: [] }) }));
vi.mock("@/hooks/useNineBox", () => ({
  useNineBoxEvaluations: () => ({ data: [] }),
  useNineBoxPeriods: () => ({ data: ["2026-Q4"] }),
  useNineBoxDistribution: () => ({
    data: {
      distribution: { "5": 2, "9": 1 },
      total: 3,
      labels: { "5": "Médio Desempenho / Médio Potencial", "9": "Alto Desempenho / Alto Potencial (Star)" },
    },
  }),
  useCreateNineBoxEvaluation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateNineBoxEvaluation: () => ({ mutate: vi.fn(), isPending: false }),
}));

beforeAll(() => {
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.setPointerCapture = () => undefined;
  Element.prototype.releasePointerCapture = () => undefined;
  Element.prototype.scrollIntoView = () => undefined;
});

describe("Panorama 9-Box", () => {
  it("mostra total de pessoas e a fatia de cada posicao", () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <NineBoxMatrix />
      </QueryClientProvider>,
    );

    expect(screen.getByText(/Panorama por colaborador/i)).toBeInTheDocument();
    expect(screen.getByText(/3 pessoas/i)).toBeInTheDocument();
    expect(screen.getAllByText("Estrela").length).toBeGreaterThan(0);
    expect(screen.getByText("(67%)")).toBeInTheDocument();
    expect(screen.getByText("(33%)")).toBeInTheDocument();
  });
});
