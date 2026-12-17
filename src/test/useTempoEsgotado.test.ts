import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useTempoEsgotado } from "@/hooks/useTempoEsgotado";

describe("useTempoEsgotado", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("não expira antes do limite", () => {
    const { result } = renderHook(() => useTempoEsgotado(true, 1000));
    act(() => { vi.advanceTimersByTime(999); });
    expect(result.current).toBe(false);
  });

  it("expira quando a ação continua pendente", () => {
    const { result } = renderHook(() => useTempoEsgotado(true, 1000));
    act(() => { vi.advanceTimersByTime(1000); });
    expect(result.current).toBe(true);
  });

  it("volta a falso quando a ação termina", () => {
    const { result, rerender } = renderHook(({ ativo }) => useTempoEsgotado(ativo, 1000), {
      initialProps: { ativo: true },
    });
    act(() => { vi.advanceTimersByTime(1000); });
    expect(result.current).toBe(true);
    rerender({ ativo: false });
    expect(result.current).toBe(false);
  });
});
