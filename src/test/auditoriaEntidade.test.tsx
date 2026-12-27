import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";

const estado = vi.hoisted(() => ({
  chamadas: [] as Array<[string, string]>,
  eventos: [] as Array<Record<string, unknown>>,
  isError: false,
}));

vi.mock("@/hooks/useAudit", () => ({
  useAuditLogsByEntity: (entityType: string, entityId: string) => {
    estado.chamadas.push([entityType, entityId]);
    return { data: estado.eventos, isLoading: false, isError: estado.isError, refetch: vi.fn() };
  },
}));

import { AuditTable } from "@/components/audit/AuditTable";

const log = {
  id: "log-1",
  created_at: new Date("2026-03-10T12:00:00").toISOString(),
  user_id: "u-1",
  action: "quest_completed" as const,
  entity_type: "quest",
  entity_id: "q-99",
  metadata: null,
};

function renderizar() {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={cliente}>
      <MemoryRouter>
        <AuditTable logs={[log]} isLoading={false} getUserName={() => "Ana Lima"} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("Histórico da entidade na auditoria", () => {
  beforeEach(() => {
    estado.chamadas = [];
    estado.eventos = [];
    estado.isError = false;
  });

  it("abre o histórico completo da entidade clicada", async () => {
    estado.eventos = [
      { ...log, id: "log-1" },
      { ...log, id: "log-2", action: "quest_created", user_id: "u-2" },
    ];

    renderizar();
    await userEvent.setup().click(screen.getByRole("button", { name: /ver/i }));

    expect(estado.chamadas).toContainEqual(["quest", "q-99"]);
    expect(await screen.findByText(/Histórico da entidade/i)).toBeInTheDocument();
    const dialogo = within(screen.getByRole("dialog"));
    expect(dialogo.getByText("Missão Completa")).toBeInTheDocument();
    expect(dialogo.getByText("Missão criada")).toBeInTheDocument();
    expect(dialogo.getAllByText("Ana Lima").length).toBeGreaterThan(0);
  });

  it("sem outro evento, diz que não há mais nada para aquela entidade", async () => {
    renderizar();
    await userEvent.setup().click(screen.getByRole("button", { name: /ver/i }));

    expect(await screen.findByText(/Nenhum outro evento registrado para esta entidade/i)).toBeInTheDocument();
  });
});
