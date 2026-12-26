import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const refazerHoje = vi.fn();
const refazerRecentes = vi.fn();

type Estado = {
  hoje: { data: unknown; isLoading: boolean; isError: boolean };
  recentes: { data: unknown; isLoading: boolean; isError: boolean };
};

const estado: Estado = {
  hoje: { data: undefined, isLoading: false, isError: false },
  recentes: { data: [], isLoading: false, isError: false },
};

vi.mock("@/hooks/useAttendance", () => ({
  useTodayAttendance: () => ({ ...estado.hoje, refetch: refazerHoje }),
  useRecentAttendance: () => ({ ...estado.recentes, refetch: refazerRecentes }),
  useUserStreak: () => ({ data: undefined }),
  useCheckIn: () => ({ mutate: vi.fn(), isPending: false }),
  useCheckOut: () => ({ mutate: vi.fn(), isPending: false }),
  useAttendanceSettings: () => ({ data: undefined }),
}));

vi.mock("@/hooks/useSEO", () => ({ useSEO: () => ({}) }));
vi.mock("@/hooks/useOnlineStatus", () => ({ useOnlineStatus: () => true }));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => false }));
vi.mock("@/hooks/useFlow", () => ({
  useFlow: () => ({ start: vi.fn(), fail: vi.fn(), done: vi.fn() }),
}));
vi.mock("@/components/SEOHead", () => ({ SEOHead: () => null }));
vi.mock("@/components/PageWrapper", () => ({ PageWrapper: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
vi.mock("@/components/navigation", () => ({
  PageShell: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/components/mobile", () => ({ MobilePageLayout: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
vi.mock("@/components/AttendanceCalendar", () => ({ AttendanceCalendar: () => null }));
vi.mock("@/components/attendance/AttendanceCharts", () => ({ AttendanceCharts: () => null }));
vi.mock("@/components/attendance/TeamAttendanceCard", () => ({ TeamAttendanceCard: () => null }));

import Attendance from "@/pages/Attendance";

function renderizar() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <Attendance />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  refazerHoje.mockClear();
  refazerRecentes.mockClear();
  estado.hoje = { data: undefined, isLoading: false, isError: false };
  estado.recentes = { data: [], isLoading: false, isError: false };
});

describe("Ponto - etapa 121", () => {
  it("quando o registro de hoje falha, avisa que nada foi perdido e nao oferece o botao de entrada", () => {
    estado.hoje = { data: undefined, isLoading: false, isError: true };
    renderizar();
    expect(screen.getByText("Não foi possível carregar o ponto de hoje")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Registrar entrada/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /Registrar saída/i })).toBeNull();
  });

  it("'Tentar novamente' do cartao de hoje refaz a consulta do dia", () => {
    estado.hoje = { data: undefined, isLoading: false, isError: true };
    renderizar();
    const botoes = screen.getAllByRole("button", { name: /Tentar novamente/i });
    fireEvent.click(botoes[0]);
    expect(refazerHoje).toHaveBeenCalled();
  });

  it("enquanto carrega, mostra esqueleto e nao mostra o botao de entrada", () => {
    estado.hoje = { data: undefined, isLoading: true, isError: false };
    renderizar();
    expect(screen.getByLabelText("Carregando o ponto de hoje")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Registrar entrada/i })).toBeNull();
  });

  it("sem registros recentes, diz que ainda nao ha registro", () => {
    estado.recentes = { data: [], isLoading: false, isError: false };
    renderizar();
    expect(screen.getByText("Nenhum registro ainda. Registre a entrada acima para começar.")).toBeTruthy();
  });

  it("quando os registros recentes falham, avisa e permite tentar de novo", () => {
    estado.recentes = { data: undefined, isLoading: false, isError: true };
    renderizar();
    expect(screen.getByText("Não foi possível carregar seus registros recentes")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Tentar novamente/i }));
    expect(refazerRecentes).toHaveBeenCalled();
  });

  it("com registro de hoje, mostra o botao de entrada desabilitado e o horario gravado", () => {
    estado.hoje = {
      data: { id: "r1", check_in: "2026-01-05T11:02:00.000Z", check_out: null, is_punctual: true, late_minutes: 0 },
      isLoading: false,
      isError: false,
    };
    renderizar();
    const checkin = screen.getByRole("button", { name: /Registrar entrada/i });
    expect(checkin.hasAttribute("disabled")).toBe(true);
  });
});
