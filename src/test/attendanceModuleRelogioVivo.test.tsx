import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, act } from "@testing-library/react";
import { AttendanceModule } from "@/components/AttendanceModule";

/**
 * Regressao: AttendanceModule.tsx calculava `now = new Date()` uma unica vez
 * no corpo do componente (sem setInterval), entao o relogio exibido na tela
 * congelava no horario do primeiro render e nunca avancava. Corrigido com
 * useState + setInterval(1s). Este teste usa fake timers e fixa o relogio do
 * sistema para confirmar que o texto exibido muda apos o tempo avancar.
 */
vi.mock("@/hooks/useAttendance", () => ({
  useAttendanceSettings: () => ({ data: { work_start_time: "08:00:00", work_end_time: "18:00:00", tolerance_minutes: 10 }, isLoading: false }),
  useUserStreak: () => ({ data: { current_streak: 0, longest_streak: 0 }, isLoading: false }),
  useTodayAttendance: () => ({ data: null, isLoading: false }),
  useRecentAttendance: () => ({ data: [], isLoading: false }),
  useCheckIn: () => ({ mutate: vi.fn(), isPending: false }),
  useCheckOut: () => ({ mutate: vi.fn(), isPending: false }),
  useStreakLeaderboard: () => ({ data: [], isLoading: false }),
}));

vi.mock("@/hooks/useProfiles", () => ({
  useProfiles: () => ({ data: [], isLoading: false }),
}));

describe("AttendanceModule - relogio ao vivo", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-05T10:00:00"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("atualiza o horario exibido conforme o tempo avanca, sem precisar de novo render externo", () => {
    render(<AttendanceModule />);

    expect(screen.getByText("10:00")).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(60_000);
    });

    expect(screen.getByText("10:01")).toBeInTheDocument();
  });
});