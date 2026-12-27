import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

/**
 * Perfis de acesso em /admin/permissions.
 *
 * Os cartões de perfil eram `Card` (div pura) com `onClick` e nada focável
 * dentro. Dois defeitos no mesmo cartão:
 *   1. escolher um perfil só funcionava com mouse — e como o editor de
 *      permissões só aparece DEPOIS de escolher, um admin que navega por
 *      teclado não conseguia abrir nem revisar permissão nenhuma;
 *   2. o perfil escolhido era sinalizado só por `ring-2 ring-primary`, sem
 *      `aria-pressed` nem texto: para leitor de tela os três cartões eram
 *      idênticos, e quem não distingue a cor não via qual estava ativo.
 * WCAG 2.1.1 (teclado) e 1.4.1 (não usar só cor).
 */

const perfis = [
  { id: "r1", key: "admin", name: "Administrador", description: "Acesso total", level: 100, is_system: true, color: "#ff0000" },
  { id: "r2", key: "manager", name: "Gestor", description: "Gerencia o time", level: 50, is_system: false, color: "#00ff00" },
  { id: "r3", key: "user", name: "Colaborador", description: "Acesso padrão", level: 10, is_system: false, color: "#0000ff" },
];

vi.mock("@/hooks/usePermissions", () => ({
  usePermissions: () => ({
    permissions: [],
    roles: perfis,
    isLoading: false,
    getRolePermissions: vi.fn().mockResolvedValue([]),
  }),
}));
vi.mock("@/services/rbacService", () => ({
  rbacService: { setRolePermissions: vi.fn().mockResolvedValue(undefined) },
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const comProviders = (no: React.ReactNode) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{no}</QueryClientProvider>);
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe.each([
  ["RolePermissionsManager", () => import("@/components/admin/RolePermissionsManager").then((m) => m.RolePermissionsManager)],
  ["PermissionsManager", () => import("@/components/admin/PermissionsManager").then((m) => m.PermissionsManager)],
])("%s: perfil de acesso escolhido pelo teclado", (_nome, carregar) => {
  it("cada perfil é um botão com estado de pressionado", async () => {
    const Componente = await carregar();
    comProviders(<Componente />);

    const botoes = perfis.map((perfil) =>
      screen.getByRole("button", { name: new RegExp(perfil.name, "i") }),
    );

    // Nenhum escolhido ainda: os três dizem que não estão pressionados — e
    // "dizem" é o ponto; antes não havia estado nenhum para ler.
    botoes.forEach((botao) => expect(botao).toHaveAttribute("aria-pressed", "false"));
  });

  it("Enter escolhe o perfil e o estado muda de verdade", async () => {
    const Componente = await carregar();
    const usuario = userEvent.setup();
    comProviders(<Componente />);

    const gestor = screen.getByRole("button", { name: /Gestor/i });
    gestor.focus();
    expect(document.activeElement).toBe(gestor);

    await usuario.keyboard("{Enter}");

    expect(screen.getByRole("button", { name: /Gestor/i })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: /Administrador/i })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });

  it("o anel colorido deixou de ser o único sinal da escolha", async () => {
    const Componente = await carregar();
    const usuario = userEvent.setup();
    comProviders(<Componente />);

    await usuario.click(screen.getByRole("button", { name: /Colaborador/i }));

    const escolhido = screen.getByRole("button", { name: /Colaborador/i });
    expect(escolhido).toHaveAttribute("aria-pressed", "true");
    // O anel continua, mas agora é reforço do estado, não a única pista.
    expect(escolhido.closest(".ring-2")).not.toBeNull();
  });
});
