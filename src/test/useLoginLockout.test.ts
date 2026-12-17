import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// S16: o hook não pode mais falar com o banco (log_login_attempt/check_login_lockout
// ficaram só para service_role). Se alguém voltar a chamar RPC, este mock acusa.
const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));

import { useLoginLockout } from "@/hooks/useLoginLockout";

const CHAVE = "tg:login-falhas";
const MIN = 60 * 1000;
const T0 = new Date("2026-12-12T10:00:00.000Z").getTime();

async function falhar(result: { current: ReturnType<typeof useLoginLockout> }, vezes: number, intervaloMs = 0) {
  let status = null as Awaited<ReturnType<ReturnType<typeof useLoginLockout>["logFailedAttempt"]>>;
  for (let i = 0; i < vezes; i++) {
    if (i > 0 && intervaloMs) vi.setSystemTime(Date.now() + intervaloMs);
    await act(async () => {
      status = await result.current.logFailedAttempt("Invalid login credentials");
    });
  }
  return status;
}

describe("useLoginLockout (contador local, S16)", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
    vi.setSystemTime(T0);
    localStorage.clear();
    rpc.mockReset();
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    localStorage.clear();
  });

  it("até 4 falhas não bloqueia; a 5a bloqueia por 5 min", async () => {
    const { result } = renderHook(() => useLoginLockout("ana@empresa.com"));
    const quarta = await falhar(result, 4);
    expect(quarta).toMatchObject({ is_locked: false, failed_attempts: 4, remaining_seconds: 0, lockout_until: null });
    const quinta = await falhar(result, 1);
    expect(quinta).toMatchObject({ is_locked: true, failed_attempts: 5, lockout_minutes: 5, remaining_seconds: 300 });
    expect(result.current.isLocked).toBe(true);
    expect(result.current.failedAttempts).toBe(5);
  });

  it("7 falhas -> 15 min e 10 falhas -> 30 min", async () => {
    const { result } = renderHook(() => useLoginLockout("ana@empresa.com"));
    const setima = await falhar(result, 7);
    expect(setima).toMatchObject({ is_locked: true, failed_attempts: 7, lockout_minutes: 15, remaining_seconds: 900 });
    await falhar(result, 2);
    const decima = await falhar(result, 1);
    expect(decima).toMatchObject({ is_locked: true, failed_attempts: 10, lockout_minutes: 30, remaining_seconds: 1800 });
  });

  it("o prazo conta a partir da ÚLTIMA falha", async () => {
    const { result } = renderHook(() => useLoginLockout("ana@empresa.com"));
    // 5 falhas espaçadas de 1 min: a última em T0 + 4 min.
    const status = await falhar(result, 5, MIN);
    expect(status?.lockout_until).toBe(new Date(T0 + 4 * MIN + 5 * MIN).toISOString());
    expect(status?.remaining_seconds).toBe(300);

    vi.setSystemTime(T0 + 4 * MIN + 2 * MIN);
    let visto = null as Awaited<ReturnType<typeof result.current.checkLockout>>;
    await act(async () => { visto = await result.current.checkLockout(); });
    expect(visto).toMatchObject({ is_locked: true, failed_attempts: 5, remaining_seconds: 180 });

    vi.setSystemTime(T0 + 4 * MIN + 5 * MIN);
    await act(async () => { visto = await result.current.checkLockout(); });
    expect(visto).toMatchObject({ is_locked: false, failed_attempts: 5, remaining_seconds: 0 });
  });

  it("só conta falhas dos últimos 30 min", async () => {
    const { result } = renderHook(() => useLoginLockout("ana@empresa.com"));
    await falhar(result, 4);
    vi.setSystemTime(T0 + 31 * MIN);
    const nova = await falhar(result, 1);
    expect(nova).toMatchObject({ is_locked: false, failed_attempts: 1 });

    vi.setSystemTime(T0 + 62 * MIN);
    let visto = null as Awaited<ReturnType<typeof result.current.checkLockout>>;
    await act(async () => { visto = await result.current.checkLockout(); });
    expect(visto).toMatchObject({ is_locked: false, failed_attempts: 0 });
  });

  it("normaliza o e-mail (maiúsculas e espaços contam como o mesmo)", async () => {
    const { result, rerender } = renderHook(({ email }) => useLoginLockout(email), {
      initialProps: { email: "  Ana@Empresa.com " },
    });
    await falhar(result, 3);
    rerender({ email: "ana@empresa.com" });
    const status = await falhar(result, 2);
    expect(status).toMatchObject({ is_locked: true, failed_attempts: 5 });
    expect(Object.keys(JSON.parse(localStorage.getItem(CHAVE) || "{}"))).toEqual(["ana@empresa.com"]);
  });

  it("resetAttempts zera o contador e limpa o e-mail do localStorage", async () => {
    const { result } = renderHook(() => useLoginLockout("ana@empresa.com"));
    await falhar(result, 5);
    expect(result.current.isLocked).toBe(true);

    await act(async () => { await result.current.resetAttempts(); });
    expect(result.current.lockoutStatus).toBeNull();
    expect(result.current.remainingTime).toBe(0);
    expect(JSON.parse(localStorage.getItem(CHAVE) || "{}")).toEqual({});

    let visto = null as Awaited<ReturnType<typeof result.current.checkLockout>>;
    await act(async () => { visto = await result.current.checkLockout(); });
    expect(visto).toMatchObject({ is_locked: false, failed_attempts: 0 });
  });

  it("não chama nenhuma RPC e nunca fica 'indisponível'", async () => {
    const { result } = renderHook(() => useLoginLockout("ana@empresa.com"));
    await act(async () => { await result.current.checkLockout(); });
    await falhar(result, 5);
    await act(async () => { await result.current.resetAttempts(); });
    expect(rpc).not.toHaveBeenCalled();
    expect(result.current.statusIndisponivel).toBe(false);
  });

  it("e-mail curto ou vazio não consulta nada", async () => {
    const { result } = renderHook(() => useLoginLockout("ab"));
    let visto: unknown = "x";
    await act(async () => { visto = await result.current.checkLockout(); });
    expect(visto).toBeNull();
    const vazio = renderHook(() => useLoginLockout(""));
    await act(async () => { visto = await vazio.result.current.logFailedAttempt("x"); });
    expect(visto).toBeNull();
  });

  it("localStorage indisponível não quebra o login", async () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("SecurityError"); });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("QuotaExceededError"); });
    const { result } = renderHook(() => useLoginLockout("ana@empresa.com"));

    let visto = null as Awaited<ReturnType<typeof result.current.checkLockout>>;
    await act(async () => { visto = await result.current.checkLockout(); });
    expect(visto).toMatchObject({ is_locked: false, failed_attempts: 0 });

    const status = await falhar(result, 1);
    expect(status).toMatchObject({ is_locked: false, failed_attempts: 1 });
    await expect(result.current.resetAttempts()).resolves.toBeUndefined();
    expect(result.current.statusIndisponivel).toBe(false);
  });

  it("conteúdo corrompido no localStorage é ignorado", async () => {
    localStorage.setItem(CHAVE, "{não é json");
    const { result } = renderHook(() => useLoginLockout("ana@empresa.com"));
    const status = await falhar(result, 1);
    expect(status).toMatchObject({ failed_attempts: 1 });
    localStorage.setItem(CHAVE, JSON.stringify({ "ana@empresa.com": ["x", null, Date.now()] }));
    let visto = null as Awaited<ReturnType<typeof result.current.checkLockout>>;
    await act(async () => { visto = await result.current.checkLockout(); });
    expect(visto).toMatchObject({ failed_attempts: 1 });
  });

  it("lista JSON na raiz do localStorage vira mapa vazio e o contador persiste", async () => {
    localStorage.setItem(CHAVE, "[]");
    const { result } = renderHook(() => useLoginLockout("ana@empresa.com"));
    await falhar(result, 2);
    let visto = null as Awaited<ReturnType<typeof result.current.checkLockout>>;
    await act(async () => { visto = await result.current.checkLockout(); });
    expect(visto).toMatchObject({ failed_attempts: 2 });
  });
});
