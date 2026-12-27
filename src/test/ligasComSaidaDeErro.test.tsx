import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AccessibilityProvider } from "@/components/accessibility/AccessibilityProvider";
import Leagues from "@/pages/Leagues";

const refetch = vi.hoisted(() => vi.fn());

vi.mock("@/hooks/useLeagues", () => ({
  useLeagues: () => ({
    leagues: [],
    myLeague: null,
    leaderboard: [],
    history: [],
    isLoading: false,
    error: new Error("Sem conexão com o servidor"),
    refetch,
    createLeague: vi.fn(),
    updateLeague: vi.fn(),
    deleteLeague: vi.fn(),
    isCreating: false,
    isUpdating: false,
    isDeleting: false,
  }),
}));

describe("ligas quando a consulta falha", () => {
  it("mostra o motivo e oferece Tentar novamente", () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <AccessibilityProvider>
          <MemoryRouter>
            <Leagues />
          </MemoryRouter>
        </AccessibilityProvider>
      </QueryClientProvider>,
    );

    expect(screen.getByText(/Não foi possível carregar as ligas/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Tentar novamente/i }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });
});
