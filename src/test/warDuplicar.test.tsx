import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { DepartmentWarConfigDialog } from "@/components/war/DepartmentWarConfigDialog";

const h = vi.hoisted(() => {
  const guerra = {
    id: "w-1",
    title: "Guerra de outubro",
    description: "Corrida entre areas",
    status: "finished",
    starts_at: "2026-10-01T12:00:00.000Z",
    ends_at: "2026-10-15T12:00:00.000Z",
    fairness_alpha: 0.5,
    per_user_cap: 5,
    participation_bonus: 0.2,
    coins_pool: 900,
    xp_pool: 300,
    placement_shares: [0.5, 0.3, 0.2],
    per_member_coins_cap: 40,
    settled_at: "2026-10-16T00:00:00.000Z",
    metrics: [
      { metric_key: "xp_ganho", label: "XP ganho", weight: 2 },
      { metric_key: "quiz_acertado", label: "Quiz respondido corretamente", weight: 2 },
    ],
    standings: [
      { department_id: "d1", name: "Comercial", headcount: 8 },
      { department_id: "d2", name: "Operacoes", headcount: 12 },
    ],
  };
  return {
    guerra,
    opcoes: [
      { id: "d1", name: "Comercial", headcount: 0 },
      { id: "d2", name: "Operacoes", headcount: 0 },
      { id: "d3", name: "Financeiro", headcount: 0 },
    ],
  };
});

vi.mock("@/hooks/useDepartmentWars", () => ({
  useDepartmentWars: () => ({ data: [h.guerra], isLoading: false }),
  useWarDepartmentOptions: () => ({ data: h.opcoes, isLoading: false }),
  useCreateDepartmentWar: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

function caixaDoDepartamento(nome: string): HTMLElement {
  const rotulo = screen.getByText(nome).closest("label");
  const caixa = rotulo?.querySelector('[role="checkbox"]');
  if (!caixa) throw new Error(`Checkbox de ${nome} nao encontrado`);
  return caixa as HTMLElement;
}

describe("DepartmentWarConfigDialog — repetir guerra anterior", () => {
  it("abre ja preenchido com a guerra de referencia e periodo renovado", async () => {
    render(
      <DepartmentWarConfigDialog open baseDraftId="w-1" onOpenChange={() => {}} />,
    );

    expect(await screen.findByText("Nova edição da guerra")).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByLabelText("Título")).toHaveValue("Guerra de outubro"),
    );

    // Os dois departamentos da guerra anterior entram marcados; quem nao participou, nao.
    expect(caixaDoDepartamento("Comercial")).toHaveAttribute("data-state", "checked");
    expect(caixaDoDepartamento("Operacoes")).toHaveAttribute("data-state", "checked");
    expect(caixaDoDepartamento("Financeiro")).toHaveAttribute("data-state", "unchecked");

    // O periodo nunca nasce vencido: comeca depois do termino da guerra copiada.
    const inicio = (screen.getByLabelText("Início") as HTMLInputElement).value;
    const fim = (screen.getByLabelText("Término") as HTMLInputElement).value;
    const inicioMs = new Date(inicio).getTime();
    const fimMs = new Date(fim).getTime();
    expect(inicioMs).toBeGreaterThan(new Date("2026-10-15T12:00:00.000Z").getTime());
    expect(fimMs - inicioMs).toBe(14 * 24 * 60 * 60 * 1000);
  });

  it("sem guerra de referencia abre em branco para criar do zero", async () => {
    render(<DepartmentWarConfigDialog open onOpenChange={() => {}} />);

    expect(screen.getByText("Nova guerra de departamentos")).toBeInTheDocument();
    expect(screen.getByLabelText("Título")).toHaveValue("");
    expect(caixaDoDepartamento("Comercial")).toHaveAttribute("data-state", "unchecked");
  });
});
