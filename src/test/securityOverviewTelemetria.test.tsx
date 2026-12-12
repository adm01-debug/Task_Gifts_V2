import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { SecurityOverviewTab } from "@/components/security/SecurityOverviewTab";

const props = {
  securityScore: 42,
  is2FAEnabled: false,
  is2FALoading: false,
  hasPasskeys: false,
  devices: [],
  devicesLoading: false,
  deviceAlerts: [],
  setActiveTab: vi.fn(),
};

describe("SecurityOverviewTab — telemetria indisponível", () => {
  it("mostra 'Indisponível' em vez de 0 quando a RPC de estatísticas falha", () => {
    render(<SecurityOverviewTab {...props} stats={undefined} statsLoading={false} statsError />);

    expect(screen.getAllByText("Indisponível").length).toBe(2);
    expect(screen.queryByText("0 online")).not.toBeInTheDocument();
    expect(screen.queryByText("Nenhum pendente")).not.toBeInTheDocument();
    expect(screen.getAllByText("—").length).toBe(5);
  });

  it("continua mostrando zero real quando a consulta respondeu", () => {
    render(
      <SecurityOverviewTab
        {...props}
        stats={{ active_sessions: 0, unresolved_alerts: 0, failed_logins: 0, rate_limit_violations: 0, blocked_ips: 0 }}
        statsLoading={false}
      />,
    );

    expect(screen.getByText("0 online")).toBeInTheDocument();
    expect(screen.getByText("Nenhum pendente")).toBeInTheDocument();
    expect(screen.queryByText("—")).not.toBeInTheDocument();
  });
});