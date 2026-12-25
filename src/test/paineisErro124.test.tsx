import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const refazerPlanos = vi.fn();
const refazerLogs = vi.fn();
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
vi.mock("@/hooks/useRBAC", () => ({
  useRBAC: () => ({ isAdmin: true, isManager: false, isSuperAdmin: false }),
  useIsAdmin: () => true,
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

vi.mock("@/hooks/useActionPlans", async () => {
  const real = await vi.importActual<Record<string, unknown>>("@/hooks/useActionPlans");
  return {
    ...real,
    useActionPlans: () => ({
      data: [],
      isLoading: false,
      isError: estado.erro,
      refetch: refazerPlanos,
    }),
  };
});

vi.mock("@/hooks/useAudit", async () => {
  const real = await vi.importActual<Record<string, unknown>>("@/hooks/useAudit");
  const vazio = (refetch: () => void) => ({
    data: [],
    isLoading: false,
    isFetching: false,
    isPlaceholderData: false,
    isError: estado.erro,
    atualizando: false,
    refetch,
  });
  return {
    ...real,
    useRecentAuditLogsComAtualizacao: () => vazio(refazerLogs),
    useAuditLogsByDateRangeComAtualizacao: () => vazio(refazerLogs),
    useAuditLogsByActionComAtualizacao: () => vazio(refazerLogs),
  };
});
vi.mock("@/hooks/useProfiles", async () => {
  const real = await vi.importActual<Record<string, unknown>>("@/hooks/useProfiles");
  return { ...real, useProfiles: () => ({ data: [], isLoading: false, isError: false, refetch: vi.fn() }) };
});

import ActionPlans from "@/pages/ActionPlans";
import AuditLogs from "@/pages/AuditLogs";

function montar(ui: React.ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <MemoryRouter initialEntries={["/"]}>
      <QueryClientProvider client={qc}>{ui}</QueryClientProvider>
    </MemoryRouter>,
  );
}

describe("etapa 124 — painéis de gestão mostram erro em vez de zero", () => {
  beforeEach(() => {
    estado.erro = true;
    refazerPlanos.mockClear();
    refazerLogs.mockClear();
  });

  it("planos de ação: falha mostra aviso com tentar novamente", async () => {
    montar(<ActionPlans />);
    expect(await screen.findByText("Não foi possível carregar os planos de ação")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /tentar novamente/i }));
    expect(refazerPlanos).toHaveBeenCalled();
  });

  it("planos de ação: sem falha o aviso não aparece", async () => {
    estado.erro = false;
    montar(<ActionPlans />);
    expect(screen.queryByText("Não foi possível carregar os planos de ação")).not.toBeInTheDocument();
  });

  it("logs de auditoria: falha não vira 'nenhum registro'", async () => {
    montar(<AuditLogs />);
    expect(await screen.findByText("Não foi possível carregar os logs de auditoria")).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: /tentar novamente/i })[0]);
    expect(refazerLogs).toHaveBeenCalled();
  });
});
