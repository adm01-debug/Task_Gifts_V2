import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const toast = vi.hoisted(() => ({
  success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn(), promise: vi.fn(), __esModule: true,
}));
vi.mock("@/components/ui/sonner", () => ({ toast }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u1" } }) }));
vi.mock("@/hooks/useProfiles", () => ({
  useProfiles: () => ({ data: [{ id: "u1", display_name: "Eu" }, { id: "u2", display_name: "Ana Costa" }] }),
}));
vi.mock("@/hooks/useKudos", async (importOriginal) => ({ ...(await importOriginal<object>()), useKudosBadges: () => ({ data: [] }), useRecentKudos: () => ({ data: [], isLoading: false }) }));

const giveSpy = vi.hoisted(() => vi.fn());
const deleteSpy = vi.hoisted(() => vi.fn());
vi.mock("@/services/kudosService", () => ({
  kudosService: { giveKudos: giveSpy, deleteKudos: deleteSpy, getBadges: vi.fn(), getRecent: vi.fn() },
}));

import { PeerRecognition } from "@/components/PeerRecognition";
import type { ReactNode } from "react";

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
);

beforeEach(() => vi.clearAllMocks());

describe("kudos: destinatario antes do envio", () => {
  it("botao diz o nome do colega, trava durante o envio e o aviso usa o XP da API", async () => {
    let liberar: (v: unknown) => void = () => {};
    giveSpy.mockImplementation(() => new Promise((res) => { liberar = res; }));
    render(<PeerRecognition />, { wrapper });

    fireEvent.click(screen.getByText(/Dar kudos/i));
    const alvo = await screen.findByText("Ana Costa");
    fireEvent.click(alvo);
    expect(screen.getByRole("button", { name: /enviar kudos para ana costa \(visível no feed\)/i })).toBeDisabled();

    fireEvent.change(screen.getByPlaceholderText("Mensagem..."), { target: { value: "Obrigado por salvar o lancamento do cliente!" } });
    const enviar = screen.getByRole("button", { name: /enviar kudos para ana costa \(visível no feed\)/i });
    expect(enviar).toBeEnabled();
    await act(async () => { fireEvent.click(enviar); });

    expect(await screen.findByRole("button", { name: /enviando…/i })).toBeDisabled();
    expect(giveSpy).toHaveBeenCalledWith(expect.objectContaining({ to_user_id: "u2", toName: "Ana Costa", is_public: true }));

    await act(async () => {
      liberar({ kudos: { id: "k1" }, xpCreditado: 40, xpRepetido: false });
    });

    await waitFor(() => expect(toast.success).toHaveBeenCalled());
    const [titulo, opcoes] = toast.success.mock.calls[0];
    expect(titulo).toContain("Ana Costa");
    expect(opcoes.description).toContain("+40 XP");
    expect(opcoes.duration).toBeGreaterThanOrEqual(8000);
    expect(opcoes.action.label).toBe("Desfazer");

    deleteSpy.mockResolvedValue(undefined);
    act(() => { opcoes.action.onClick(); });
    await waitFor(() => expect(deleteSpy).toHaveBeenCalledWith("k1"));
  });

  it("duplo toque no botao dispara uma unica chamada", async () => {
    giveSpy.mockImplementation(() => new Promise(() => {}));
    render(<PeerRecognition />, { wrapper });
    fireEvent.click(screen.getByText(/Dar kudos/i));
    fireEvent.click(await screen.findByText("Ana Costa"));
    fireEvent.change(screen.getByPlaceholderText("Mensagem..."), { target: { value: "Valeu pelo apoio no fechamento do mes!" } });
    const enviar = screen.getByRole("button", { name: /enviar kudos para ana costa/i });
    act(() => {
      enviar.click();
      enviar.click();
    });
    await waitFor(() => expect(giveSpy).toHaveBeenCalledTimes(1));
  });
});
