import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() }));
vi.mock("sonner", () => ({ toast, Toaster: () => null }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u1" } }) }));

const checkInSpy = vi.hoisted(() => vi.fn());
const checkOutSpy = vi.hoisted(() => vi.fn());
vi.mock("@/services/attendanceService", () => ({
  attendanceService: { checkIn: checkInSpy, checkOut: checkOutSpy, getSettings: vi.fn(), getToday: vi.fn(), getRecent: vi.fn(), getTeamToday: vi.fn() },
}));

import { useCheckIn, useCheckOut } from "@/hooks/useAttendance";

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}>{children}</QueryClientProvider>
);

beforeEach(() => vi.clearAllMocks());

describe("ponto diz o horario gravado e o que fazer", () => {
  it("entrada pontual mostra a hora do servidor, o XP e a sequência", async () => {
    checkInSpy.mockResolvedValue({
      record: { check_in: "2026-01-05T11:02:00.000Z" },
      isPunctual: true, lateMinutes: 0, xpEarned: 25, bonusXp: 5, comboMultiplier: 1.2, newStreak: 6,
    });
    const { result } = renderHook(() => useCheckIn(), { wrapper });
    await act(async () => { result.current.mutate(); });
    await waitFor(() => expect(toast.success).toHaveBeenCalled());
    const [titulo, opcoes] = toast.success.mock.calls[0];
    expect(titulo).toMatch(/entrada registrada às \d{2}:\d{2}/i);
    expect(titulo).toContain("+25 XP");
    expect(titulo).toContain("Sequência: 6 dias");
    expect(opcoes.duration).toBeGreaterThanOrEqual(5000);
  });

  it("entrada atrasada nao pune e confirma que o ponto foi gravado", async () => {
    checkInSpy.mockResolvedValue({
      record: { check_in: "2026-01-05T11:31:00.000Z" },
      isPunctual: false, lateMinutes: 29, xpEarned: 10, bonusXp: 0, comboMultiplier: 1, newStreak: 0,
    });
    const { result } = renderHook(() => useCheckIn(), { wrapper });
    await act(async () => { result.current.mutate(); });
    await waitFor(() => expect(toast.warning).toHaveBeenCalled());
    const [titulo] = toast.warning.mock.calls[0];
    expect(titulo).toContain("29 min");
    expect(titulo).toMatch(/ponto está gravado/i);
  });

  it("erro de rede diz que nada foi gravado e oferece tentar de novo", async () => {
    checkInSpy.mockRejectedValue(new Error("Failed to fetch"));
    const { result } = renderHook(() => useCheckIn(), { wrapper });
    await act(async () => { result.current.mutate(); });
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    const [titulo, opcoes] = toast.error.mock.calls[0];
    expect(titulo).toMatch(/não foi gravado/i);
    expect(opcoes.action.label).toBe("Tentar de novo");
    checkInSpy.mockClear();
    await act(async () => { opcoes.action.onClick(); });
    await waitFor(() => expect(checkInSpy).toHaveBeenCalledTimes(1));
  });

  it("saída mostra a hora de saida e as horas trabalhadas", async () => {
    checkOutSpy.mockResolvedValue({ check_in: "2026-01-05T11:02:00.000Z", check_out: "2026-01-05T20:31:00.000Z" });
    const { result } = renderHook(() => useCheckOut(), { wrapper });
    await act(async () => { result.current.mutate(); });
    await waitFor(() => expect(toast.success).toHaveBeenCalled());
    const [titulo, opcoes] = toast.success.mock.calls[0];
    expect(titulo).toMatch(/saída registrada às \d{2}:\d{2}/i);
    expect(opcoes.description).toContain("9h29");
  });
});
