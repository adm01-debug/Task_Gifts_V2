import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { AuthFormContent } from "@/components/auth/AuthFormContent";

const propsBase = {
  setEmail: vi.fn(),
  setPassword: vi.fn(),
  setDisplayName: vi.fn(),
  setShowPassword: vi.fn(),
  setErrors: vi.fn(),
  loading: false,
  isLocked: false,
  failedAttempts: 0,
  formatRemainingTime: () => "0:00",
  onSubmit: vi.fn(),
  onVerify2FA: vi.fn(async () => true),
  onCancel2FA: vi.fn(),
  verifying2FA: false,
};

const renderForm = (extra = {}) =>
  render(
    <MemoryRouter>
      <AuthFormContent
        view="login"
        email=""
        password=""
        displayName=""
        showPassword={false}
        errors={{}}
        {...propsBase}
        {...extra}
      />
    </MemoryRouter>,
  );

describe("formulario de entrada acessivel", () => {
  it("rotula email e senha e preenche o autocomplete do login", () => {
    renderForm();

    const email = screen.getByLabelText(/e-?mail/i);
    const senha = screen.getByLabelText(/^senha$/i);
    expect(email).toHaveAttribute("autocomplete", "email");
    expect(senha).toHaveAttribute("autocomplete", "current-password");
  });

  it("usa new-password no cadastro", () => {
    renderForm({ view: "signup" });
    expect(screen.getByLabelText(/^senha$/i)).toHaveAttribute("autocomplete", "new-password");
  });

  it("liga o erro ao campo e leva o foco ao primeiro campo invalido", () => {
    const { rerender } = renderForm();

    rerender(
      <MemoryRouter>
        <AuthFormContent
          view="login"
          email=""
          password=""
          displayName=""
          showPassword={false}
          errors={{ email: "Email é obrigatório" }}
          {...propsBase}
        />
      </MemoryRouter>,
    );

    const email = screen.getByLabelText(/e-?mail/i);
    expect(email).toHaveAttribute("aria-invalid", "true");
    expect(email.getAttribute("aria-describedby")).toBeTruthy();
    expect(document.getElementById(email.getAttribute("aria-describedby")!)).toHaveTextContent(
      "Email é obrigatório",
    );
    expect(document.activeElement).toBe(email);
  });

  it("mostra o erro do nome de exibicao no cadastro", () => {
    renderForm({ view: "signup", errors: { displayName: "Nome deve ter pelo menos 2 caracteres" } });
    expect(screen.getByText("Nome deve ter pelo menos 2 caracteres")).toBeInTheDocument();
    expect(screen.getByLabelText(/nome de exibição/i)).toHaveAttribute("aria-invalid", "true");
  });

  it("Enter no formulario chama o envio", () => {
    renderForm();
    fireEvent.submit(screen.getByRole("button", { name: /entrar/i }).closest("form")!);
    expect(propsBase.onSubmit).toHaveBeenCalled();
  });

  it("avisa quando a consulta de bloqueio falhou, sem travar o login", () => {
    renderForm({ lockoutIndisponivel: true });

    expect(screen.getByText(/não foi possível consultar o status de bloqueio/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /entrar/i })).not.toBeDisabled();
  });

  it("nao mostra o aviso de bloqueio indisponivel quando a consulta respondeu", () => {
    renderForm({ lockoutIndisponivel: false });
    expect(
      screen.queryByText(/não foi possível consultar o status de bloqueio/i),
    ).not.toBeInTheDocument();
  });
});
