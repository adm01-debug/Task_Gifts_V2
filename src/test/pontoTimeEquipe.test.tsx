import { render, screen, fireEvent } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";

/**
 * `useTeamAttendance` tinha a query pronta e nenhum consumidor: um gestor nao
 * conseguia ver quem do time havia registrado o ponto no dia.
 */
const papel = vi.hoisted(() => ({ isAdmin: false, isManager: false }));
const consulta = vi.hoisted(() => ({
  data: {
    records: [
      {
        id: "a1",
        user_id: "u1",
        check_in: "2026-01-05T12:05:00.000Z",
        check_out: null,
        is_punctual: true,
        late_minutes: 0,
        notes: null,
        created_at: "2026-01-05T12:05:00.000Z",
        profile: { display_name: "Carla", avatar_url: null },
      },
      {
        id: "a2",
        user_id: "u2",
        check_in: "2026-01-05T12:40:00.000Z",
        check_out: null,
        is_punctual: false,
        late_minutes: 12,
        notes: null,
        created_at: "2026-01-05T12:40:00.000Z",
        profile: { display_name: "Diego", avatar_url: null },
      },
    ],
    punctualRate: 50,
    totalCheckins: 2,
  },
  isLoading: false,
  isError: false,
  isFetching: false,
  refetch: vi.fn(),
}));

vi.mock("@/hooks/useRBAC", () => ({
  useRBAC: () => ({ ...papel, isLoading: false }),
}));

vi.mock("@/hooks/useAttendance", () => ({
  useTeamAttendance: () => consulta,
}));

import { TeamAttendanceCard } from "@/components/attendance/TeamAttendanceCard";

function montar(ui: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

describe("ponto do time", () => {
  it("gestor ve quem registrou, atraso e taxa de pontualidade", () => {
    papel.isManager = true;
    papel.isAdmin = false;
    montar(<TeamAttendanceCard />);

    expect(screen.getByText("Carla")).toBeInTheDocument();
    expect(screen.getByText("Diego")).toBeInTheDocument();
    expect(screen.getByText("2 check-ins · 50% pontuais")).toBeInTheDocument();
    expect(screen.getByText("12min de atraso")).toBeInTheDocument();
  });

  it("colaborador comum nao ve o bloco do time", () => {
    papel.isManager = false;
    papel.isAdmin = false;
    montar(<TeamAttendanceCard />);

    expect(screen.queryByText("Ponto do time")).not.toBeInTheDocument();
  });

  it("dia sem registro explica o vazio", () => {
    papel.isAdmin = true;
    consulta.data = { records: [], punctualRate: 0, totalCheckins: 0 };
    montar(<TeamAttendanceCard />);

    expect(screen.getByText("Ninguém registrou ponto neste dia.")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Dia do ponto do time"), { target: { value: "2026-01-03" } });
    expect(screen.getByText("Ninguém registrou ponto neste dia.")).toBeInTheDocument();
  });
});
