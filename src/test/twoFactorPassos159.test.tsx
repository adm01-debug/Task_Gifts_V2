import { describe, it, expect, vi, beforeEach, beforeAll } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { TwoFactorSetup } from "@/components/auth/TwoFactorSetup";

const estado = vi.hoisted(() => ({
  isEnabled: false,
  isValidCode: true,
  verifyCalls: [] as string[],
}));

vi.mock("@/hooks/useTwoFactor", () => ({
  useTwoFactor: () => ({
    isLoading: false,
    isEnabled: estado.isEnabled,
    setup: vi.fn().mockResolvedValue(undefined),
    isSettingUp: false,
    setupData: {
      secret: "JBSWY3DPEHPK3PXP",
      qrCodeUrl: "otpauth://totp/GameficaRH:teste@exemplo.com?secret=JBSWY3DPEHPK3PXP",
      backupCodes: ["AAAA-1111", "BBBB-2222", "CCCC-3333", "DDDD-4444"],
    },
    verifyAndEnable: (codigo: string, opcoes?: { onSuccess?: (ok: boolean) => void }) => {
      estado.verifyCalls.push(codigo);
      opcoes?.onSuccess?.(estado.isValidCode);
    },
    isVerifying: false,
    disable: vi.fn(),
    isDisabling: false,
  }),
}));

vi.mock("@/components/security/ReauthProvider", () => ({
  useReauth: () => ({ requireReauth: (_a: string, cb: () => void) => cb(), isReauthenticating: false }),
  ReauthProvider: ({ children }: { children: React.ReactNode }) => children,
}));

vi.mock("qrcode", () => ({ default: { toDataURL: vi.fn().mockResolvedValue("data:image/png;base64,xxx") } }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/services/loggingService", () => ({ logger: { apiError: vi.fn() } }));

// O input-otp mede o campo com elementFromPoint; o jsdom nao implementa e o
// erro so estoura no fim da corrida da suíte inteira.
beforeAll(() => {
  if (!document.elementFromPoint) {
    Object.defineProperty(document, "elementFromPoint", { value: () => null, writable: true });
  }
});

const abrir = async () => {
  render(<TwoFactorSetup />);
  fireEvent.click(screen.getByRole("button", { name: /Configurar 2FA/i }));
  await screen.findByRole("status", { name: /Passo 1 de 3/i });
};

const digitar = (codigo: string) => {
  const campo = screen.getByRole("textbox", { name: /Código do aplicativo/i });
  fireEvent.change(campo, { target: { value: codigo } });
};

describe("ativação do 2FA em 3 passos (etapa 159)", () => {
  beforeEach(() => {
    estado.isEnabled = false;
    estado.isValidCode = true;
    estado.verifyCalls = [];
  });

  it("mostra os passos numerados e o progresso", async () => {
    await abrir();
    expect(screen.getByRole("status", { name: /Passo 1 de 3/i })).toHaveTextContent(/Escanear/);
    const progresso = screen.getByRole("navigation", { name: /Progresso da configuração/i });
    expect(progresso).toHaveTextContent(/Escanear/);
    expect(progresso).toHaveTextContent(/Confirmar código/);
    expect(progresso).toHaveTextContent(/Guardar códigos/);
    // Chave manual disponível para quem não consegue escanear.
    expect(screen.getByText("JBSWY3DPEHPK3PXP")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Já escaneei/i }));
    expect(screen.getByRole("status", { name: /Passo 2 de 3/i })).toBeInTheDocument();
  });

  it("envia o código sozinho ao completar 6 dígitos e vai para o passo 3", async () => {
    await abrir();
    fireEvent.click(screen.getByRole("button", { name: /Já escaneei/i }));
    digitar("123456");

    const confirmado = await screen.findByRole("status", { name: /Passo 3 de 3/i });
    expect(confirmado).toHaveTextContent(/Guardar códigos/);
    expect(estado.verifyCalls).toEqual(["123456"]);
    // Códigos de backup aparecem para guardar.
    expect(screen.getByRole("list", { name: /Códigos de backup/i })).toHaveTextContent("AAAA-1111");
  });

  it("código inválido volta para o passo 2 com a explicação", async () => {
    estado.isValidCode = false;
    await abrir();
    fireEvent.click(screen.getByRole("button", { name: /Já escaneei/i }));
    digitar("000000");

    expect(await screen.findByRole("alert")).toHaveTextContent(/Código inválido/i);
    expect(screen.getByRole("status", { name: /Passo 2 de 3/i })).toBeInTheDocument();
  });

  it("só conclui depois de marcar que guardou os códigos", async () => {
    await abrir();
    fireEvent.click(screen.getByRole("button", { name: /Já escaneei/i }));
    digitar("123456");
    await screen.findByRole("status", { name: /Passo 3 de 3/i });

    const concluir = screen.getByRole("button", { name: /^Concluir$/i });
    expect(concluir).toBeDisabled();
    fireEvent.click(screen.getByLabelText(/Guardei meus códigos/i));
    expect(concluir).toBeEnabled();
    fireEvent.click(concluir);
    await waitFor(() => expect(screen.queryByRole("status", { name: /Passo 3 de 3/i })).toBeNull());
  });

  it("cancelar no meio pede confirmação antes de sair", async () => {
    await abrir();
    fireEvent.click(screen.getByRole("button", { name: /^Cancelar$/i }));

    expect(await screen.findByText(/Sair sem ativar o 2FA/i, {}, { timeout: 3000 })).toBeInTheDocument();
    expect(screen.getByText(/escanear um novo código/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Continuar configurando/i }));
    expect(screen.getByRole("status", { name: /Passo 1 de 3/i })).toBeInTheDocument();
  });
});
