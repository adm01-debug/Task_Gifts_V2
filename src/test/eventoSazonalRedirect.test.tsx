import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider, useLocation } from "react-router-dom";

const auth = { user: { id: "u1" } as { id: string } | null };
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: auth.user }) }));
vi.mock("@/hooks/useSeasonalEvents", () => ({
  useSeasonalEventDetail: () => ({ event: null, isLoading: false }),
  useClaimSeasonalReward: () => ({ mutateAsync: vi.fn() }),
}));
vi.mock("@/hooks/useHaptics", () => ({
  useHapticFeedback: () => ({ triggerHaptic: vi.fn(), buttonPress: vi.fn() }),
  triggerHaptic: vi.fn(),
}));
vi.mock("@/hooks/useSoundFeedback", () => ({ useSoundFeedback: () => ({ playSound: vi.fn() }) }));
vi.mock("@/contexts/BreadcrumbLabelContext", () => ({
  useBreadcrumbLabel: vi.fn(),
  useBreadcrumbLabels: () => ({}),
  BreadcrumbLabelProvider: ({ children }: { children: React.ReactNode }) => children,
}));

import SeasonalEventDetail from "@/pages/SeasonalEventDetail";

const Destino = () => {
  const local = useLocation();
  return <span data-testid="destino">{`${local.pathname}${local.search}`}</span>;
};

const montar = () => {
  return createMemoryRouter(
    [
      { path: "/eventos/:eventId", element: <SeasonalEventDetail /> },
      { path: "/auth", element: <Destino /> },
      { path: "/conquistas", element: <Destino /> },
    ],
    { initialEntries: ["/eventos/42"] },
  );
};

describe("Detalhe de evento sazonal (etapa 28)", () => {
  beforeEach(() => {
    auth.user = { id: "u1" };
    vi.restoreAllMocks();
  });

  it("sem sessão redireciona para /auth lembrando o evento (replace)", async () => {
    auth.user = null;
    const roteador = montar();
    const avisos: string[] = [];
    const consoleError = vi.spyOn(console, "error").mockImplementation((...args) => {
      avisos.push(String(args[0]));
    });
    render(<RouterProvider router={roteador} />);
    await screen.findByTestId("destino");
    expect(screen.getByTestId("destino").textContent).toBe("/auth?redirect=%2Feventos%2F42");
    expect(roteador.state.historyAction).toBe("REPLACE");
    const sobreRender = avisos.filter((a) => a.includes("Cannot update a component") || a.includes("during render"));
    expect(sobreRender).toEqual([]);
    consoleError.mockRestore();
  });

  it("evento inexistente oferece Voltar seguro para Conquistas", async () => {
    const roteador = montar();
    render(<RouterProvider router={roteador} />);
    expect(await screen.findByText(/Evento encerrado ou indispon.vel/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Ver eventos/ })).toHaveAttribute("href", "/conquistas");
    expect(screen.getByRole("link", { name: /Conquistas/ })).toHaveAttribute("href", "/conquistas");
    expect(await screen.findByText(/Evento encerrado ou indispon.vel/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Ver eventos/ })).toHaveAttribute("href", "/conquistas");
  });
});