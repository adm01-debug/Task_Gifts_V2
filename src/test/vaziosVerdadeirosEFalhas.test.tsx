import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactElement, ReactNode } from "react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GeoBlockingManager } from "@/components/admin/GeoBlockingManager";
import { BoardStuckPlayersPanel } from "@/components/board/BoardStuckPlayersPanel";
import { LuckyWheelPayoutPanel } from "@/components/luckywheel/LuckyWheelPayoutPanel";
import { SecurityAlertsPanel } from "@/components/security/SecurityAlertsPanel";
import WebhooksAdmin from "@/pages/WebhooksAdmin";

/** O vazio só afirma o que é verdade: falha de consulta não é "tudo limpo". */
type Resposta = { data: unknown; error: Error | null };

const h = vi.hoisted(() => ({
  geo: { is_enabled: false, log_all_access: false },
  alertas: { data: [], error: null } as { data: unknown; error: Error | null },
  rotacoes: { data: [], error: null } as { data: unknown; error: Error | null },
  entregas: [] as object[],
  travados: { data: [] as object[] | undefined, isError: false },
  giros: { isError: false },
}));

vi.mock("@/integrations/supabase/client", () => {
  const consulta = (resposta: () => Resposta) => {
    const q: Record<string, unknown> = {
      then: (ok: (r: Resposta) => unknown) => Promise.resolve(resposta()).then(ok),
    };
    for (const m of ["select", "order", "limit", "not", "eq"]) q[m] = () => q;
    return q;
  };
  return {
    supabase: {
      from: (tabela: string) => consulta(() => (tabela === "security_alerts" ? h.alertas : h.rotacoes)),
      rpc: async (nome: string) => ({
        data: nome === "get_webhook_delivery_stats_24h" ? h.entregas : [],
        error: null,
      }),
      channel: () => ({ on: () => ({ subscribe: () => ({}) }) }),
      removeChannel: () => undefined,
    },
  };
});
vi.mock("@/services/geoBlockingService", () => ({
  geoBlockingService: {
    getSettings: async () => ({ id: "c", block_unknown_countries: false, ...h.geo }),
    listCountries: async () => [],
    getAccessLogs: async () => [],
    validateCountryCode: () => true,
  },
}));
vi.mock("@/hooks/useBoardTrail", () => ({
  useStuckBoardPlayers: () => ({
    data: h.travados.data,
    isLoading: false,
    isError: h.travados.isError,
    error: new Error("falhou"),
    refetch: vi.fn(),
    isFetching: false,
  }),
  useUnblockBoardPlayers: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));
vi.mock("@/hooks/useLuckyWheel", () => ({
  useLuckyWheelAdminPrizes: () => ({ data: [], isLoading: false, isError: false, refetch: vi.fn() }),
  useLuckyWheelSpins: () => ({
    data: h.giros.isError ? undefined : [],
    isLoading: false,
    isError: h.giros.isError,
    refetch: vi.fn(),
  }),
}));
vi.mock("@/components/navigation/PageContainer", () => ({
  PageContainer: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock("@/components/webhooks/EditWebhookDialog", () => ({ EditWebhookDialog: () => null }));
vi.mock("@/components/webhooks/BulkRotateDialog", () => ({ BulkRotateDialog: () => null }));

function renderTela(tela: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{tela}</MemoryRouter>
    </QueryClientProvider>,
  );
}

const entrega = {
  subscription_id: "s1", subscription_name: "CRM", subscription_url: "https://exemplo.invalid",
  total_deliveries: 2, successful_deliveries: 2, failed_deliveries: 0, success_rate_pct: 100,
  avg_duration_ms: 1, p50_duration_ms: 1, p95_duration_ms: 1, p99_duration_ms: 1,
  max_duration_ms: 1, avg_attempts: 1, last_delivery_at: null,
};

describe("vazios verdadeiros e falhas de consulta", () => {
  beforeEach(() => {
    h.geo = { is_enabled: false, log_all_access: false };
    h.alertas = { data: [], error: null };
    h.rotacoes = { data: [], error: null };
    h.entregas = [entrega];
    h.travados = { data: [], isError: false };
    h.giros.isError = false;
    Element.prototype.scrollIntoView = vi.fn(); // o Select do Radix chama; o jsdom não tem
  });

  it.each([
    [false, false, /Ligue o bloqueio por país/],
    [false, true, /Ligue o bloqueio por país/],
    [true, false, /barrar o acesso de um país fora da lista/],
    [true, true, /barrar o acesso de um país fora da lista/],
  ])("geo: ligado=%s, registrar tudo=%s não promete acesso liberado", async (is_enabled, log_all_access, texto) => {
    h.geo = { is_enabled, log_all_access };
    renderTela(<GeoBlockingManager />);
    expect(await screen.findByText(texto)).toBeInTheDocument();
    expect(screen.queryByText(/ligue o registro de todos/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Acessos liberados e recusas/)).not.toBeInTheDocument();
  });

  it("alertas: consulta que falha não diz que não há alerta", async () => {
    h.alertas = { data: null, error: new Error("negado") };
    renderTela(<SecurityAlertsPanel />);
    expect(await screen.findByText("Não foi possível carregar os alertas")).toBeInTheDocument();
    expect(screen.queryByText("Nenhum alerta de segurança")).not.toBeInTheDocument();
    expect(screen.queryByText("0 de 0")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Tentar de novo" })).toBeInTheDocument();
  });

  it("integrações: filtro de rotação sem resultado não diz que não houve entrega", async () => {
    renderTela(<WebhooksAdmin />);
    await screen.findByText("CRM");
    await userEvent.click(screen.getByRole("switch", { name: /rotação pendente/ }));
    expect(screen.getByText("Nenhuma assinatura com rotação pendente nesta lista")).toBeInTheDocument();
    expect(screen.queryByText("Nenhuma entrega registrada nas últimas 24h")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Desligar o filtro" }));
    expect(screen.getByText("CRM")).toBeInTheDocument();
  });

  it("integrações: falha ao ler rotações não vira 'nenhuma rotação'", async () => {
    h.rotacoes = { data: null, error: new Error("negado") };
    renderTela(<WebhooksAdmin />);
    await screen.findByText("CRM");
    await userEvent.click(screen.getByRole("switch", { name: /rotação pendente/ }));
    expect(await screen.findByText(/Não foi possível verificar as rotações/)).toBeInTheDocument();
    expect(screen.queryByText(/Nenhuma assinatura com rotação/)).not.toBeInTheDocument();
  });

  it("travados: no limite de 1 hora não manda reduzir", async () => {
    renderTela(<BoardStuckPlayersPanel trailId={null} />);
    expect(screen.getByText(/Reduza o limite/)).toBeInTheDocument();
    const limite = screen.getByLabelText("Travado há mais de (horas)");
    await userEvent.clear(limite);
    await userEvent.type(limite, "1");
    expect(screen.getByText(/menor limite/)).toBeInTheDocument();
    expect(screen.queryByText(/Reduza o limite/)).not.toBeInTheDocument();
  });

  it("travados: falha não diz que ninguém está travado", () => {
    h.travados = { data: undefined, isError: true };
    renderTela(<BoardStuckPlayersPanel trailId={null} />);
    expect(screen.queryByText(/Nenhum jogador travado/)).not.toBeInTheDocument();
    expect(screen.queryByText("0")).not.toBeInTheDocument();
  });

  it("roleta: no maior período não manda ampliar", async () => {
    renderTela(<LuckyWheelPayoutPanel />);
    expect(screen.getByText("Escolha um período maior para ver os giros.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("combobox", { name: "Período de análise" }));
    await userEvent.click(screen.getByRole("option", { name: "Últimos 90 dias" }));
    expect(screen.getByText(/maior período disponível/)).toBeInTheDocument();
    expect(screen.queryByText(/Escolha um período maior/)).not.toBeInTheDocument();
  });

  it("roleta: falha na leitura dos giros não aparece como saudável", () => {
    h.giros.isError = true;
    renderTela(<LuckyWheelPayoutPanel />);
    expect(screen.getByText("Não foi possível carregar o payout")).toBeInTheDocument();
    expect(screen.queryByText("Saudável")).not.toBeInTheDocument();
    expect(screen.queryByText("Nenhum giro registrado no período")).not.toBeInTheDocument();
  });

  // PENDENTES: as telas estão em PRs abertas e não podem mudar neste lote.
  it.todo("memória: admin sem baralho ativo é apontado para 'Gerenciar baralhos'");
  it.todo("incidentes: no maior período o vazio não manda ampliar");
});
