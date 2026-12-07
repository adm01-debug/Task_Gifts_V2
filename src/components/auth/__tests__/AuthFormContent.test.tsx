import "@testing-library/jest-dom/vitest";
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { useState } from "react";
import { AuthFormContent } from "@/components/auth/AuthFormContent";

/**
 * Etapa 177 — o form de auth é a única porta de entrada do app; o botão de
 * submit precisa ficar travado enquanto a requisição roda e enquanto o lockout
 * por tentativas estiver ativo. Sem isso o usuário dispara login em duplicidade.
 */

const Harness = ({
  loading = false,
  isLocked = false,
  view = "login" as "login" | "signup",
  onSubmit = vi.fn(),
}: {
  loading?: boolean;
  isLocked?: boolean;
  view?: "login" | "signup";
  onSubmit?: (e: React.FormEvent) => void;
}) => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  return (
    <MemoryRouter>
      <AuthFormContent
        view={view}
        email={email}
        setEmail={setEmail}
        password={password}
        setPassword={setPassword}
        displayName={displayName}
        setDisplayName={setDisplayName}
        showPassword={showPassword}
        setShowPassword={setShowPassword}
        errors={errors}
        setErrors={setErrors}
        loading={loading}
        isLocked={isLocked}
        failedAttempts={0}
        formatRemainingTime={() => "0min"}
        onSubmit={onSubmit}
        onVerify2FA={vi.fn().mockResolvedValue(true)}
        onCancel2FA={vi.fn()}
        verifying2FA={false}
      />
    </MemoryRouter>
  );
};

describe("AuthFormContent", () => {
  // Com loading o botão só mostra o spinner (sem texto acessível) e com lockout
  // mostra "Aguarde Nmin" — por isso o alvo é o submit, não o nome.
  const submit = (container: HTMLElement) =>
    container.querySelector('button[type="submit"]') as HTMLButtonElement;

  it("submit fica desabilitado enquanto loading", () => {
    const { container } = render(<Harness loading />);
    expect(submit(container)).toBeDisabled();
  });

  it("submit fica desabilitado com a conta travada no login", () => {
    const { container } = render(<Harness isLocked />);
    expect(submit(container)).toBeDisabled();
    expect(container.querySelector('button[type="submit"]')).toHaveTextContent(/Aguarde/);
  });

  it("submit habilitado no caminho normal e dispara onSubmit", async () => {
    const onSubmit = vi.fn((e: React.FormEvent) => e.preventDefault());
    const user = userEvent.setup();
    render(<Harness onSubmit={onSubmit} />);
    const botao = screen.getByRole("button", { name: "Entrar" });
    expect(botao).toBeEnabled();
    await user.click(botao);
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it("lockout não trava o cadastro (isLocked só vale no login)", () => {
    render(<Harness view="signup" isLocked />);
    expect(screen.getByRole("button", { name: "Criar conta" })).toBeEnabled();
  });
});
