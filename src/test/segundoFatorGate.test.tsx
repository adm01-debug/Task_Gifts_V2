import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { SegundoFatorGate } from "@/components/auth/SegundoFatorGate";
import type { TwoFactorSettings } from "@/services/twoFactorService";

const verifyToken = vi.fn();

let settings: TwoFactorSettings | undefined;

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ user: { id: "u1", email: "a@b.c" } }),
}));

vi.mock("@/hooks/useTwoFactor", () => ({
  useTwoFactor: () => ({
    settings,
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
