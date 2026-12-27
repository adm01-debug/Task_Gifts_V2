import "@testing-library/jest-dom/vitest";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor, act } from "@testing-library/react";
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

/**
 * Etapa 178 — `src/hooks/useAuth.tsx` (179 linhas) nunca foi montado em teste:
 * todos os 164 arquivos de teste substituem o hook por mock. Aqui o provider
 * real roda, porque as regressões caras estão nele — spinner eterno quando o
 * getSession falha, e cache do React Query vazando entre contas.
 */

const getSession = vi.fn();
const onAuthStateChange = vi.fn();
const signInWithPassword = vi.fn();
const signUpApi = vi.fn();
const signOutApi = vi.fn();
const registerDevice = vi.fn();
const showMessage = vi.fn();
const unsubscribe = vi.fn();

let aoMudarAuth: ((evento: string, session: unknown) => void) | null = null;

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      getSession: (...a: unknown[]) => getSession(...a),
      onAuthStateChange: (...a: unknown[]) => onAuthStateChange(...a),
      signInWithPassword: (...a: unknown[]) => signInWithPassword(...a),
      signUp: (...a: unknown[]) => signUpApi(...a),
      signOut: (...a: unknown[]) => signOutApi(...a),
    },
  },
}));

vi.mock("@/hooks/useDeviceDetection", () => ({
  useDeviceDetection: () => ({ registerDevice }),
}));

vi.mock("@/services/loggingService", () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn(), apiError: vi.fn() },
}));

vi.mock("@/components/GlobalMessageProvider", () => ({
  GlobalMessageProvider: ({ children }: { children: ReactNode }) => children,
  useGlobalMessage: () => ({ showMessage }),
}));

vi.mock("@/components/search/searchUtils", () => ({ limparHistoricoDeBusca: vi.fn() }));
vi.mock("@/lib/logoutCleanup", () => ({ limparCachesDoUsuario: vi.fn().mockResolvedValue(undefined) }));

const { AuthProvider, useAuth } = await import("@/hooks/useAuth");

const sessao = (id: string) => ({ user: { id, email: `${id}@promo.com.br` }, access_token: "t" });

const montar = () => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>{children}</AuthProvider>
    </QueryClientProvider>
  );
  return { ...renderHook(() => useAuth(), { wrapper }), queryClient };
};

beforeEach(() => {
  vi.clearAllMocks();
  aoMudarAuth = null;
  onAuthStateChange.mockImplementation((cb: (e: string, s: unknown) => void) => {
    aoMudarAuth = cb;
    return { data: { subscription: { unsubscribe } } };
  });
  registerDevice.mockResolvedValue(undefined);
});

describe("useAuth — sessão inicial", () => {
  it("sem sessão: user nulo e loading falso depois do flush", async () => {
    getSession.mockResolvedValue({ data: { session: null } });
    const { result } = montar();
    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.user).toBeNull();
    expect(result.current.session).toBeNull();
  });

  it("sessão válida popula user e session", async () => {
    getSession.mockResolvedValue({ data: { session: sessao("u1") } });
    const { result } = montar();
    await waitFor(() => expect(result.current.user?.id).toBe("u1"));
    expect(result.current.loading).toBe(false);
  });

  it("falha de rede no getSession não deixa o app no spinner eterno", async () => {
    getSession.mockRejectedValue(new Error("offline"));
    const { result } = montar();
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.user).toBeNull();
  });

  it("evento de signOut (session null) limpa user e loading", async () => {
    getSession.mockResolvedValue({ data: { session: sessao("u1") } });
    const { result } = montar();
    await waitFor(() => expect(result.current.user?.id).toBe("u1"));
    act(() => aoMudarAuth?.("SIGNED_OUT", null));
    expect(result.current.user).toBeNull();
    expect(result.current.loading).toBe(false);
  });

  it("troca de conta limpa o cache do React Query", async () => {
    getSession.mockResolvedValue({ data: { session: sessao("u1") } });
    const { result, queryClient } = montar();
    await waitFor(() => expect(result.current.user?.id).toBe("u1"));
    queryClient.setQueryData(["profiles", "detail", "u1"], { coins: 999 });
    act(() => aoMudarAuth?.("SIGNED_IN", sessao("u2")));
    expect(queryClient.getQueryData(["profiles", "detail", "u1"])).toBeUndefined();
    expect(result.current.user?.id).toBe("u2");
  });

  it("desmontar cancela a inscrição de auth", async () => {
    getSession.mockResolvedValue({ data: { session: null } });
    const { unmount } = montar();
    await waitFor(() => expect(onAuthStateChange).toHaveBeenCalled());
    unmount();
    expect(unsubscribe).toHaveBeenCalled();
  });
});

describe("useAuth — signIn e signUp", () => {
  beforeEach(() => getSession.mockResolvedValue({ data: { session: null } }));

  it("signIn com sucesso registra o dispositivo e não mostra mensagem", async () => {
    signInWithPassword.mockResolvedValue({ data: { user: { id: "u1" } }, error: null });
    const { result } = montar();
    await waitFor(() => expect(result.current.loading).toBe(false));

    let retorno: { error: Error | null } | undefined;
    await act(async () => {
      retorno = await result.current.signIn("u1@promo.com.br", "senha-123");
    });

    expect(signInWithPassword).toHaveBeenCalledWith({ email: "u1@promo.com.br", password: "senha-123" });
    expect(retorno?.error).toBeNull();
    expect(registerDevice).toHaveBeenCalledWith("u1");
    expect(showMessage).not.toHaveBeenCalled();
  });

  it("signIn com erro devolve o erro e avisa por showMessage", async () => {
    const erro = new Error("Invalid login credentials");
    signInWithPassword.mockResolvedValue({ data: { user: null }, error: erro });
    const { result } = montar();
    await waitFor(() => expect(result.current.loading).toBe(false));

    let retorno: { error: Error | null } | undefined;
    await act(async () => {
      retorno = await result.current.signIn("x@promo.com.br", "errada");
    });

    expect(retorno?.error).toBe(erro);
    expect(showMessage).toHaveBeenCalledWith("Email ou senha incorretos.", "error", "Falha na Autenticação");
    expect(registerDevice).not.toHaveBeenCalled();
  });

  it("signUp repassa display_name e o redirect do app", async () => {
    signUpApi.mockResolvedValue({ data: { user: { id: "u2" } }, error: null });
    const { result } = montar();
    await waitFor(() => expect(result.current.loading).toBe(false));

    let retorno: { error: Error | null } | undefined;
    await act(async () => {
      retorno = await result.current.signUp("novo@promo.com.br", "SenhaForte#2026", "Ana");
    });

    expect(signUpApi).toHaveBeenCalledWith({
      email: "novo@promo.com.br",
      password: "SenhaForte#2026",
      options: {
        emailRedirectTo: `${window.location.origin}/`,
        data: { display_name: "Ana" },
      },
    });
    expect(retorno?.error).toBeNull();
    expect(registerDevice).toHaveBeenCalledWith("u2");
  });
});
