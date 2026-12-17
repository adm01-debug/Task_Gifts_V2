import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, act, cleanup, waitFor, within } from "@testing-library/react";
import { StrictMode } from "react";
import { createMemoryRouter, RouterProvider, useLocation } from "react-router-dom";
import { MobileBottomNav } from "@/components/mobile/MobileBottomNav";

vi.mock("@/hooks/useRBAC", () => ({
  useRBAC: () => ({ isAdmin: false, isManager: false, isLoading: false }),
}));

vi.mock("@/hooks/useHaptics", () => ({
  useHapticFeedback: () => ({ buttonPress: vi.fn(), trigger: vi.fn() }),
  triggerHaptic: vi.fn(),
}));

vi.mock("@/hooks/useNotifications", () => ({
  useNotifications: () => ({ unreadCount: 0, notifications: [], isLoading: false, hasUnread: false }),
}));

function Tela({ nome }: { nome: string }) {
  const { pathname } = useLocation();
  return (
    <div>
      <span data-testid="rota">{`${nome}:${pathname}`}</span>
      <MobileBottomNav />
    </div>
  );
}

function montar(caminho = "/goals") {
  const router = createMemoryRouter(
    [
      { path: "/", element: <Tela nome="dashboard" /> },
      { path: "/goals", element: <Tela nome="metas" /> },
      { path: "/trails", element: <Tela nome="trilhas" /> },
      { path: "/quiz", element: <Tela nome="quiz" /> },
      { path: "*", element: <Tela nome="outra" /> },
    ],
    { initialEntries: ["/", caminho], initialIndex: 1 },
  );
  render(<RouterProvider router={router} />);
  return router;
}

const abrirGaveta = () => fireEvent.click(screen.getByRole("button", { name: /Mais/i }));

const gavetaFechada = () =>
  expect(screen.queryByRole("dialog")).toBeNull();

describe("MobileBottomNav - Voltar do celular fecha a gaveta Mais", () => {
  let back: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    // Cada teste comeca numa pagina limpa: sem isso a pilha de overlay de um
    // teste vaza para o proximo (o react-router nao troca o state global).
    window.history.replaceState({ usr: { overlayBack: [] }, key: "k0", idx: 0 }, "");
    if (window.location.pathname !== "/") window.history.replaceState(null, "", "/");
    // jsdom nao anda o history: `back` aqui remove a entrada do topo e avisa,
    // como o navegador faz (inclusive quando chamado e o router navega logo
    // depois, no mesmo clique).
    back = vi.spyOn(window.history, "back").mockImplementation(() => {
      const estado = window.history.state as { usr?: { overlayBack?: string[] } } | null;
      const pilha = estado?.usr?.overlayBack ?? [];
      if (pilha.length > 0) {
        window.history.replaceState(
          { ...estado, usr: { ...estado?.usr, overlayBack: pilha.slice(0, -1) } },
          "",
        );
      }
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("a gaveta e um dialogo modal e o Esc a fecha", async () => {
    montar();
    expect(screen.queryByRole("dialog")).toBeNull();

    abrirGaveta();
    const gaveta = screen.getByRole("dialog");
    expect(gaveta).toHaveAttribute("aria-modal", "true");

    // AnimatePresence mantem o painel montado durante a saida: espera sumir.
    fireEvent.keyDown(gaveta, { key: "Escape" });
    await waitFor(gavetaFechada);
    // Fechar pelo teclado desfaz a entrada criada (sem Voltar fantasma).
    expect(back).toHaveBeenCalled();
  });

  it("abrir a gaveta empilha uma entrada e fechar pelo backdrop a desfaz", async () => {
    const router = montar();
    abrirGaveta();
    expect(window.history.state.usr.overlayBack).toHaveLength(1);

    // Backdrop = unico irmao do painel com fundo escuro.
    const backdrop = screen.getByRole("dialog").previousElementSibling as HTMLElement;
    expect(backdrop.className).toContain("bg-black/60");
    fireEvent.click(backdrop);

    await waitFor(gavetaFechada);
    expect(router.state.location.pathname).toBe("/goals");
    expect(back).toHaveBeenCalledTimes(1);
  });

  it("tocar um item do menu fecha a gaveta, navega e nao deixa entrada orfa", async () => {
    const router = montar();
    abrirGaveta();
    const gaveta = screen.getByRole("dialog");
    fireEvent.click(within(gaveta).getByRole("link", { name: /^Quiz/i }));

    await waitFor(gavetaFechada);
    expect(router.state.location.pathname).toBe("/quiz");

    expect(window.history.state.usr?.overlayBack ?? []).toHaveLength(0);
  });

  it("StrictMode nao empilha duas entradas para a mesma abertura", () => {
    const router = createMemoryRouter(
      [
        { path: "/goals", element: <Tela nome="metas" /> },
        { path: "*", element: <Tela nome="outra" /> },
      ],
      { initialEntries: ["/goals"] },
    );
    render(
      <StrictMode>
        <RouterProvider router={router} />
      </StrictMode>,
    );
    abrirGaveta();
    expect((window.history.state.usr?.overlayBack ?? []) as string[]).toHaveLength(1);
  });

  it("Voltar do sistema fecha a gaveta sem sair da rota", async () => {
    const router = montar();
    abrirGaveta();
    const antes = router.state.location.pathname;

    // Simula o Voltar: a entrada do overlay sai e o popstate chega.
    window.history.replaceState({ usr: { overlayBack: [] }, key: "k0", idx: 1 }, "");
    act(() => window.dispatchEvent(new PopStateEvent("popstate")));

    await waitFor(gavetaFechada);
    expect(router.state.location.pathname).toBe(antes);
    // O Voltar fechou o overlay: nao desfaz entrada nenhuma (ja foi consumida).
    expect(back).not.toHaveBeenCalled();
  });
});
