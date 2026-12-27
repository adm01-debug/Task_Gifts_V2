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

  it("ignora o CLOSED do proprio cleanup (canal descartado nao caiu)", () => {
    const revalidar = vi.fn();
    let ativo = true;
    const cb = tratarStatusRealtime("leagues", revalidar, () => ativo);

    ativo = false;
    cb("CLOSED");

    expect(revalidar).not.toHaveBeenCalled();
  });

  it("continua revalidando erro real mesmo com o terceiro argumento", () => {
    const revalidar = vi.fn();
    const cb = tratarStatusRealtime("leagues", revalidar, () => true);

    cb("CHANNEL_ERROR");

    expect(revalidar).toHaveBeenCalledTimes(1);
  });

  it("revalida de novo quando o canal volta, pelo que mudou durante a queda", () => {
    const revalidar = vi.fn();
    const cb = tratarStatusRealtime("leagues", revalidar);

    cb("CHANNEL_ERROR");
    cb("SUBSCRIBED");
    cb("SUBSCRIBED");

    expect(revalidar).toHaveBeenCalledTimes(2);
  });

  it("nao revalida em canal saudavel", () => {
    const revalidar = vi.fn();
    const cb = tratarStatusRealtime("leagues", revalidar);

    cb("SUBSCRIBED");

    expect(revalidar).not.toHaveBeenCalled();
  });
});
