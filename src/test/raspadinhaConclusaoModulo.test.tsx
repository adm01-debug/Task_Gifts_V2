import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderHook } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

/**
 * Contrato da raspadinha por trilha: a carta só nasce na PRIMEIRA conclusão do
 * módulo (o RPC deduplica por source_ref) e uma falha no RPC nunca desfaz a
 * conclusão já gravada no banco.
 */

const estado = { user: { id: "user-1" } as { id: string } | null };
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: estado.user }) }));

type Conclusao = Awaited<
  ReturnType<typeof import("@/services/trailsService").trailsService.completeModule>
>;

const completeModule = vi.fn(
  async (_userId: string, _moduleId: string, _score?: number, _xp?: number): Promise<Conclusao> => ({
    progress: { id: "p1" },
    comboResult: { finalXp: 0, bonusXp: 0, multiplier: 1 },
  }) as Conclusao,
);
const updateEnrollmentProgress = vi.fn(
  async (_userId: string, _trailId: string, _percent: number) => undefined,
);
vi.mock("@/services/trailsService", () => ({
  trailsService: {
    completeModule: (userId: string, moduleId: string, score?: number, xp?: number) =>
      completeModule(userId, moduleId, score, xp),
    updateEnrollmentProgress: (userId: string, trailId: string, percent: number) =>
      updateEnrollmentProgress(userId, trailId, percent),
  },
}));

const grant = vi.fn(
  async (_source: string, _sourceRef?: string): Promise<ScratchGrantResult> => ({ success: false }),
);
vi.mock("@/services/scratchCardService", () => ({
  scratchCardService: { grant: (source: string, sourceRef?: string) => grant(source, sourceRef) },
}));

const toastSuccess = vi.fn();
const toastInfo = vi.fn();
const toastError = vi.fn();
vi.mock("sonner", () => ({
  toast: {
    success: (mensagem: string, opcoes?: unknown) => toastSuccess(mensagem, opcoes),
    info: (mensagem: string) => toastInfo(mensagem),
    error: (mensagem: string) => toastError(mensagem),
  },
}));

import type { ScratchGrantResult } from "@/services/scratchCardService";
import { useCompleteModule } from "@/hooks/useTrails";

const concluido = {
  progress: {
    id: "p1",
    user_id: "user-1",
    module_id: "mod-1",
    started_at: "2026-12-09T11:00:00.000Z",
    completed_at: "2026-12-09T12:00:00.000Z",
    score: 100,
    attempts: 1,
  },
  comboResult: { finalXp: 10, bonusXp: 0, multiplier: 1 },
};

const criarClient = () =>
  new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });

function wrapperDe(client: QueryClient) {
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
}

const params = {
  moduleId: "mod-1",
  score: 100,
  xpReward: 10,
  trailId: "trail-1",
  totalModules: 4,
  completedModules: 1,
};

describe("useCompleteModule e a raspadinha", () => {
  beforeEach(() => {
    estado.user = { id: "user-1" };
    completeModule.mockReset();
    updateEnrollmentProgress.mockClear();
    grant.mockReset();
    toastSuccess.mockClear();
    toastInfo.mockClear();
    toastError.mockClear();
  });

  it("concede a raspadinha de trilha na primeira conclusão do módulo", async () => {
    completeModule.mockResolvedValue({ ...concluido, already: false });
    grant.mockResolvedValue({ success: true, replayed: false, card_id: "card-1" });

    const client = criarClient();
    const { result } = renderHook(() => useCompleteModule(), { wrapper: wrapperDe(client) });

    await result.current.mutateAsync(params);

    expect(grant).toHaveBeenCalledWith("training", "mod-1");
    const textos = toastSuccess.mock.calls.map((c) => String(c[0]));
    expect(textos.some((texto) => texto.includes("raspadinha"))).toBe(true);
  });

  it("não concede carta quando o módulo já estava concluído", async () => {
    completeModule.mockResolvedValue({ ...concluido, already: true });

    const client = criarClient();
    const { result } = renderHook(() => useCompleteModule(), { wrapper: wrapperDe(client) });

    await result.current.mutateAsync(params);

    expect(grant).not.toHaveBeenCalled();
    expect(toastInfo).toHaveBeenCalled();
  });

  it("mantém a conclusão quando o RPC da raspadinha falha", async () => {
    completeModule.mockResolvedValue({ ...concluido, already: false });
    grant.mockRejectedValue(new Error("rpc fora do ar"));

    const client = criarClient();
    const { result } = renderHook(() => useCompleteModule(), { wrapper: wrapperDe(client) });

    await expect(result.current.mutateAsync(params)).resolves.toMatchObject({ already: false });

    expect(updateEnrollmentProgress).toHaveBeenCalledTimes(1);
    expect(toastError).not.toHaveBeenCalled();
    const textos = toastSuccess.mock.calls.map((c) => String(c[0]));
    expect(textos.some((texto) => texto.includes("raspadinha"))).toBe(false);
  });
});
