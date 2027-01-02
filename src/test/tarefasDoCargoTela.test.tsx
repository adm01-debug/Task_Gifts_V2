import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TaskExecutionTab } from "@/components/admin/positions/TaskExecutionTab";
import type { TaskScore } from "@/services/positionsService";

const penalidadeSpy = vi.fn((_dados: Record<string, unknown>) => Promise.resolve());

Element.prototype.scrollIntoView = () => undefined;

vi.mock("@/hooks/useTarefasPontuadas", () => ({
  useTarefasPontuadasDoTime: () => ({
    data: [{ id: "p1", origem: "promo-tarefas", tarefa_id: "x1", user_id: "u1", concluida_em: "2026-12-20T18:00:00.000Z", xp: 55, coins: 25, resultado: "pontuado", motivo: null, estornada: false }],
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
}));

const agora = Date.now();
const ontem = new Date(agora - 86400000).toISOString();

const TAREFAS: TaskScore[] = [
  {
    id: "t1",
    user_id: "u1",
    task_template_id: "tpl1",
    title: "Relatório semanal",
    description: null,
    status: "pending",
    source: "internal",
    assigned_at: ontem,
    deadline_at: new Date(agora - 3600000).toISOString(),
    started_at: null,
    completed_at: null,
    xp_earned: 0,
    coins_earned: 0,
    xp_penalty: 0,
    is_late: false,
    late_hours: null,
    rework_count: 0,
    created_at: ontem,
    updated_at: ontem,
    position_task_templates: { title: "Relatório semanal", position_id: "p1" },
  },
  {
    id: "t2",
    user_id: "u2",
    task_template_id: null,
    title: "Conferir estoque",
    description: null,
    status: "on_time",
    source: "internal",
    assigned_at: ontem,
    deadline_at: null,
    started_at: null,
    completed_at: ontem,
    xp_earned: 50,
    coins_earned: 25,
    xp_penalty: 0,
    is_late: false,
    late_hours: null,
    rework_count: 0,
    created_at: ontem,
    updated_at: ontem,
    position_task_templates: null,
  },
];

const PROFILES = [
  { id: "u1", display_name: "Ana", email: "ana@empresa.com" },
  { id: "u2", display_name: "Bruno", email: "bruno@empresa.com" },
];

function renderizar(overrides: Partial<React.ComponentProps<typeof TaskExecutionTab>> = {}) {
  return render(
    <TaskExecutionTab
      taskScores={TAREFAS}
      profiles={PROFILES}
      {...overrides}
    />
  );
}

let usuario: ReturnType<typeof userEvent.setup>;

beforeEach(() => {
  vi.clearAllMocks();
  usuario = userEvent.setup();
});

describe("execução das tarefas do cargo", () => {
  it("mostra o resumo, o atraso e o XP já creditado", () => {
    renderizar();

    expect(screen.getByText("Pendentes").previousElementSibling).toHaveTextContent("1");
    expect(screen.getByText("Atrasadas").previousElementSibling).toHaveTextContent("1");
    expect(screen.getByText("XP creditado").previousElementSibling).toHaveTextContent("50");
    expect(screen.getByText(/h de atraso/)).toBeInTheDocument();
    expect(screen.getByText("No prazo")).toBeInTheDocument();
  });

  it("não oferece criar, editar nem concluir tarefa", () => {
    renderizar();
    expect(screen.queryByRole("button", { name: /atribuir|conclu|criar|nova|editar|rejeitar|devolver/i })).toBeNull();
  });

  it("mostra ao gestor os pontos por tarefa concluída, com o nome da pessoa", () => {
    renderizar();
    expect(screen.getByText("Ana · promo-tarefas")).toBeInTheDocument();
    expect(screen.getByText("+55 XP · +25 moedas")).toBeInTheDocument();
  });
});

describe("penalidade manual na tarefa", () => {
  it("aplica penalidade informando valores e motivo", async () => {
    const usuario = userEvent.setup();
    renderizar({ onApplyPenalty: penalidadeSpy });

    await usuario.click(screen.getByRole("button", { name: "Aplicar penalidade em Conferir estoque" }));
    const xp = screen.getByLabelText("XP a descontar");
    await usuario.clear(xp);
    await usuario.type(xp, "15");
    await usuario.type(screen.getByLabelText("Observação para o histórico"), "entregou sem revisar");
    await usuario.click(screen.getByRole("button", { name: "Aplicar penalidade" }));

    await waitFor(() => expect(penalidadeSpy).toHaveBeenCalledTimes(1));
    expect(penalidadeSpy.mock.calls[0][0]).toMatchObject({
      userId: "u2",
      taskScoreId: "t2",
      penaltyType: "late",
      xpDeducted: 15,
      coinsDeducted: 0,
      reason: "entregou sem revisar",
    });
  });

  it("sem permissao de penalidade o botao nao aparece", () => {
    renderizar();
    expect(screen.queryByRole("button", { name: /Aplicar penalidade em/ })).toBeNull();
  });
});
