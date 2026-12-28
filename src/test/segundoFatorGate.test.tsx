import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { SegundoFatorGate } from "@/components/auth/SegundoFatorGate";
import type { TwoFactorSettings } from "@/services/twoFactorService";

const verifyToken = vi.fn();

let settings: TwoFactorSettings | null | undefined;
let consulta = { isError: false, isPaused: false };
const refetch = vi.fn();

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ user: { id: "u1", email: "a@b.c" } }),
}));

vi.mock("@/hooks/useTwoFactor", () => ({
  useTwoFactor: () => ({
    settings,
    ...consulta,
    refetch,
    verifyToken,
    isVerifyingToken: false,
  }),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { auth: { signOut: vi.fn().mockResolvedValue({ error: null }) } },
}));

vi.mock("@/services/loggingService", () => ({
  logger: { apiError: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

function settingsDe(over: Partial<TwoFactorSettings>): TwoFactorSettings {
  return {
    is_enabled: true,
    verified_at: new Date().toISOString(),
    recovery_codes_left: 8,
    locked_until: null,
    session_verified: false,
    ...over,
  };
}

describe("SegundoFatorGate", () => {
  beforeEach(() => {
    verifyToken.mockReset();
    refetch.mockReset();
    consulta = { isError: false, isPaused: false };
  });

  const montar = () =>
    render(
      <MemoryRouter>
        <SegundoFatorGate>
          <p>conteudo protegido</p>
        </SegundoFatorGate>
      </MemoryRouter>,
    );

  it("enquanto a consulta carrega a tela protegida nao renderiza", () => {
    settings = undefined;
    montar();
    expect(screen.queryByText("conteudo protegido")).not.toBeInTheDocument();
    expect(screen.queryByTestId("error-state")).not.toBeInTheDocument();
  });

  it.each([
    ["erro na consulta", { isError: true, isPaused: false }, undefined],
    ["sem conexao", { isError: false, isPaused: true }, undefined],
    ["resposta sem estado", { isError: false, isPaused: false }, null],
  ])("%s: falha fechado com 'tentar de novo' e 'sair'", (_nome, estado, resposta) => {
    settings = resposta;
    consulta = estado;
    montar();
    expect(screen.queryByText("conteudo protegido")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Tentar de novo/ }));
    expect(refetch).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Sair" })).toBeInTheDocument();
  });

  it("refetch que falha com resposta em cache nao bloqueia a tela", () => {
    settings = settingsDe({ session_verified: true });
    consulta = { isError: true, isPaused: false };
    montar();
    expect(screen.getByText("conteudo protegido")).toBeInTheDocument();
  });

  it("conta sem fator inscrito ve a tela normalmente", () => {
    settings = settingsDe({ is_enabled: false, session_verified: true });
    render(
      <SegundoFatorGate>
        <p>conteudo protegido</p>
      </SegundoFatorGate>,
    );
    expect(screen.getByText("conteudo protegido")).toBeInTheDocument();
  });

  it("sessao que ja apresentou o codigo nao e barrada", () => {
    settings = settingsDe({ session_verified: true });
    render(
      <SegundoFatorGate>
        <p>conteudo protegido</p>
      </SegundoFatorGate>,
    );
    expect(screen.getByText("conteudo protegido")).toBeInTheDocument();
  });

  it("sessao sem o codigo mostra o pedido e esconde o conteudo", () => {
    settings = settingsDe({ session_verified: false });
    render(
      <SegundoFatorGate>
        <p>conteudo protegido</p>
      </SegundoFatorGate>,
    );
    expect(screen.queryByText("conteudo protegido")).not.toBeInTheDocument();
    expect(screen.getByText("Verificação em duas etapas")).toBeInTheDocument();
  });

  it("codigo correto libera com padrao negar", async () => {
    settings = settingsDe({ session_verified: false });
    verifyToken.mockResolvedValue(true);

    render(
      <SegundoFatorGate>
        <p>conteudo protegido</p>
      </SegundoFatorGate>,
    );

    const campos = screen.getAllByRole("textbox");
    fireEvent.change(campos[0], { target: { value: "123456" } });

    await waitFor(() => {
      expect(verifyToken).toHaveBeenCalledWith({
        userId: "u1",
        token: "123456",
        padraoSem2FA: "negar",
      });
    });
  });

  it("codigo errado mantem a sessao barrada", async () => {
    settings = settingsDe({ session_verified: false });
    verifyToken.mockResolvedValue(false);

    render(
      <SegundoFatorGate>
        <p>conteudo protegido</p>
      </SegundoFatorGate>,
    );

    const campos = screen.getAllByRole("textbox");
    fireEvent.change(campos[0], { target: { value: "000000" } });

    await waitFor(() => expect(verifyToken).toHaveBeenCalled());
    expect(screen.queryByText("conteudo protegido")).not.toBeInTheDocument();
  });
});
