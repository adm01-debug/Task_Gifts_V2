import { describe, it, expect, vi, beforeAll } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { MobileBottomNav } from "@/components/mobile/MobileBottomNav";

vi.mock("@/hooks/useHaptics", () => ({
  useHapticFeedback: () => ({ buttonPress: vi.fn(), trigger: vi.fn() }),
  triggerHaptic: vi.fn(),
}));

vi.mock("@/hooks/useOverlayHistory", () => ({
  useOverlayHistory: () => {},
}));

vi.mock("@/hooks/useRBAC", () => ({
  useRBAC: () => ({ isAdmin: false, isManager: false }),
}));

vi.mock("@/hooks/useNotifications", () => ({
  useNotifications: () => ({ unreadCount: 0, notifications: [], isLoading: false, hasUnread: false }),
}));

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
});

const renderNav = () =>
  render(
    <MemoryRouter initialEntries={["/profile"]}>
      <MobileBottomNav />
    </MemoryRouter>,
  );

describe("menu Mais do celular", () => {
  it("abre como dialogo nomeado e coloca o foco dentro", async () => {
    renderNav();

    fireEvent.click(screen.getByRole("button", { name: /mais opções/i }));

    const dialogo = await screen.findByRole("dialog", { name: /menu rápido/i });
    expect(dialogo).toHaveAttribute("aria-modal", "true");
    await waitFor(() => expect(dialogo.contains(document.activeElement)).toBe(true));
  });

  it("Esc fecha e devolve o foco ao botao Mais opcoes", async () => {
    renderNav();
    const gatilho = screen.getByRole("button", { name: /mais opções/i });

    fireEvent.click(gatilho);
    const dialogo = await screen.findByRole("dialog", { name: /menu rápido/i });
    fireEvent.keyDown(dialogo, { key: "Escape" });

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(gatilho));
    expect(gatilho).toHaveAttribute("aria-haspopup", "dialog");
  });

  it("Tab no ultimo item volta para o primeiro (foco preso)", async () => {
    renderNav();
    fireEvent.click(screen.getByRole("button", { name: /mais opções/i }));
    const dialogo = await screen.findByRole("dialog", { name: /menu rápido/i });
    // A transicao de entrada (framer-motion) pode ter focado o primeiro item.
    await waitFor(() => expect(dialogo.contains(document.activeElement)).toBe(true));

    // Ordem real de tabulacao dentro do sheet: fechar, depois cada item.
    const focaveis = Array.from(
      dialogo.querySelectorAll<HTMLElement>('[role="dialog"] button, [role="dialog"] a[href]'),
    ).filter((el) => !el.parentElement?.closest("button, a[href]"));
    expect(focaveis.length).toBeGreaterThan(1);
    const primeiro = focaveis[0];
    const ultimo = focaveis[focaveis.length - 1];

    ultimo.focus();
    fireEvent.keyDown(ultimo, { key: "Tab" });
    expect(document.activeElement).toBe(primeiro);

    fireEvent.keyDown(primeiro, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(ultimo);
  });

  it("botao Fechar visivel fecha o menu e devolve o foco", async () => {
    renderNav();
    const gatilho = screen.getByRole("button", { name: /mais opções/i });
    expect(gatilho).toHaveAttribute("aria-controls", "menu-rapido");

    fireEvent.click(gatilho);
    await screen.findByRole("dialog", { name: /menu rápido/i });
    fireEvent.click(screen.getByRole("button", { name: /fechar menu rápido/i }));

    // O foco volta sem depender da animacao: o no focado pela animacao de saida
    // some depois e tiraria o foco; por isso esperamos a estabilizacao.
    await waitFor(() => expect(document.activeElement).toBe(gatilho));
    // Flaky sob carga: a saida do framer-motion depende de frames reais do
    // requestAnimationFrame, que ficam lentos com a suite inteira em paralelo.
    await waitFor(
      () => expect(screen.queryByRole("dialog")).toBeNull(),
      { timeout: 5000 },
    );
  });
});
