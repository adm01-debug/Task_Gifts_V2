import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Auth from "@/pages/Auth";
import { limparPendencia, loginPendente, marcarPendente } from "@/lib/pendingTwoFactor";

const h = vi.hoisted(() => {
  const ordem: string[] = [];
  const signIn = vi.fn(async () => { ordem.push("signIn"); return { error: null }; });
  const verifyToken = vi.fn(async () => { ordem.push("verifyToken"); return true; });
  const signOut = vi.fn(async () => {
    // O fluxo de login pendente sempre encerra a sessao antes da tela do codigo.
    ordem.push("signOut");
    return { error: null };
  });
  return { ordem, signIn, verifyToken, signOut };
});

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ signIn: h.signIn, signUp: vi.fn(), user: null, loading: false }),
}));
vi.mock("@/hooks/useLoginLockout", () => ({
  useLoginLockout: () => ({
    isLocked: false, failedAttempts: 0,
    checkLockout: vi.fn().mockResolvedValue(null), logFailedAttempt: vi.fn(),
    resetAttempts: vi.fn(), formatRemainingTime: vi.fn(),
  }),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { auth: { signOut: h.signOut, setSession: vi.fn().mockResolvedValue({ error: null }) }, from: vi.fn() },
}));
vi.mock("@/lib/edgeAvailability", () => ({ isFunctionDeployed: () => false }));
vi.mock("@/lib/requestId", () => ({ invokeEdgeSafe: vi.fn() }));
vi.mock("@/services/loggingService", () => ({ logger: { apiError: vi.fn() } }));
vi.mock("@/services/twoFactorService", () => ({
  twoFactorService: { isTwoFactorEnabled: vi.fn().mockResolvedValue(true), verifyToken: h.verifyToken },
}));
vi.mock("@/integrations/lovable/index", () => ({ lovable: { auth: { signInWithOAuth: vi.fn() } } }));
vi.mock("@/components/auth/AuthScreens", () => ({
  IpCheckingScreen: () => <div>verificando ip</div>,
  IpBlockedScreen: () => <div>ip bloqueado</div>,
  AuthLoadingScreen: () => <div>carregando</div>,
}));
vi.mock("@/components/auth/AuthBranding", () => ({ AuthBranding: () => null, AuthBackground: () => null }));
vi.mock("@/components/auth/GoogleOAuthButton", () => ({ GoogleOAuthButton: () => null }));
vi.mock("@/components/auth/PasskeyLogin", () => ({ PasskeyLogin: () => null }));
vi.mock("@/components/auth/AuthFormContent", () => ({
  AuthFormContent: (p: { view: string; onVerify2FA?: (c: string) => void }) => (
    <div>
      <span data-testid="view">{p.view}</span>
      <button onClick={() => p.onVerify2FA?.("123456")}>verificar codigo</button>
    </div>
  ),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const abrirTelaDoCodigo = async () => {
  render(<MemoryRouter><Auth /></MemoryRouter>);
  await waitFor(() => expect(screen.getByTestId("view").textContent).toBe("2fa-verify"));
};

beforeEach(() => {
  h.ordem.length = 0;
  h.signIn.mockClear();
  h.verifyToken.mockClear();
  h.signOut.mockClear();
  h.verifyToken.mockImplementation(async () => { h.ordem.push("verifyToken"); return true; });
  limparPendencia();
  marcarPendente({ userId: "u1", email: "ana@promo.com", senha: "s3nh4-forte" });
});

describe("login com segundo fator (fail-closed)", () => {
  it("reabre a sessao ANTES de ler user_two_factor e nao libera no escuro", async () => {
    await abrirTelaDoCodigo();

    fireEvent.click(screen.getByRole("button", { name: /verificar codigo/i }));

    await waitFor(() => expect(h.verifyToken).toHaveBeenCalled());
    // Sem sessao a query de user_two_factor volta 0 linhas SEM erro; a ordem
    // prova que o login foi refeito antes da leitura sob RLS.
    expect(h.ordem).toEqual(["signIn", "verifyToken"]);
    expect(h.signIn).toHaveBeenCalledWith("ana@promo.com", "s3nh4-forte");
    // "negar" e o padrao fail-closed: se a linha nao puder ser lida, recusa.
    expect(h.verifyToken).toHaveBeenCalledWith("u1", "123456", "negar");
  });

  it("codigo errado derruba a sessao reaberta", async () => {
    h.verifyToken.mockImplementation(async () => { h.ordem.push("verifyToken"); return false; });
    await abrirTelaDoCodigo();

    fireEvent.click(screen.getByRole("button", { name: /verificar codigo/i }));

    await waitFor(() => expect(h.signOut).toHaveBeenCalled());
    expect(h.ordem).toEqual(["signIn", "verifyToken", "signOut"]);
  });

  it("codigo correto conclui o login sem deslogar de novo", async () => {
    await abrirTelaDoCodigo();

    fireEvent.click(screen.getByRole("button", { name: /verificar codigo/i }));

    await waitFor(() => expect(h.ordem).toContain("verifyToken"));
    expect(h.signOut).not.toHaveBeenCalled();
  });

  it("sem a credencial em memoria recusa sem consultar o banco", async () => {
    await abrirTelaDoCodigo();
    // Simula nova aba / recarga: o estado em memoria morre e a sessao do login
    // pendente nao existe mais, entao nao ha como reabrir para verificar.
    limparPendencia();
    expect(loginPendente()).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /verificar codigo/i }));

    await waitFor(() => expect(screen.getByTestId("view").textContent).toBe("login"));
    expect(h.signIn).not.toHaveBeenCalled();
    expect(h.verifyToken).not.toHaveBeenCalled();
  });
});
