import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { SidebarNavGroup } from "@/components/sidebar/SidebarNavGroup";
import { Circle } from "lucide-react";

const Icon = Circle;

vi.mock("@/lib/routeChunks", () => ({ prefetchRoute: vi.fn() }));

const itens = [
  { icon: Icon, label: "Check-ins", path: "/checkins" },
  { icon: Icon, label: "Estatísticas", path: "/estatisticas" },
];

const montar = (rota: string, collapsed = false) =>
  render(
    <MemoryRouter initialEntries={[rota]}>
      <SidebarNavGroup title="Carreira" icon={Icon} items={itens} collapsed={collapsed} />
    </MemoryRouter>,
  );

beforeEach(() => localStorage.clear());

describe("sidebar: grupos como disclosure", () => {
  it("cabecalho expoe aria-expanded e aria-controls apontando para os itens", async () => {
    const usuario = userEvent.setup();
    montar("/inicio");

    const cabecalho = screen.getByRole("button", { name: /carreira/i });
    expect(cabecalho).toHaveAttribute("aria-expanded", "false");
    const id = cabecalho.getAttribute("aria-controls");
    expect(id).toBeTruthy();
    expect(document.getElementById(id!)).toBeNull();

    await usuario.click(cabecalho);
    expect(cabecalho).toHaveAttribute("aria-expanded", "true");
    const painel = document.getElementById(id!);
    expect(painel).not.toBeNull();
    expect(within(painel!).getByRole("button", { name: "Check-ins" })).toBeInTheDocument();
  });

  it("grupo com a rota atual fica aberto e anuncia aria-disabled", async () => {
    const usuario = userEvent.setup();
    montar("/checkins");

    const cabecalho = screen.getByRole("button", { name: /carreira/i });
    expect(cabecalho).toHaveAttribute("aria-expanded", "true");
    expect(cabecalho).toHaveAttribute("aria-disabled", "true");

    await usuario.click(cabecalho);
    expect(cabecalho).toHaveAttribute("aria-expanded", "true");
  });

  it("na sidebar recolhida o rotulo do icone aparece no foco do teclado", async () => {
    const usuario = userEvent.setup();
    montar("/inicio", true);

    const item = screen.getByRole("button", { name: "Check-ins" });
    await usuario.tab();
    expect(document.activeElement).toBe(item);
    // focus-within liga as classes que revelam o tooltip.
    expect(item.parentElement?.className).toContain("group/sidebar-item");
    const tooltip = document.querySelector('[role="tooltip"]');
    expect(tooltip).toBeTruthy();
  });
});
