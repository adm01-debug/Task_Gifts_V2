import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderHook, waitFor, act } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

/**
 * useAuth decide se o app mostra o conteúdo ou o spinner, e nunca teve teste.
 * O caso que mais dói é o loading preso: se getSession rejeita, o app fica no
 * spinner para sempre (era exatamente o bug corrigido em 2026-12-02).
 */
const supa = vi.hoisted(() => ({
  getSession: vi.fn(),
  onAuthStateChange: vi.fn(),
  signInWithPassword: vi.fn(),
  signUp: vi.fn(),
  signOut: vi.fn(),
}));
const avisos = vi.hoisted(() => ({ showMessage: vi.fn() }));
const dispositivo = vi.hoisted(() => ({ registerDevice: vi.fn().mockResolvedValue(undefined) }));
const rpc = vi.hoisted(() => vi.fn().mockResolvedValue({ data: null, error: null }));

vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: supa, rpc } }));
vi.mock("@/components/GlobalMessageProvider", () => ({
  useGlobalMessage: () => avisos,
  GlobalMessageProvider: ({ children }: { children: ReactNode }) => children,
}));
vi.mock("@/hooks/useDeviceDetection", () => ({ useDeviceDetection: () => dispositivo }));
vi.mock("@/services/loggingService", () => ({ logger: { apiError: vi.fn(), error: vi.fn(), info: vi.fn() } }));

const { AuthProvider, useAuth } = await import("@/hooks/useAuth");

const sessaoFalsa = { access_token: "t", user: { id: "u1", email: "pessoa@empresa.com" } };
let aoMudarAuth: ((evento: string, sessao: unknown) => void) | null = null;

function montar() {
  // useAuth limpa o cache na troca de conta, logo precisa do provider.
  const queryClient = new QueryClient();
  return renderHook(() => useAuth(), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>
        <AuthProvider>{children}</AuthProvider>
      </QueryClientProvider>
    ),
  });
}

describe("useAuth", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    aoMudarAuth = null;
    supa.onAuthStateChange.mockImplementation((cb: (e: string, s: unknown) => void) => {
      aoMudarAuth = cb;
      return { data: { subscription: { unsubscribe: vi.fn() } } };
    });
    rpc.mockClear();
  });

  it("sem sessão: user nulo e loading termina", async () => {
    supa.getSession.mockResolvedValue({ data: { session: null } });
    const { result } = montar();
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.user).toBeNull();
    expect(result.current.session).toBeNull();
  });

  it("com sessão: expõe user e session", async () => {
    supa.getSession.mockResolvedValue({ data: { session: sessaoFalsa } });
    const { result } = montar();
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.user).toEqual(sessaoFalsa.user);
  });

  it("getSession falhando NÃO deixa o app preso no spinner", async () => {
    supa.getSession.mockRejectedValue(new Error("rede caiu"));
    const { result } = montar();
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.user).toBeNull();
  });

  it("SIGNED_OUT limpa o usuário em memória", async () => {
    supa.getSession.mockResolvedValue({ data: { session: sessaoFalsa } });
    const { result } = montar();
    await waitFor(() => expect(result.current.user).not.toBeNull());
    act(() => aoMudarAuth?.("SIGNED_OUT", null));
    await waitFor(() => expect(result.current.user).toBeNull());
  });

  it("signIn com erro devolve o erro e avisa o usuário", async () => {
    supa.getSession.mockResolvedValue({ data: { session: null } });
    supa.signInWithPassword.mockResolvedValue({ data: null, error: new Error("Invalid login credentials") });
    const { result } = montar();
    await waitFor(() => expect(result.current.loading).toBe(false));
    let retorno: { error: Error | null } | undefined;
    await act(async () => {
      retorno = await result.current.signIn("a@b.c", "senha");
    });
    expect(retorno?.error).toBeInstanceOf(Error);
    expect(avisos.showMessage).toHaveBeenCalled();
    expect(dispositivo.registerDevice).not.toHaveBeenCalled();
  });

  it("signIn com sucesso registra o dispositivo", async () => {
    supa.getSession.mockResolvedValue({ data: { session: null } });
    supa.signInWithPassword.mockResolvedValue({ data: { user: { id: "u1" } }, error: null });
    const { result } = montar();
    await waitFor(() => expect(result.current.loading).toBe(false));
    await act(async () => {
      await result.current.signIn("a@b.c", "senha");
    });
    expect(dispositivo.registerDevice).toHaveBeenCalledWith("u1");
  });

  it("registra o último acesso no servidor uma vez por sessão", async () => {
    // `profiles.last_access_at` alimenta o painel do gestor e o KPI de adesão.
    supa.getSession.mockResolvedValue({ data: { session: sessaoFalsa } });
    const { result } = montar();
    await waitFor(() => expect(result.current.loading).toBe(false));
    await waitFor(() => expect(rpc).toHaveBeenCalledWith("registrar_meu_acesso"));

    // Eventos seguintes da mesma sessão (token refresh, foco) não repetem.
    await act(async () => {
      aoMudarAuth?.("TOKEN_REFRESHED", sessaoFalsa);
      aoMudarAuth?.("TOKEN_REFRESHED", sessaoFalsa);
    });
    expect(rpc).toHaveBeenCalledTimes(1);
  });
});
