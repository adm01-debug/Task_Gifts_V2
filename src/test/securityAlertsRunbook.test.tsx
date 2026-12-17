import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";

const db = vi.hoisted(() => ({ alerts: [] as Array<Record<string, unknown>> }));

vi.mock("@/integrations/supabase/client", () => {
  const resultado = (data: unknown[]) => {
    const promessa = Promise.resolve({ data, error: null });
    return Object.assign(promessa, { eq: () => promessa });
  };
  return {
    supabase: {
      from: () => ({
        select: () => ({ order: () => ({ limit: () => resultado(db.alerts) }) }),
        update: () => ({ eq: () => Promise.resolve({ error: null }) }),
      }),
      rpc: () => Promise.resolve({ data: null, error: null }),
      channel: () => ({ on: () => ({ subscribe: () => ({}) }) }),
      removeChannel: () => undefined,
    },
  };
});

import { SecurityAlertsPanel } from "@/components/security/SecurityAlertsPanel";
import { AccessibilityProvider } from "@/components/accessibility/AccessibilityProvider";
import Runbook from "@/pages/Runbook";
import { buildPayoutReport, type PayoutSpin } from "@/lib/luckyWheelPayout";
import { decidePayoutAlerts } from "@/lib/luckyWheelPayoutAlerts";
import { alertTypeToRunbookSlug, getRunbook } from "@/lib/runbooks";
import type { OddsPrize } from "@/lib/luckyWheelOdds";

function cliente() {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } });
}

function comProviders(ui: React.ReactNode, rota = "/security") {
  return render(
    <QueryClientProvider client={cliente()}>
      <MemoryRouter initialEntries={[rota]}>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

const premios: OddsPrize[] = [
  { id: "a", label: "10 moedas", prize_type: "coins", amount: 10, weight: 50, rarity: "comum", is_active: true },
  { id: "b", label: "50 moedas", prize_type: "coins", amount: 50, weight: 50, rarity: "raro", is_active: true },
];

function giro(id: string, userId: string, prizeId: string | null, label: string, amount: number): PayoutSpin {
  return {
    id,
    user_id: userId,
    prize_id: prizeId,
    prize_label: label,
    prize_type: "coins",
    amount,
    spin_date: "2026-12-10",
    created_at: "2026-12-10T12:00:00.000Z",
  };
}

/** 61 giros no premio A, um usuario repetido e um giro sem premio identificado. */
function cenarioCompleto(): PayoutSpin[] {
  const spins: PayoutSpin[] = [];
  for (let i = 1; i <= 60; i += 1) {
    spins.push(giro(`s${i}`, `u${i}`, "a", "10 moedas", 10));
  }
  spins.push(giro("s61", "u1", "a", "10 moedas", 10));
  spins.push(giro("s62", "ufantasma", null, "Fantasma", 10));
  return spins;
}

describe("alertas da Roleta chegam a um runbook executavel", () => {
  beforeEach(() => {
    db.alerts = [];
  });

  it("todo alert_type que o produtor emite resolve para um playbook com passos", () => {
    const report = buildPayoutReport(cenarioCompleto(), premios);
    const decisoes = decidePayoutAlerts(report, { date: "2026-12-10" });
    const tipos = decisoes.map((d) => d.alertType).sort();

    expect(tipos).toEqual([
      "lucky_wheel_chi_square",
      "lucky_wheel_cost_deviation",
      "lucky_wheel_duplicate_spins",
      "lucky_wheel_unconfigured_prizes",
    ]);

    for (const decisao of decisoes) {
      const runbook = getRunbook(alertTypeToRunbookSlug(decisao.alertType));
      expect(runbook, `${decisao.alertType} sem playbook`).toBeDefined();
      expect(runbook!.diagnose.length).toBeGreaterThan(0);
      expect(runbook!.mitigate.length).toBeGreaterThan(0);
      expect(runbook!.recover.length).toBeGreaterThan(0);
      for (const passo of [...runbook!.diagnose, ...runbook!.mitigate, ...runbook!.recover]) {
        expect(passo.title.length).toBeGreaterThan(3);
        expect(passo.detail.length).toBeGreaterThan(20);
      }
    }
  });

  it("o painel aponta o alerta da Roleta para o playbook detalhado, e nao para o card generico", async () => {
    db.alerts = [
      {
        id: "al1",
        alert_type: "lucky_wheel_duplicate_spins",
        severity: "critical",
        title: "Roleta: giros duplicados detectados",
        description: "2 giro(s) duplicado(s) em 2026-12-10.",
        ip_address: null,
        user_id: null,
        metadata: { date: "2026-12-10" },
        is_resolved: false,
        resolved_at: null,
        resolution_notes: null,
        created_at: "2026-12-10T12:05:00.000Z",
      },
    ];

    const user = userEvent.setup();
    comProviders(<SecurityAlertsPanel />);

    await user.click(await screen.findByText("Roleta: giros duplicados detectados"));
    const link = await screen.findByRole("link", { name: /Ver runbook deste alerta/i });
    expect(link).toHaveAttribute("href", "/admin/runbook/lucky-wheel-duplicate-spins");
  });

  it("alertas sem playbook continuam caindo no card do runbook de seguranca", async () => {
    db.alerts = [
      {
        id: "al2",
        alert_type: "tipo_novo_desconhecido",
        severity: "high",
        title: "Evento sem playbook",
        description: "Alerta de um tipo que ainda nao tem card.",
        ip_address: null,
        user_id: null,
        metadata: {},
        is_resolved: false,
        resolved_at: null,
        resolution_notes: null,
        created_at: "2026-12-10T12:06:00.000Z",
      },
    ];

    const user = userEvent.setup();
    comProviders(<SecurityAlertsPanel />);

    await user.click(await screen.findByText("Evento sem playbook"));
    const link = await screen.findByRole("link", { name: /Ver runbook deste alerta/i });
    expect(link).toHaveAttribute("href", "/admin/security-runbook#type-generic");
  });

  it("a rota /admin/runbook/:type renderiza o playbook da Roleta em vez de 'Runbook nao encontrado'", async () => {
    render(
      <QueryClientProvider client={cliente()}>
        <AccessibilityProvider>
          <MemoryRouter initialEntries={["/admin/runbook/lucky-wheel-chi-square"]}>
            <Routes>
              <Route path="/admin/runbook/:type" element={<Runbook />} />
            </Routes>
          </MemoryRouter>
        </AccessibilityProvider>
      </QueryClientProvider>,
    );

    expect(
      await screen.findByRole("heading", { name: /distribui\u00e7\u00e3o de pr\u00eamios fora da calibra\u00e7\u00e3o/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Conferir observado x esperado por pr\u00eamio/i)).toBeInTheDocument();
    expect(screen.queryByText(/Runbook n\u00e3o encontrado/i)).not.toBeInTheDocument();
  });
});