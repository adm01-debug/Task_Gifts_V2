import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const estado = vi.hoisted(() => ({
  logs: [] as Array<Record<string, unknown>>,
  isAdmin: false,
  chamadas: [] as Array<[string, number]>,
  navegar: vi.fn(),
}));

vi.mock("react-router-dom", async () => {
  const real = await vi.importActual<typeof import("react-router-dom")>("react-router-dom");
  return { ...real, useNavigate: () => estado.navegar };
});

vi.mock("@/hooks/useAudit", () => ({
  useAuditLogsByUser: (userId: string, limit: number) => {
    estado.chamadas.push([userId, limit]);
    return { data: estado.logs, isLoading: false };
  },
  useRecentAuditLogs: () => ({ data: [], isLoading: false }),
}));

vi.mock("@/hooks/useRBAC", () => ({
  useRBAC: () => ({ isAdmin: estado.isAdmin, isManager: false, hasAnyRole: () => false }),
}));

import { ProfileActivityTimeline } from "@/components/profile/ProfileActivityTimeline";

function renderizar(userId = "u-1") {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={cliente}>
      <MemoryRouter>
        <ProfileActivityTimeline userId={userId} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("Atividade recente do perfil", () => {
  beforeEach(() => {
    estado.logs = [];
    estado.isAdmin = false;
    estado.chamadas = [];
    estado.navegar.mockClear();
  });

  it("pede ao servidor os eventos do próprio usuário em vez de filtrar o feed global", () => {
    estado.logs = [
      { id: "l-1", user_id: "u-1", action: "xp_gained", entity_type: "profile", created_at: new Date().toISOString(), metadata: { xp_amount: 30 }, new_data: null },
      { id: "l-2", user_id: "u-1", action: "kudos_received", entity_type: "kudos", created_at: new Date().toISOString(), metadata: null, new_data: null },
    ];

    renderizar("u-1");

    expect(estado.chamadas[0]).toEqual(["u-1", 20]);
    expect(screen.getByText("Energia sincronizada")).toBeInTheDocument();
    expect(screen.getByText(/Elogio tático recebido/)).toBeInTheDocument();
    expect(screen.getByText("+30 XP")).toBeInTheDocument();
  });

  it("administrador abre a auditoria já filtrada pelo usuário; demais não veem o atalho", async () => {
    estado.logs = [
      { id: "l-1", user_id: "u-1", action: "xp_gained", entity_type: "profile", created_at: new Date().toISOString(), metadata: null, new_data: null },
    ];
    estado.isAdmin = false;
    const { unmount } = renderizar("u-1");
    expect(screen.queryByRole("button", { name: /expandir log completo/i })).toBeNull();
    unmount();

    estado.isAdmin = true;
    renderizar("u-1");
    await userEvent.setup().click(screen.getByRole("button", { name: /expandir log completo/i }));
    expect(estado.navegar).toHaveBeenCalledWith("/audit?usuario=u-1");
  });
});
