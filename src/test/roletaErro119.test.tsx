/**
 * Etapa 119 do PLANO-150: falha ao consultar a roleta não pode ser lida como
 * "giro de hoje já utilizado" — sem status, o giro continua valendo.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const estado = {
  prizesError: false,
  statusError: false,
  canSpin: false,
  prizes: [] as { id: string; name: string }[],
};
const refetchPrizes = vi.fn();
const refetchStatus = vi.fn();

vi.mock("@/components/navigation", () => ({ PageShell: ({ children }: any) => <div>{children}</div> }));
vi.mock("@/components/SEOHead", () => ({ SEOHead: () => null }));
vi.mock("@/components/SectionErrorBoundary", () => ({
  SectionErrorBoundary: ({ children }: any) => <div>{children}</div>,
}));
vi.mock("@/components/luckywheel", () => ({
  LuckyWheel: () => <div>roleta</div>,
  LuckyWheelHistory: () => <div>historico</div>,
}));
vi.mock("@/hooks/useHaptics", () => ({
  useHaptics: () => ({ trigger: vi.fn() }),
  useHapticFeedback: () => ({ triggerHaptic: vi.fn() }),
  triggerHaptic: vi.fn(),
}));
vi.mock("@/hooks/useRBAC", () => ({ useRBAC: () => ({ hasRole: () => false }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/hooks/useLuckyWheel", () => ({
  useLuckyWheelPrizes: () => ({
    data: estado.prizes,
    isLoading: false,
    isError: estado.prizesError,
    refetch: refetchPrizes,
  }),
  useLuckyWheelStatus: () => ({
    data: estado.statusError ? undefined : { can_spin: estado.canSpin },
    isLoading: false,
    isError: estado.statusError,
    refetch: refetchStatus,
  }),
  useSpinLuckyWheel: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useLuckyWheelHistory: () => ({ data: [], isLoading: false }),
}));

import LuckyWheelPage from "@/pages/LuckyWheelPage";

function montar() {
  const c = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={c}>
      <MemoryRouter>
        <LuckyWheelPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  estado.prizesError = false;
  estado.statusError = false;
  estado.canSpin = false;
  refetchPrizes.mockClear();
  refetchStatus.mockClear();
});

describe("etapa 119 · roleta que falhou ao carregar", () => {
  it("sem erro e sem giro disponível mostra 'Giro de hoje já utilizado'", () => {
    montar();
    expect(screen.getByText("Giro de hoje já utilizado")).toBeTruthy();
    expect(screen.queryByText("Não foi possível carregar a roleta")).toBeNull();
  });

  it("status com erro mostra o aviso e não diz que o giro acabou", () => {
    estado.statusError = true;
    montar();
    expect(screen.getByText("Não foi possível carregar a roleta")).toBeTruthy();
    expect(screen.getByText("Seu giro de hoje continua valendo.")).toBeTruthy();
    expect(screen.queryByText("Giro de hoje já utilizado")).toBeNull();
    expect(screen.queryByText("roleta")).toBeNull();
  });

  it("prêmios com erro também avisam", () => {
    estado.prizesError = true;
    montar();
    expect(screen.getByText("Não foi possível carregar a roleta")).toBeTruthy();
    expect(screen.queryByText("Giro de hoje já utilizado")).toBeNull();
  });

  it("'Tentar novamente' refaz as duas consultas", () => {
    estado.prizesError = true;
    montar();
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(refetchPrizes).toHaveBeenCalled();
    expect(refetchStatus).toHaveBeenCalled();
  });
});
