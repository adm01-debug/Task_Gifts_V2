import { beforeAll, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { PlanDetailInline } from "@/components/admin/pdi/PlanDetailView";

beforeAll(() => {
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.setPointerCapture = () => undefined;
  Element.prototype.releasePointerCapture = () => undefined;
  Element.prototype.scrollIntoView = () => undefined;
});

const createAction = vi.hoisted(() => vi.fn().mockResolvedValue({}));

vi.mock("@/hooks/useDevelopmentPlans", () => ({
  useDevelopmentPlan: () => ({
    isLoading: false,
    data: { id: "p1", description: null, actions: [] },
  }),
  useUpdateDevelopmentPlan: () => ({ mutate: vi.fn() }),
  useCreatePlanAction: () => ({ mutateAsync: createAction, isPending: false }),
  useUpdatePlanAction: () => ({ mutate: vi.fn(), isPending: false }),
  useDeletePlanAction: () => ({ mutate: vi.fn(), isPending: false }),
  useCatalogoDeCompetencias: () => ({
    data: [
      { id: "c1", name: "Comunicação", is_active: true },
      { id: "c2", name: "Liderança", is_active: true },
    ],
  }),
}));

function montar() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <PlanDetailInline planId="p1" />
    </QueryClientProvider>,
  );
}

describe("PDI — ação com competência vinculada", () => {
  it("envia o competency_id escolhido ao criar a ação", async () => {
    const user = userEvent.setup();
    montar();

    await user.click(screen.getByRole("button", { name: /ação/i }));
    await user.type(screen.getByPlaceholderText("Título da ação..."), "Curso de feedback");

    await user.click(screen.getByLabelText("Competência que esta ação desenvolve"));
    await user.click(await screen.findByRole("option", { name: "Comunicação" }));

    await user.click(screen.getByRole("button", { name: "Adicionar" }));

    await waitFor(() => expect(createAction).toHaveBeenCalledTimes(1));
    expect(createAction.mock.calls[0][0]).toMatchObject({
      plan_id: "p1",
      title: "Curso de feedback",
      competency_id: "c1",
    });
  });

  it("sem escolha, a ação é criada sem competência", async () => {
    const user = userEvent.setup();
    montar();

    await user.click(screen.getByRole("button", { name: /ação/i }));
    await user.type(screen.getByPlaceholderText("Título da ação..."), "Leitura");
    await user.click(screen.getByRole("button", { name: "Adicionar" }));

    await waitFor(() => expect(createAction).toHaveBeenCalledTimes(1));
    expect(createAction.mock.calls[0][0].competency_id).toBeUndefined();
  });
});
