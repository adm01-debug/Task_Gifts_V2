import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { I18nProvider } from "@/hooks/useI18n";
import { translations } from "@/i18n/translations";
import { AuthFormContent } from "@/components/auth/AuthFormContent";

const valorDoIdioma = (locale: "pt-BR" | "en-US") => ({
  locale,
  setLocale: () => {},
  t: translations[locale],
  formatNumber: (v: number) => String(v),
  formatDate: () => "",
  formatRelativeTime: () => "",
  supportedLocales: ["pt-BR", "en-US", "es-ES"] as const,
});

function montar(locale: "pt-BR" | "en-US", view: "login" | "signup") {
  const props = {
    view,
    email: "",
    setEmail: () => {},
    password: "",
    setPassword: () => {},
    displayName: "",
    setDisplayName: () => {},
    showPassword: false,
    setShowPassword: () => {},
    errors: {},
    setErrors: () => {},
    loading: false,
    isLocked: false,
    failedAttempts: 0,
    formatRemainingTime: () => "0",
    onSubmit: () => {},
    onVerify2FA: async () => true,
    onCancel2FA: () => {},
    verifying2FA: false,
  };
  return render(
    <MemoryRouter>
      <I18nProvider value={valorDoIdioma(locale) as never}>
        <AuthFormContent {...props} />
      </I18nProvider>
    </MemoryRouter>,
  );
}

describe("etapa 90 — Auth segue o idioma escolhido", () => {
  it("em en-US o formulario de entrada fica em ingles", () => {
    montar("en-US", "login");
    expect(screen.getByLabelText("Email")).toBeTruthy();
    expect(screen.getByLabelText("Password")).toBeTruthy();
    expect(screen.getByRole("button", { name: /login/i })).toBeTruthy();
    expect(screen.getByText(/forgot password/i)).toBeTruthy();
  });

  it("em pt-BR continua em portugues", () => {
    montar("pt-BR", "login");
    expect(screen.getByLabelText("E-mail")).toBeTruthy();
    expect(screen.getByLabelText("Senha")).toBeTruthy();
    expect(screen.getByRole("button", { name: /entrar/i })).toBeTruthy();
  });

  it("cadastro em en-US traduz nome e botao", () => {
    montar("en-US", "signup");
    expect(screen.getByLabelText("Display name")).toBeTruthy();
    expect(screen.getByRole("button", { name: /create account/i })).toBeTruthy();
  });
});
