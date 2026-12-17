import "@testing-library/jest-dom/vitest";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import Auth from "@/pages/Auth";

/**
 * Etapa 177 — a tela de login (317 linhas) não tinha teste de render: o único
 * gate era o smoke E2E de /auth. Aqui cobrimos o que é lógica de verdade:
 * qual função do Supabase é chamada no submit, o caminho de credencial
 * inválida (toast + erro inline) e a validação local que evita a chamada de
 * rede. O 2FA, o IP gate e o Google OAuth ficam de fora porque dependem de
 * edge function (comentado em cada caso).
 */

const signInWithPassword = vi.fn();
const signOut = vi.fn();
const signIn = vi.fn();
const signUp = vi.fn();
const checkLockout = vi.fn();
const logFailedAttempt = vi.fn();
const resetAttempts = vi.fn();
const isTwoFactorEnabled = vi.fn();
const toastError = vi.fn();
const toastSuccess = vi.fn();

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      signInWithPassword: (...args: unknown[]) => signInWithPassword(...args),
      signOut: (...args: unknown[]) => signOut(...args),
      onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
    },
  },
}));

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({
    signIn: (...args: unknown[]) => signIn(...args),
    signUp: (...args: unknown[]) => signUp(...args),
    user: null,
    loading: false,
  }),
}));

vi.mock("@/hooks/useLoginLockout", () => ({
  useLoginLockout: () => ({
    isLocked: false,
    failedAttempts: 0,
    checkLockout,
    logFailedAttempt,
    resetAttempts,
    formatRemainingTime: () => "0min",
  }),
}));

vi.mock("@/services/twoFactorService", () => ({
  twoFactorService: {
    isTwoFactorEnabled: (...args: unknown[]) => isTwoFactorEnabled(...args),
  },
}));

vi.mock("@/integrations/lovable/index", () => ({
  lovable: { auth: { signInWithOAuth: vi.fn() } },
}));

vi.mock("@/services/loggingService", () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn(), apiError: vi.fn() },
}));

vi.mock("sonner", () => ({
  toast: {
    error: (...args: unknown[]) => toastError(...args),
    success: (...args: unknown[]) => toastSuccess(...args),
  },
}));

// Só a checagem de senha vazada sai para a rede (HaveIBeenPwned); o resto do
// módulo é real — é o loginSchema que queremos exercitar.
vi.mock("@/lib/authValidations", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/lib/authValidations")>();
  return { ...real, checkPasswordLeaked: vi.fn().mockResolvedValue({ isLeaked: false, occurrences: 0 }) };
});

const renderAuth = () =>
  render(
    <MemoryRouter initialEntries={["/auth"]}>
      <Auth />
    </MemoryRouter>,
  );

/** O gate de IP sai sem rede quando verify-ip não está na allowlist; o form
 *  aparece depois desse efeito. */
const esperarFormulario = async () => {
  await waitFor(() => expect(screen.getByRole("button", { name: "Entrar" })).toBeInTheDocument());
};

beforeEach(() => {
  vi.clearAllMocks();
  checkLockout.mockResolvedValue({ is_locked: false });
  logFailedAttempt.mockResolvedValue(null);
  resetAttempts.mockResolvedValue(undefined);
  isTwoFactorEnabled.mockResolvedValue(false);
  signOut.mockResolvedValue({ error: null });
});

describe("Auth — login", () => {
  it("submit válido chama supabase.auth.signInWithPassword (não o signIn do hook)", async () => {
    signInWithPassword.mockResolvedValue({
      error: null,
      data: { user: { id: "u1" } },
    });
    const user = userEvent.setup();
    renderAuth();
    await esperarFormulario();

    await user.type(screen.getByLabelText(/e-?mail/i), "pessoa@promo.com.br");
    await user.type(screen.getByLabelText("Senha"), "senha-segura-123");
    await user.click(screen.getByRole("button", { name: "Entrar" }));

    await waitFor(() => expect(signInWithPassword).toHaveBeenCalledTimes(1));
    expect(signInWithPassword).toHaveBeenCalledWith({
      email: "pessoa@promo.com.br",
      password: "senha-segura-123",
    });
    // O `signIn` do hook só é usado na verificação de 2FA (Auth.tsx:205).
    expect(signIn).not.toHaveBeenCalled();
    expect(toastSuccess).toHaveBeenCalled();
  });

  it("credencial inválida mostra erro inline e toast", async () => {
    signInWithPassword.mockResolvedValue({
      error: { message: "Invalid login credentials" },
      data: { user: null },
    });
    const user = userEvent.setup();
    renderAuth();
    await esperarFormulario();

    await user.type(screen.getByLabelText(/e-?mail/i), "pessoa@promo.com.br");
    await user.type(screen.getByLabelText("Senha"), "senha-errada-123");
    await user.click(screen.getByRole("button", { name: "Entrar" }));

    await waitFor(() => expect(toastError).toHaveBeenCalled());
    expect(await screen.findByText(/incorretos|incorretas|Credenciais/i)).toBeInTheDocument();
    expect(logFailedAttempt).toHaveBeenCalledWith("Invalid login credentials");
  });

  it("senha curta é barrada pela validação local, sem chamar o Supabase", async () => {
    // Nota: email malformado não chega ao zod — o input é type="email" e a
    // validação nativa do formulário bloqueia o submit antes (comportamento do
    // navegador, não do app). O caminho que depende do loginSchema é a senha.
    const user = userEvent.setup();
    renderAuth();
    await esperarFormulario();

    await user.type(screen.getByLabelText(/e-?mail/i), "pessoa@promo.com.br");
    await user.type(screen.getByLabelText("Senha"), "123");
    await user.click(screen.getByRole("button", { name: "Entrar" }));

    expect(await screen.findByText("Senha deve ter pelo menos 6 caracteres")).toBeInTheDocument();
    expect(signInWithPassword).not.toHaveBeenCalled();
    expect(checkLockout).not.toHaveBeenCalled();
  });
});

describe("Auth — cadastro", () => {
  it("abrir a aba Cadastro e enviar usa o signUp do hook", async () => {
    signUp.mockResolvedValue({ error: null });
    const user = userEvent.setup();
    renderAuth();
    await esperarFormulario();

    await user.click(screen.getByRole("button", { name: "Cadastro" }));
    await user.type(screen.getByLabelText("Nome de exibição"), "Ana");
    await user.type(screen.getByLabelText(/e-?mail/i), "ana@promo.com.br");
    await user.type(screen.getByLabelText("Senha"), "SenhaForte#2026");
    await user.click(screen.getByRole("button", { name: "Criar conta" }));

    await waitFor(() => expect(signUp).toHaveBeenCalled());
    expect(signUp).toHaveBeenCalledWith("ana@promo.com.br", "SenhaForte#2026", "Ana");
    // Cadastro não passa pelo login por senha.
    expect(signInWithPassword).not.toHaveBeenCalled();
  });
});
