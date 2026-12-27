import "@testing-library/jest-dom/vitest";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import Profile from "@/pages/Profile";

// Etapa 85: `profilesService.getById` engole o erro e devolve null, entao a
// consulta termina com sucesso e sem dado. A tela nao pode virar "0 XP".
const recarregar = vi.hoisted(() => vi.fn());

vi.mock("@/hooks/useProfiles", () => ({
  useCurrentProfile: () => ({ data: null, isLoading: false, isError: false, refetch: recarregar }),
  useUpdateProfile: () => ({ mutateAsync: vi.fn() }),
}));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u1" }, loading: false }) }));
vi.mock("@/hooks/useUserRank", () => ({ useUserRank: () => ({ data: null }) }));
vi.mock("@/hooks/useAvatar", () => ({ useAvatarConfig: () => ({ data: null }) }));
vi.mock("@/hooks/useSEO", () => ({ useSEO: () => ({ title: "t", description: "d" }) }));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => false }));
vi.mock("@/components/navigation", () => ({
  PageShell: ({ children }: { children: React.ReactNode }) => <main>{children}</main>,
}));

describe("etapa 85: perfil sem dados", () => {
  it("mostra o erro com nova tentativa em vez de zeros fabricados", () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <Profile />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(screen.getByText("Não foi possível carregar seu perfil")).toBeInTheDocument();
    expect(screen.queryByText("XP total")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /tentar/i }));
    expect(recarregar).toHaveBeenCalledTimes(1);
  });
});
