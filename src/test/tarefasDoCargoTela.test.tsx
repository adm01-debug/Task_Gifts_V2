import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TaskExecutionTab } from "@/components/admin/positions/TaskExecutionTab";
import type { TaskScore } from "@/services/positionsService";

const concluirSpy = vi.fn((_dados: { id: string; status: string }) => Promise.resolve());
const atribuirSpy = vi.fn((_dados: Record<string, unknown>) => Promise.resolve());
const penalidadeSpy = vi.fn((_dados: Record<string, unknown>) => Promise.resolve());

Element.prototype.scrollIntoView = () => undefined;

const agora = Date.now();
const ontem = new Date(agora - 86400000).toISOString();

const TAREFAS: TaskScore[] = [
  {
    id: "t1",
    user_id: "u1",
    task_template_id: "tpl1",
    bitrix_task_id: null,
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
    bitrix_metadata: null,
    created_at: ontem,
    updated_at: ontem,
    position_task_templates: { title: "Relatório semanal", position_id: "p1" },
  },
  {
    id: "t2",
    user_id: "u2",
    task_template_id: null,
    bitrix_task_id: null,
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
    bitrix_metadata: null,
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
      taskTemplates={[{ id: "tpl1", title: "Relatório semanal", deadline_hours: 24 }]}
      onAssign={atribuirSpy}
      onComplete={concluirSpy}
      isAssigning={false}
      isCompleting={false}
      {...overrides}
    />
  );
}

async function abrirConclusao(titulo: string, usuario: ReturnType<typeof userEvent.setup>) {
  const linha = screen.getByText(titulo).closest("div.flex") as HTMLElement;
  await usuario.click(within(linha).getByRole("button", { name: /Concluir/i }));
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

  it("concluir no prazo registra a entrega sem pedir confirmação", async () => {
    renderizar();

    await abrirConclusao("Relatório semanal", usuario);
    await usuario.click(await screen.findByText("Concluir no prazo"));

    await waitFor(() => expect(concluirSpy).toHaveBeenCalledWith({ id: "t1", status: "on_time" }));
  });

  it("devolver para retrabalho pede confirmação antes de penalizar", async () => {
    renderizar();

    await abrirConclusao("Relatório semanal", usuario);
    await usuario.click(await screen.findByText("Devolver para retrabalho"));

    expect(concluirSpy).not.toHaveBeenCalled();
    expect(screen.getByText(/para retrabalho\?/i)).toBeInTheDocument();

    await usuario.click(screen.getByRole("button", { name: /^Devolver$/i }));
    await waitFor(() => expect(concluirSpy).toHaveBeenCalledWith({ id: "t1", status: "rework" }));
  });

  it("atribuir tarefa envia colaborador, título e prazo", async () => {
    renderizar();

    fireEvent.click(screen.getByRole("button", { name: /Atribuir tarefa/i }));
    fireEvent.change(screen.getByLabelText("Título"), { target: { value: "Fechamento do mês" } });

    fireEvent.click(screen.getByRole("button", { name: /^Atribuir$/i }));
    expect(atribuirSpy).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("combobox", { name: /Colaborador/i }));
    fireEvent.click(await screen.findByRole("option", { name: "Ana" }));
    fireEvent.click(screen.getByRole("button", { name: /^Atribuir$/i }));

    await waitFor(() => expect(atribuirSpy).toHaveBeenCalledWith({
      user_id: "u1",
      title: "Fechamento do mês",
      task_template_id: undefined,
      deadline_at: null,
    }));
  });

  it("escolher template do cargo herda o prazo e o título", async () => {
    renderizar();

    fireEvent.click(screen.getByRole("button", { name: /Atribuir tarefa/i }));
    fireEvent.click(screen.getByRole("combobox", { name: /Template do cargo/i }));
    fireEvent.click(await screen.findByRole("option", { name: "Relatório semanal" }));

    await waitFor(() => expect(screen.getByLabelText("Título")).toHaveValue("Relatório semanal"));
    expect(screen.getByLabelText("Prazo")).not.toHaveValue("");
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
