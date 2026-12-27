import { useState } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createMemoryRouter, RouterProvider, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NavigationGuardProvider } from "@/contexts/NavigationGuardContext";
import { ClimateSurveyForm } from "@/components/climate/ClimateSurveyForm";
import { PromotionFormDialog } from "@/components/shop-admin/PromotionFormDialog";
import { RewardFormDialog } from "@/components/shop-admin/RewardFormDialog";

/**
 * Plano de navegacao, etapas 20/40: Esc, Cancelar e Voltar descartavam calados
 * o que estava digitado em recompensa, promocao e pesquisa de clima.
 */

vi.mock("@/hooks/useFormTelemetry", () => ({
  useFormTelemetry: () => ({ iniciar: vi.fn(), enviado: vi.fn(), falhou: vi.fn() }),
}));

const fechar = vi.fn();

function Recompensa() {
  const [open, setOpen] = useState(true);
  return (
    <RewardFormDialog
      open={open}
      onOpenChange={(aberto) => { fechar(aberto); setOpen(aberto); }}
      editingReward={null}
      onSave={vi.fn()}
      isSaving={false}
    />
  );
}

function Promocao() {
  const [open, setOpen] = useState(true);
  return (
    <PromotionFormDialog
      open={open}
      onOpenChange={(aberto) => { fechar(aberto); setOpen(aberto); }}
      editingPromotion={null}
      rewards={[]}
      onSave={vi.fn()}
      isSaving={false}
    />
  );
}

const Clima = () => (
  <ClimateSurveyForm creatorId="u1" isSubmitting={false} onSubmit={vi.fn()} onCancel={fechar} />
);

function montar(tela: React.ReactElement) {
  const router = createMemoryRouter(
    [{
      path: "*",
      element: <NavigationGuardProvider><Rotas tela={tela} /></NavigationGuardProvider>,
    }],
    { initialEntries: ["/painel", "/formulario"], initialIndex: 1 },
  );
  render(<RouterProvider router={router} />);
  return router;
}

function Rotas({ tela }: { tela: React.ReactElement }) {
  const { pathname } = useLocation();
  return pathname === "/formulario" ? tela : <p>painel do gestor</p>;
}

describe.each([
  ["recompensa", <Recompensa key="r" />, "Nome"],
  ["promoção", <Promocao key="p" />, "Título da promoção"],
])("diálogo de %s com alteração não salva", (_nome, tela, rotulo) => {
  beforeEach(() => fechar.mockReset());

  it("Cancelar sem digitar fecha direto", () => {
    montar(tela);
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(fechar).toHaveBeenCalledWith(false);
  });

  it("Cancelar com texto digitado pergunta antes", async () => {
    montar(tela);
    fireEvent.change(screen.getByLabelText(rotulo), { target: { value: "Rascunho" } });
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));

    expect(await screen.findByText("Descartar o que você escreveu?")).toBeInTheDocument();
    expect(fechar).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Descartar" }));
    expect(fechar).toHaveBeenCalledWith(false);
  });
});

describe.each([
  ["recompensa", <Recompensa key="r" />, "Nome"],
  ["promoção", <Promocao key="p" />, "Título da promoção"],
  ["pesquisa de clima", <Clima key="c" />, "Título"],
])("Voltar do navegador com %s preenchida", (_nome, tela, rotulo) => {
  beforeEach(() => fechar.mockReset());

  it("fica na tela até confirmar e então sai", async () => {
    const router = montar(tela);
    fireEvent.change(screen.getByLabelText(rotulo), { target: { value: "Rascunho" } });
    await router.navigate(-1);

    expect(await screen.findByText("Sair sem salvar?")).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/formulario");

    fireEvent.click(screen.getByRole("button", { name: "Sair e descartar" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/painel"));
  });
});
