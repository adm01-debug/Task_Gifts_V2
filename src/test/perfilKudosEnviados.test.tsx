import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ProfileKudosSection } from "@/components/ProfileKudosSection";

/**
 * O perfil listava só os reconhecimentos recebidos. Quem enviava não tinha onde
 * ver o que mandou nem como corrigir um envio errado — `useKudosGiven` e
 * `useDeleteKudos` existiam sem consumidor e o card ficava pela metade.
 */
const enviados = [
  {
    id: "k-enviado-1",
    from_user_id: "eu",
    to_user_id: "bruno",
    badge_id: null,
    message: "Mão na roda no fechamento",
    is_public: true,
    created_at: new Date(2026, 0, 2, 10, 0, 0).toISOString(),
    from_profile: null,
    to_profile: null,
    badge: null,
  },
];

const deps = vi.hoisted(() => ({ mutate: vi.fn(), given: [] as unknown[] }));

vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "eu" } }) }));

vi.mock("@/hooks/useKudos", () => ({
  useKudosReceived: () => ({ data: [], isLoading: false }),
  useKudosGiven: () => ({ data: deps.given, isLoading: false }),
  useKudosBadges: () => ({ data: [] }),
  useKudosCount: () => ({ data: { received: 0, given: 1 } }),
  useDeleteKudos: () => ({ mutate: deps.mutate, isPending: false }),
}));

vi.mock("@/hooks/useProfiles", () => ({
  useProfiles: () => ({
    data: [
      { id: "eu", display_name: "Ana" },
      { id: "bruno", display_name: "Bruno" },
    ],
  }),
}));

describe("reconhecimentos enviados no perfil", () => {
  it("mostra quem recebeu e apaga o envio depois de confirmar", async () => {
    deps.given = enviados;
    deps.mutate.mockReset();

    render(<ProfileKudosSection userId="eu" />);

    fireEvent.click(screen.getByRole("tab", { name: "Enviados" }));

    expect(screen.getByText("Bruno")).toBeInTheDocument();
    expect(screen.getByText("Mão na roda no fechamento")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Excluir reconhecimento para Bruno/i }));

    const dialogo = await screen.findByRole("alertdialog");
    fireEvent.click(within(dialogo).getByRole("button", { name: "Excluir" }));

    await waitFor(() => expect(deps.mutate).toHaveBeenCalledWith("k-enviado-1", expect.anything()));
  });

  it("sem envios a aba explica o vazio em vez de repetir a mensagem de recebidos", async () => {
    deps.given = [];

    render(<ProfileKudosSection userId="eu" />);
    fireEvent.click(screen.getByRole("tab", { name: "Enviados" }));

    expect(screen.getByText(/ainda não enviou nenhum reconhecimento/i)).toBeInTheDocument();
  });
});
