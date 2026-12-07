import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ signOut: vi.fn(), user: { id: "u1" } }) }));
vi.mock("@/hooks/useTheme", () => ({ useTheme: () => ({ theme: "light", setTheme: vi.fn() }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/hooks/useRBAC", () => ({
  useRBAC: () => ({ isAdmin: true, isManager: true, hasAnyRole: () => true, hasRole: () => true }),
}));

import { CommandPalette } from "@/components/CommandPalette";
import { Dialog, DialogContent } from "@/components/ui/dialog";

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
});

const montar = (extra?: React.ReactNode) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={["/"]}>
        <CommandPalette />
        {extra}
      </MemoryRouter>
    </QueryClientProvider>,
  );

const ctrlK = () =>
  fireEvent.keyDown(document, { key: "k", ctrlKey: true });

/**
 * Anexo A17: Ctrl/Cmd+K abria o painel de comandos por cima do dialogo que a
 * pessoa estava usando, roubando o foco e o Esc daquele dialogo.
 */
describe("Ctrl+K respeita modal aberto (A17)", () => {
  it("abre o painel quando nada mais esta aberto", () => {
    montar();

    ctrlK();

    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("nao abre por cima de um dialogo aberto", () => {
    montar(
      <Dialog open>
        <DialogContent>Formulario</DialogContent>
      </Dialog>,
    );

    expect(document.querySelectorAll('[role="dialog"]')).toHaveLength(1);

    ctrlK();

    expect(document.querySelectorAll('[role="dialog"]')).toHaveLength(1);
    expect(screen.getByText("Formulario")).toBeInTheDocument();
  });

  it("fecha o painel normalmente quando ele e quem esta aberto", () => {
    montar();

    ctrlK();
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    ctrlK();
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
