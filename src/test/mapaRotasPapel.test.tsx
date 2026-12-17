import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { routeManifest } from "@/lib/routes";
import {
  categoriasDoMenu,
  filtrarPorPapel,
  navCategories,
  rotaLiberadaPara,
} from "@/components/sidebar/menus";

const papeis = vi.hoisted(() => ({ isAdmin: false, isManager: false }));
vi.mock("@/hooks/useRBAC", () => ({
  useRBAC: () => ({ ...papeis, hasRole: () => papeis.isAdmin, isLoading: false }),
}));
vi.mock("@/hooks/useHaptics", () => ({ useHapticFeedback: () => ({ buttonPress: vi.fn() }) }));
vi.mock("@/hooks/useNotifications", () => ({
  useNotifications: () => ({ unreadCount: 0, notifications: [], isLoading: false, hasUnread: false }),
}));

import { MobileBottomNav } from "@/components/mobile/MobileBottomNav";

const colaborador = { isAdmin: false, isManager: false };
const gestor = { isAdmin: false, isManager: true };
const admin = { isAdmin: true, isManager: true };

const caminhos = <T extends { items: { path: string }[] }>(categorias: T[]) =>
  categorias.flatMap((c) => c.items.map((i) => i.path));

describe("Manifesto de rotas como fonte unica de papel (etapa 48)", () => {
  it("as rotas protegidas por papel declaram minRole no manifesto", () => {
    expect(routeManifest["/admin"]?.minRole).toBe("admin");
    expect(routeManifest["/loja/admin"]?.minRole).toBe("admin");
    expect(routeManifest["/reports"]?.minRole).toBe("manager");
    expect(routeManifest["/loja"]?.minRole).toBeUndefined();
  });

  it("rotaLiberadaPara respeita admin > manager > colaborador", () => {
    expect(rotaLiberadaPara(undefined, colaborador)).toBe(true);
    expect(rotaLiberadaPara("admin", colaborador)).toBe(false);
    expect(rotaLiberadaPara("admin", gestor)).toBe(false);
    expect(rotaLiberadaPara("admin", admin)).toBe(true);
    expect(rotaLiberadaPara("manager", gestor)).toBe(true);
    expect(rotaLiberadaPara("manager", admin)).toBe(true);
  });

  it("o menu lateral nunca mostra item que o colaborador nao pode abrir", () => {
    const visivel = caminhos(categoriasDoMenu(colaborador));
    const proibidos = visivel.filter((p) => routeManifest[p]?.minRole);
    expect(proibidos).toEqual([]);
    expect(visivel).toContain("/loja");
  });

  it("o filtro remove categorias que ficariam vazias, sem alterar a fonte", () => {
    const fonte = [{ title: "X", icon: () => null, defaultOpen: true, items: [{ path: "/admin", icon: () => null, label: "Admin" }] }];
    expect(filtrarPorPapel(fonte, colaborador)).toEqual([]);
    expect(navCategories.length).toBeGreaterThan(0);
    expect(fonte).toHaveLength(1);
  });

  it("barra 'Mais' do colaborador nao tem Painel admin; do admin tem", async () => {
    papeis.isAdmin = false;
    papeis.isManager = false;
    const { unmount } = render(
      <MemoryRouter initialEntries={["/"]}>
        <MobileBottomNav />
      </MemoryRouter>,
    );
    // Abre a gaveta "Mais".
    fireEvent.click(screen.getByLabelText(/mais/i));
    await screen.findByText("Menu rápido");
    expect(screen.queryByText("Painel admin")).toBeNull();
    unmount();

    papeis.isAdmin = true;
    papeis.isManager = true;
    render(
      <MemoryRouter initialEntries={["/"]}>
        <MobileBottomNav />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByLabelText(/mais/i));
    await screen.findByText("Menu rápido");
    expect(screen.getByText("Painel admin")).toBeTruthy();
  });
});
