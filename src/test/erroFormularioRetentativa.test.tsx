import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { toastError, darKudos, criarLeilao, useAuthFake } = vi.hoisted(() => ({
  toastError: vi.fn(),
  darKudos: vi.fn(),
  criarLeilao: vi.fn(),
  useAuthFake: vi.fn(() => ({ user: { id: "u1" }, signUp: vi.fn(), signIn: vi.fn() })),
}));

vi.mock("@/components/ui/sonner", () => ({ toast: { error: toastError, success: vi.fn() } }));
vi.mock("sonner", () => ({ toast: { error: toastError, success: vi.fn() } }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => useAuthFake() }));
vi.mock("@/services/kudosService", () => ({
  kudosService: { giveKudos: (...args: unknown[]) => darKudos(...args) },
}));
vi.mock("@/hooks/useAuctions", () => ({
  useAuctions: () => ({ data: [] }),
  useCreateAuction: () => ({ mutateAsync: criarLeilao, isPending: false }),
}));

import { useGiveKudos } from "@/hooks/useKudos";
import { AuctionAdminForm } from "@/components/auction/AuctionAdminForm";

function comCliente(node: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(<QueryClientProvider client={client}>{node}</QueryClientProvider>);
}

describe("erro de formulário fica visível e permite nova tentativa", () => {
  beforeEach(() => {
    toastError.mockReset();
    darKudos.mockReset();
    criarLeilao.mockReset();
  });

  it("falha ao enviar kudos mostra aviso persistente com ação de tentar de novo", async () => {
    darKudos.mockRejectedValueOnce(new Error("Sem conexão"));
    const tentar = vi.fn();
    const { result } = renderHook(() => useGiveKudos({ onReenviar: tentar }), {
      wrapper: ({ children }) => (
        <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
      ),
    });

    await act(async () => {
      await result.current.mutateAsync({ from_user_id: "u1", to_user_id: "u2", message: "Valeu!" } as never).catch(() => {});
    });

    const [, opcoes] = toastError.mock.calls[0];
    expect(toastError.mock.calls[0][0]).toMatch(/não enviamos seu reconhecimento/i);
    expect(opcoes.duration).toBe(Number.POSITIVE_INFINITY);
    expect(opcoes.description).toMatch(/seu texto foi mantido/i);
    expect(opcoes.action.label).toMatch(/tentar de novo/i);
    opcoes.action.onClick();
    expect(tentar).toHaveBeenCalledTimes(1);
  });

  it("falha ao criar leilão mostra o erro na tela, mantém o que foi digitado e reenvia", async () => {
    criarLeilao.mockRejectedValue(new Error("Lance inicial abaixo do mínimo"));
    comCliente(<AuctionAdminForm rewards={[]} />);

    fireEvent.change(screen.getByLabelText(/título/i), { target: { value: "Fone Premium" } });
    fireEvent.click(screen.getByRole("button", { name: /criar rascunho/i }));

    const aviso = await screen.findByRole("alert");
    expect(aviso).toHaveTextContent(/lance inicial abaixo do mínimo/i);
    expect(aviso).toHaveTextContent(/mantidos/i);
    expect(screen.getByLabelText(/título/i)).toHaveValue("Fone Premium");

    criarLeilao.mockResolvedValueOnce({ id: "a1" });
    fireEvent.click(screen.getByRole("button", { name: /tentar de novo/i }));
    await waitFor(() => expect(criarLeilao).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByText(/lance inicial abaixo do mínimo/i)).not.toBeInTheDocument());
  });
});
