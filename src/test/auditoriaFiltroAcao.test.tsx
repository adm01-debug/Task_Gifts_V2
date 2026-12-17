import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useAuditLogsByAction } from "@/hooks/useAudit";

/**
 * Os 500 logs recentes sao do sistema inteiro. Filtrar por uma acao rara na
 * tela de auditoria devolvia "nenhum registro" mesmo existindo historico: com
 * acao escolhida a consulta tem de ir ao banco.
 */
const dep = vi.hoisted(() => ({
  getRecent: vi.fn(),
  getByAction: vi.fn(),
}));

vi.mock("@/services/auditService", () => ({
  auditService: {
    getRecent: dep.getRecent,
    getByAction: dep.getByAction,
    getByDateRange: vi.fn(),
    getByUserId: vi.fn(),
    getByEntity: vi.fn(),
  },
}));

const envolver = () => {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={cliente}>{children}</QueryClientProvider>
  );
};

beforeEach(() => {
  dep.getRecent.mockReset().mockResolvedValue([]);
  dep.getByAction.mockReset().mockResolvedValue([]);
});

describe("auditoria filtrada por acao", () => {
  it("consulta a acao no banco quando uma acao esta escolhida", async () => {
    const { result } = renderHook(() => useAuditLogsByAction("kudos_given", 500), { wrapper: envolver() });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(dep.getByAction).toHaveBeenCalledWith("kudos_given", 500);
    expect(dep.getRecent).not.toHaveBeenCalled();
  });

  it("sem acao escolhida nao consulta nada", () => {
    const { result } = renderHook(() => useAuditLogsByAction("kudos_given", 500, false), { wrapper: envolver() });

    expect(result.current.fetchStatus).toBe("idle");
    expect(dep.getByAction).not.toHaveBeenCalled();
  });
});
