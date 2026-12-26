import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";

const estado = vi.hoisted(() => ({ offline: false, checkIn: vi.fn(), checkOut: vi.fn() }));

vi.mock("@/hooks/useOnlineStatus", () => ({
  useOnlineStatus: () => ({ isOnline: !estado.offline, isOffline: estado.offline, wasOffline: false, resetWasOffline: vi.fn() }),
}));

vi.mock("@/hooks/useAttendance", () => ({
  useUserStreak: () => ({ data: 6, isLoading: false }),
  useTodayAttendance: () => ({ data: null, isLoading: false }),
  useRecentAttendance: () => ({ data: [], isLoading: false }),
  useAttendanceSettings: () => ({ data: { work_start_time: "09:00", tolerance_minutes: 10 }, isLoading: false }),
  useTeamAttendance: () => ({ data: { records: [], punctualRate: 0, totalCheckins: 0 }, isLoading: false }),
  useCheckIn: () => ({ mutate: estado.checkIn, isPending: false }),
  useCheckOut: () => ({ mutate: estado.checkOut, isPending: false }),
}));

vi.mock("@/hooks/useRBAC", () => ({ useRBAC: () => ({ isAdmin: false, isManager: false, roles: [], permissions: [], hasRole: () => false, hasAnyRole: () => false, hasAllRoles: () => false, hasPermission: () => false, hasAnyPermission: () => false, hasAllPermissions: () => false, hasMinLevel: () => false, canAccess: () => false }) }));
vi.mock("@/hooks/useSEO", () => ({ useSEO: () => ({}) }));
vi.mock("@/components/SEOHead", () => ({ SEOHead: () => null }));
vi.mock("@/components/PageWrapper", () => ({ PageWrapper: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock("@/components/AttendanceCalendar", () => ({ AttendanceCalendar: () => null }));
vi.mock("@/components/attendance/AttendanceCharts", () => ({ AttendanceCharts: () => null }));
vi.mock("@/components/ui/skeleton", () => ({ Skeleton: () => null }));
vi.mock("@/components/OfflineIndicator", () => ({ OfflineIndicator: () => null }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() }, Toaster: () => null }));

import Attendance from "@/pages/Attendance";
import { AccessibilityProvider } from "@/components/accessibility";

const montar = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <AccessibilityProvider>
          <Attendance />
        </AccessibilityProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );

describe("ponto avisa que está offline em vez de falhar em silêncio (etapa 163)", () => {
  beforeEach(() => {
    estado.offline = false;
    estado.checkIn.mockClear();
    estado.checkOut.mockClear();
  });

  it("offline: botão do ponto fica travado, diz o motivo e não tenta gravar", () => {
    estado.offline = true;
    montar();

    const checkIn = screen.getByRole("button", { name: /Sem conexão \(entrada\)/i });
    const checkOut = screen.getByRole("button", { name: /Sem conexão \(saída\)/i });
    expect(checkIn).toBeDisabled();
    expect(checkOut).toBeDisabled();
    expect(screen.getByText(/o ponto não pode ser registrado agora/i)).toBeInTheDocument();
    expect(checkIn).toHaveAttribute("aria-describedby");
    expect(checkIn).toHaveAttribute("title", expect.stringMatching(/sem conexão/i));

    fireEvent.click(checkIn);
    expect(estado.checkIn).not.toHaveBeenCalled();
  });

  it("com conexão o botão volta ao normal e grava", () => {
    montar();

    const checkIn = screen.getByRole("button", { name: /^Registrar entrada$/i });
    expect(checkIn).toBeEnabled();
    expect(screen.queryByText(/o ponto não pode ser registrado agora/i)).toBeNull();
    fireEvent.click(checkIn);
    expect(estado.checkIn).toHaveBeenCalledTimes(1);
  });
});
