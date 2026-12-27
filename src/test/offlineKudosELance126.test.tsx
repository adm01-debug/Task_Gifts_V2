import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, renderHook, screen, fireEvent, waitFor, act } from "@testing-library/react";
import { onlineManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

vi.mock("@/components/ui/sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn(), promise: vi.fn() },
}));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u1" } }) }));
vi.mock("@/hooks/useProfiles", () => ({
  useProfiles: () => ({ data: [{ id: "u2", display_name: "Ana Costa" }] }),
}));
vi.mock("@/hooks/useKudos", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useKudosBadges: () => ({ data: [] }),
  useRecentKudos: () => ({ data: [], isLoading: false }),
}));

const giveSpy = vi.hoisted(() => vi.fn());
const bidSpy = vi.hoisted(() => vi.fn());
vi.mock("@/services/kudosService", () => ({
  kudosService: { giveKudos: giveSpy, deleteKudos: vi.fn() },
}));
vi.mock("@/services/auctionService", () => ({
  auctionService: { placeBid: bidSpy },
  auctionAdminService: {},
}));

import { useGiveKudos } from "@/hooks/useKudos";
import { usePlaceBid } from "@/hooks/useAuctions";
import { PeerRecognition } from "@/components/PeerRecognition";
import { AuctionCard } from "@/components/auction/AuctionCard";
import { BidDialog } from "@/components/auction/BidDialog";
import type { Auction } from "@/services/auctionService";

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
);

const conectar = (online: boolean) =>
  act(() => {
    Object.defineProperty(navigator, "onLine", { configurable: true, get: () => online });
    onlineManager.setOnline(online);
    window.dispatchEvent(new Event(online ? "online" : "offline"));
  });

const leilao = {
  id: "a1",
  title: "Fone",
  status: "active",
  ends_at: new Date(Date.now() + 3_600_000).toISOString(),
  starting_bid: 10,
  min_increment: 5,
  total_bids: 0,
} as unknown as Auction;

beforeEach(() => vi.clearAllMocks());
afterEach(() => {
  conectar(true);
});

type Envio = { mutate: (v: unknown) => void; isError: boolean; isPaused: boolean };

describe("etapa 126: offline não enfileira kudos nem lance", () => {
  it.each([
    ["kudos", () => useGiveKudos() as unknown as Envio, giveSpy, { to_user_id: "u2" }],
    ["lance", () => usePlaceBid() as unknown as Envio, bidSpy, { auctionId: "a1", amount: 10 }],
  ] as [string, () => Envio, typeof giveSpy, object][])("%s offline falha na hora e não é reenviado na reconexão", async (_nome, usar, servico, entrada) => {
    servico.mockRejectedValue(new TypeError("Failed to fetch"));
    conectar(false);
    const { result } = renderHook(usar, { wrapper });

    act(() => {
      result.current.mutate(entrada);
    });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.isPaused).toBe(false);

    conectar(true);
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(servico).toHaveBeenCalledTimes(1);
  });

  it("o botão de enviar kudos fica travado com a legenda Sem conexão", async () => {
    render(<PeerRecognition />, { wrapper });
    fireEvent.click(screen.getByText(/Dar kudos/i));
    fireEvent.click(await screen.findByText("Ana Costa"));
    fireEvent.change(screen.getByPlaceholderText("Mensagem..."), {
      target: { value: "Obrigado por salvar o lançamento do cliente!" },
    });
    expect(screen.getByRole("button", { name: /enviar kudos para ana costa/i })).toBeEnabled();

    conectar(false);
    expect(screen.getByRole("button", { name: "Sem conexão" })).toBeDisabled();
  });

  it("o cartão do leilão e a confirmação do lance ficam travados", () => {
    conectar(false);
    render(<AuctionCard auction={leilao} isWinner={false} onBid={vi.fn()} />, { wrapper });
    expect(screen.getByRole("button", { name: "Sem conexão" })).toBeDisabled();

    render(<BidDialog auction={leilao} minNextBid={10} open onOpenChange={vi.fn()} />, { wrapper });
    const botoes = screen.getAllByRole("button", { name: "Sem conexão", hidden: true });
    expect(botoes).toHaveLength(2);
    botoes.forEach((b) => expect(b).toBeDisabled());
  });
});
