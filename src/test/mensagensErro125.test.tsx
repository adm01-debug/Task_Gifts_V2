/**
 * Etapa 125: mensagem de erro diz o que fazer, nao mostra o texto tecnico.
 *
 * As mutations chamavam `toast.error(`Erro ao criar plano: ${error.message}`)`,
 * vazando string crua do banco. Agora usam `showErrorToast`, que traduz erro
 * conhecido (permissao, sessao, conexao) e cai numa frase orientativa.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const toast = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn(), info: vi.fn() }));

vi.mock("sonner", () => ({ toast }));
vi.mock("@/components/ui/sonner", () => ({ toast }));

const servico = vi.hoisted(() => ({ createPlan: vi.fn(), createMission: vi.fn() }));

vi.mock("@/services/developmentPlanService", () => ({
  developmentPlanService: servico,
}));

vi.mock("@/services/missionsService", () => ({
  missionsService: { createMission: servico.createMission },
}));

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ user: { id: "u1" } }),
}));

import { useCreateDevelopmentPlan } from "@/hooks/useDevelopmentPlans";
import { useCreateMission } from "@/hooks/useMissions";

function envolver() {
  const cliente = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={cliente}>{children}</QueryClientProvider>
  );
}

describe("etapa 125 - mensagens de erro orientativas", () => {
  beforeEach(() => {
    toast.error.mockClear();
    servico.createPlan.mockReset();
    servico.createMission.mockReset();
  });

  it("traduz erro de permissao e nao mostra o texto cru do banco", async () => {
    servico.createPlan.mockRejectedValue(
      new Error('new row violates row-level security policy for table "development_plans"'),
    );
    const { result } = renderHook(() => useCreateDevelopmentPlan(), { wrapper: envolver() });

    result.current.mutate({ title: "Plano" } as never);

    await waitFor(() => expect(toast.error).toHaveBeenCalledTimes(1));
    const [titulo, opcoes] = toast.error.mock.calls[0];
    expect(titulo).toBe("Erro ao criar plano");
    expect(opcoes.description).toBe("Você não tem permissão para esta ação.");
    expect(JSON.stringify(opcoes)).not.toContain("row-level security");
  });

  it("erro desconhecido vira frase generica orientativa", async () => {
    servico.createMission.mockRejectedValue(new Error("Error: undefined is not a function"));
    const { result } = renderHook(() => useCreateMission(), { wrapper: envolver() });

    result.current.mutate({ title: "Missao" } as never);

    await waitFor(() => expect(toast.error).toHaveBeenCalledTimes(1));
    const [titulo, opcoes] = toast.error.mock.calls[0];
    expect(titulo).toBe("Erro ao criar a missão");
    expect(opcoes.description).toBe("Ocorreu um erro. Tente novamente.");
  });
});
