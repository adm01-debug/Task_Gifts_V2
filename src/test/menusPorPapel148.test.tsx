import { describe, it, expect, vi, beforeAll } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { MobileBottomNav } from "@/components/mobile/MobileBottomNav";
import { MobileDrawer } from "@/components/MobileDrawer";
import { categoriasDoMenu, itensDoMenuMaisPara } from "@/components/sidebar/menus";
import { rotasDaBarraInferior } from "@/lib/routes";

const papeis = vi.hoisted(() => ({ isAdmin: false, isManager: false }));

vi.mock("@/hooks/useHaptics", () => ({
  useHapticFeedback: () => ({ buttonPress: vi.fn(), trigger: vi.fn() }),
  triggerHaptic: vi.fn(),
}));

vi.mock("@/hooks/useOverlayHistory", () => ({
  useOverlayHistory: () => {},
}));

vi.mock("@/hooks/useRBAC", () => ({
  useRBAC: () => ({ ...papeis }),
}));

vi.mock("@/hooks/useProfiles", () => ({
  useCurrentProfile: () => ({ data: { display_name: "Teste", level: 1, xp: 0, streak: 0, coins: 0 } }),
}));

// A gaveta le os nomes de nivel pelo react-query; aqui o teste e de menu.
vi.mock("@/hooks/useNivelCatalogo", () => ({ useNivelCatalogo: () => [] }));

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ signOut: vi.fn() }),
}));

vi.mock("@/components/GlobalSearch", () => ({ GlobalSearch: () => null }));
vi.mock("@/components/AICoachDialog", () => ({ AICoachDialog: () => null }));
vi.mock("@/components/ThemeToggle", () => ({ ThemeToggle: () => null }));

vi.mock("@/hooks/useNotifications", () => ({
  useNotifications: () => ({ unreadCount: 0, notifications: [], isLoading: false, hasUnread: false }),
}));

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
});

const caminhos = (raiz: HTMLElement) =>
  [...raiz.querySelectorAll("a[href]")].map((a) => a.getAttribute("href") ?? "");

describe("Menus por papel (etapa 148)", () => {
  it("Loja esta na barra inferior do celular", () => {
    expect(rotasDaBarraInferior().map((rota) => rota.path)).toContain("/loja");
  });

  it("colaborador comum nao recebe link de admin em nenhuma das tres listas", () => {
    papeis.isAdmin = false;
    papeis.isManager = false;

    const doLateral = categoriasDoMenu(papeis).flatMap((c) => c.items.map((i) => i.path));
    const doMais = itensDoMenuMaisPara(papeis).map((i) => i.path);
    for (const lista of [doLateral, doMais, rotasDaBarraInferior().map((r) => r.path)]) {
      expect(lista).not.toContain("/admin");
      expect(lista).not.toContain("/audit");
      expect(lista).not.toContain("/analytics");
    }
  });

  it("gaveta do celular nao mostra link de admin para colaborador comum", () => {
    papeis.isAdmin = false;
    papeis.isManager = false;
    render(
      <MemoryRouter initialEntries={["/"]}>
        <MobileDrawer open onClose={() => {}} />
      </MemoryRouter>,
    );

    const links = caminhos(document.body);
    expect(links).toContain("/loja");
    expect(links).not.toContain("/admin");
    expect(links).not.toContain("/audit");
    expect(links).not.toContain("/analytics");
  });

  it("admin ve os itens de admin no menu Mais", () => {
    papeis.isAdmin = true;
    papeis.isManager = true;
    const { container } = render(
      <MemoryRouter initialEntries={["/profile"]}>
        <MobileBottomNav />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole("button", { name: /mais opções/i }));
    expect(caminhos(container)).toContain("/admin");
  });
});
