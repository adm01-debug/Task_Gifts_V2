import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const refazer = vi.fn();
const estado = { erro: true };

vi.mock("@/hooks/useHaptics", () => ({
  useHaptics: () => ({ trigger: vi.fn() }),
  useHapticFeedback: () => ({ triggerHaptic: vi.fn() }),
  triggerHaptic: vi.fn(),
}));
vi.mock("@/components/navigation/PageShell", () => ({
  PageShell: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/components/navigation/PageContainer", () => ({
  PageContainer: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/components/SEOHead", () => ({ SEOHead: () => null }));
vi.mock("@/hooks/useSEO", () => ({ useSEO: () => ({}) }));
vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ user: { id: "u1", email: "x@y.z" }, loading: false }),
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

vi.mock("@/hooks/useDuels", () => ({
  useUserDuels: () => ({ data: undefined, isLoading: false, isError: estado.erro, refetch: refazer }),
  useAcceptDuel: () => ({ mutate: vi.fn(), isPending: false }),
  useDeclineDuel: () => ({ mutate: vi.fn(), isPending: false }),
  useCancelDuel: () => ({ mutate: vi.fn(), isPending: false }),
  useCompleteDuel: () => ({ mutate: vi.fn(), isPending: false }),
  useSettleDueDuels: () => ({ mutate: vi.fn() }),
}));
vi.mock("@/hooks/useProfiles", () => ({
  useCurrentProfile: () => ({ data: null }),
}));

import Duels from "@/pages/Duels";

function montar(ui: React.ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <MemoryRouter>
      <QueryClientProvider client={qc}>{ui}</QueryClientProvider>
    </MemoryRouter>,
  );
}

describe("etapa 123 — jogos mostram erro em vez de parecer vazios", () => {
  beforeEach(() => {
    refazer.mockClear();
  });

  it("duelos: erro aparece com aviso e o vazio não é exibido", async () => {
    estado.erro = true;
    montar(<Duels />);
    expect(await screen.findByText("Não foi possível carregar os duelos")).toBeInTheDocument();
    expect(screen.queryByText("Nenhum duelo ativo")).not.toBeInTheDocument();
  });

  it("duelos: tentar novamente chama o refetch", async () => {
    estado.erro = true;
    montar(<Duels />);
    const botao = await screen.findByRole("button", { name: /tentar novamente/i });
    fireEvent.click(botao);
    expect(refazer).toHaveBeenCalled();
  });

  it("duelos: sem erro o aviso não aparece", async () => {
    estado.erro = false;
    montar(<Duels />);
    expect(screen.queryByText("Não foi possível carregar os duelos")).not.toBeInTheDocument();
  });
});
