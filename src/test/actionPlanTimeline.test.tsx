import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ActionPlanUpdatesTimeline } from "@/components/engagement/plans/ActionPlanUpdatesTimeline";
import type { ActionPlanUpdate } from "@/services/actionPlansService";

function andamento(over: Partial<ActionPlanUpdate> = {}): ActionPlanUpdate {
  return {
    id: "a1",
    plan_id: "p1",
    user_id: "u1",
    update_type: "item",
    old_value: null,
    new_value: "completed",
    comment: null,
    created_at: "2026-12-14T18:00:00.000Z",
    ...over,
  };
}

describe("ActionPlanUpdatesTimeline", () => {
  it("mostra vazio explicativo quando o plano nunca teve andamento", () => {
    render(<ActionPlanUpdatesTimeline updates={[]} />);

    expect(screen.getByText("Nenhum andamento registrado")).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });

  it("traduz o status cru do banco para o rótulo da tela", () => {
    render(<ActionPlanUpdatesTimeline updates={[andamento()]} />);

    expect(screen.getByText("Ação")).toBeInTheDocument();
    expect(screen.getByText("Concluída")).toBeInTheDocument();
  });

  it("registra o andamento escrito e limpa o campo", async () => {
    const enviar = vi.fn();
    render(<ActionPlanUpdatesTimeline updates={[]} canComment onAddComment={enviar} />);

    const campo = screen.getByLabelText("Andamento do plano");
    await userEvent.type(campo, "Reunião com o time");
    await userEvent.click(screen.getByRole("button", { name: /Registrar andamento/i }));

    expect(enviar).toHaveBeenCalledWith("Reunião com o time");
    expect(campo).toHaveValue("");
  });

  it("mantém o envio bloqueado com campo em branco", async () => {
    const enviar = vi.fn();
    render(<ActionPlanUpdatesTimeline updates={[]} canComment onAddComment={enviar} />);

    await userEvent.type(screen.getByLabelText("Andamento do plano"), "   ");

    expect(screen.getByRole("button", { name: /Registrar andamento/i })).toBeDisabled();
    expect(enviar).not.toHaveBeenCalled();
  });
});
