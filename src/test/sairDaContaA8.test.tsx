import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";

/**
 * Anexo A8: sair da conta pelo menu do celular nao avisava quando havia
 * trabalho nao salvo (o texto digitado era perdido) e nao confirmava o
 * resultado. A guarda de navegacao diz se a tela tem pendencia.
 */

const sair = vi.fn(async () => {});
const toastSucesso = vi.fn();
const toastErro = vi.fn();
vi.mock("sonner", () => ({
  toast: { success: (m: string) => toastSucesso(m), error: (m: string) => toastErro(m) },
}));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ signOut: sair }) }));
vi.mock("@/hooks/useProfiles", () => ({ useCurrentProfile: () => ({ data: null }) }));
// A gaveta le os nomes de nivel pelo react-query; aqui o teste e da saida.
vi.mock("@/hooks/useNivelCatalogo", () => ({ useNivelCatalogo: () => [] }));
vi.mock("@/hooks/useRBAC", () => ({ useRBAC: () => ({ isAdmin: false, isManager: false }) }));
vi.mock("@/hooks/useI18n", () => ({ useTraducaoSegura: () => ({ t: (k: string) => k, locale: "pt-BR" }) }));
vi.mock("@/hooks/useHistoryModal", () => ({
  useHistoryModal: () => ({ fechar: vi.fn(), descartarEntrada: vi.fn() }),
}));
vi.mock("@/components/sidebar/menus", () => ({ categoriasDoMenu: () => [] }));
vi.mock("@/components/GlobalSearch", () => ({ GlobalSearch: () => null }));
vi.mock("@/components/AICoachDialog", () => ({ AICoachDialog: () => null }));
vi.mock("@/components/ThemeToggle", () => ({ ThemeToggle: () => null }));
vi.mock("@/components/ui/drawer", () => ({
  Drawer: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DrawerClose: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DrawerContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DrawerHeader: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DrawerTitle: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

const guarda = {
  registrarSaidaPendente: vi.fn(),
  temSaidaBloqueada: vi.fn(() => false),
  tentarSaida: vi.fn(() => false),
  continuarNavegacao: vi.fn(),
  cancelarNavegacao: vi.fn(),
  registrarInterceptador: vi.fn(() => () => {}),
};
vi.mock("@/contexts/NavigationGuardContext", () => ({
  useNavigationGuardContext: () => guarda,
}));

import { MobileDrawer } from "@/components/MobileDrawer";

const montar = () =>
  render(
    <MemoryRouter>
      <MobileDrawer open onClose={vi.fn()} />
    </MemoryRouter>,
  );

describe("sair da conta no menu do celular", () => {
  beforeEach(() => {
    sair.mockClear();
    toastSucesso.mockClear();
    toastErro.mockClear();
    guarda.registrarSaidaPendente.mockClear();
    guarda.temSaidaBloqueada.mockReturnValue(false);
  });

  it("sai direto e confirma o resultado quando nao ha pendencia", async () => {
    montar();
    await userEvent.click(screen.getByRole("button", { name: /sair/i }));

    await waitFor(() => expect(sair).toHaveBeenCalledTimes(1));
    expect(screen.queryByText("Sair da conta agora?")).not.toBeInTheDocument();
    expect(toastSucesso).toHaveBeenCalledWith("Até logo! 👋");
  });

  it("pede confirmacao quando a tela tem trabalho nao salvo", async () => {
    guarda.temSaidaBloqueada.mockReturnValue(true);
    montar();
    await userEvent.click(screen.getByRole("button", { name: /sair/i }));

    expect(await screen.findByText("Sair da conta agora?")).toBeInTheDocument();
    expect(sair).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole("button", { name: "Sair mesmo assim" }));
    await waitFor(() => expect(sair).toHaveBeenCalledTimes(1));
    expect(guarda.registrarSaidaPendente).toHaveBeenCalledWith(true);
  });

  it("continuar na tela nao desloga", async () => {
    guarda.temSaidaBloqueada.mockReturnValue(true);
    montar();
    await userEvent.click(screen.getByRole("button", { name: /sair/i }));
    await userEvent.click(await screen.findByRole("button", { name: "Continuar aqui" }));

    expect(sair).not.toHaveBeenCalled();
    expect(guarda.registrarSaidaPendente).toHaveBeenCalledWith(false);
  });
});
