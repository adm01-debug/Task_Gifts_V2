import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useAuditLogsByDateRange } from "@/hooks/useAudit";

/**
 * `getRecent(500)` so alcanca os 500 ultimos eventos. Filtrar por um periodo
 * antigo na tela de auditoria devolvia vazio: com `de` e `ate` preenchidos a
 * consulta tem de ir ao banco com o intervalo.
 */
const dep = vi.hoisted(() => ({
  getRecent: vi.fn(),
  getByDateRange: vi.fn(),
}));

vi.mock("@/services/auditService", () => ({
  auditService: {
    getRecent: dep.getRecent,
    getByDateRange: dep.getByDateRange,
    getByUserId: vi.fn(),
    getByAction: vi.fn(),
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
  dep.getByDateRange.mockReset().mockResolvedValue([]);
});

describe("auditoria por periodo", () => {
  it("consulta o intervalo no banco quando de e ate estao preenchidos", async () => {
    const de = new Date(2026, 0, 1);
    const ate = new Date(2026, 0, 31, 23, 59, 59, 999);

    const { result } = renderHook(() => useAuditLogsByDateRange(de, ate), { wrapper: envolver() });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(dep.getByDateRange).toHaveBeenCalledWith(de, ate, 500);
    expect(dep.getRecent).not.toHaveBeenCalled();
  });

  it("sem as duas datas nao consulta nada", async () => {
    const { result } = renderHook(() => useAuditLogsByDateRange(new Date(2026, 0, 1), undefined), { wrapper: envolver() });

    expect(result.current.fetchStatus).toBe("idle");
    expect(dep.getByDateRange).not.toHaveBeenCalled();
    expect(dep.getRecent).not.toHaveBeenCalled();
  });
});
