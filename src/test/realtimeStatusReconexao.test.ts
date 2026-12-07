import { describe, expect, it, vi } from "vitest";

vi.mock("@/services/loggingService", () => ({
  logger: { apiError: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() },
}));

import { tratarStatusRealtime } from "@/lib/realtimeStatus";

describe("tratarStatusRealtime (etapa 37)", () => {
  it("revalida as queries quando o canal cai ou expira", () => {
    const revalidar = vi.fn();
    const cb = tratarStatusRealtime("leagues", revalidar);

    cb("CHANNEL_ERROR");
    cb("TIMED_OUT");
    cb("CLOSED");

    expect(revalidar).toHaveBeenCalledTimes(3);
  });

  it("nao revalida em canal saudavel", () => {
    const revalidar = vi.fn();
    const cb = tratarStatusRealtime("leagues", revalidar);

    cb("SUBSCRIBED");

    expect(revalidar).not.toHaveBeenCalled();
  });
});
