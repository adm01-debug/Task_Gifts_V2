import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { createMemoryRouter, RouterProvider, useNavigate } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppShellSkeleton } from "@/components/navigation/AppShellSkeleton";
import { PageShell } from "@/components/navigation/PageShell";
import { atualizarAnuncioDeRota, navegacaoPorClique } from "@/lib/anuncioDeRota";

/**
 * Etapa 143: cada troca de rota e anunciada numa regiao viva persistente
 * (`#route-announcer`) e o foco vai para o <main>, no primeiro mount nao.
 */

vi.mock("@/hooks/useHaptics", () => ({
  useHapticFeedback: () => ({ trigger: vi.fn(), triggerHaptic: vi.fn() }),
  triggerHaptic: vi.fn(),
}));
vi.mock("@/hooks/useSoundFeedback", () => ({ useSoundFeedback: () => ({ playSound: vi.fn() }) }));
vi.mock("sonner", () => ({ toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }) }));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => false }));

function Regiao() {
  return <div id="route-announcer" role="status" aria-live="polite" aria-atomic="true" className="sr-only" />;
}

function Tela({ titulo }: { titulo: string }) {
  const navegar = useNavigate();
  return (
    <PageShell title={titulo}>
      <button type="button" onClick={() => navegar("/ranking")}>Abrir ranking</button>
    </PageShell>
  );
}

function montar(rotaInicial = "/loja") {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const roteador = createMemoryRouter(
    [
      { path: "/loja", element: <Tela titulo="Loja" /> },
      { path: "/ranking", element: <Tela titulo="Ranking" /> },
    ],
    { initialEntries: [rotaInicial] },
  );
  return render(
    <QueryClientProvider client={cliente}>
      <Regiao />
      <RouterProvider router={roteador} />
    </QueryClientProvider>,
  );
}

describe("anuncio da troca de rota e foco no conteudo", () => {
  beforeEach(() => {
    document.title = "Task Gifts";
    document.body.focus();
  });

  it("a regiao viva existe desde o primeiro quadro e anuncia o titulo do PageShell", async () => {
    montar();
    const regiao = document.getElementById("route-announcer");
    expect(regiao).toBeTruthy();
    expect(regiao?.getAttribute("role")).toBe("status");
    expect(regiao?.getAttribute("aria-live")).toBe("polite");
    await waitFor(() => expect(regiao?.textContent).toBe("Página: Loja"));
  });

  it("no primeiro carregamento o foco nao e roubado do navegador", () => {
    montar();
    expect(document.activeElement).not.toBe(document.getElementById("main-content"));
  });

  it("ao navegar para outra tela o titulo e anunciado e o main continua focavel", async () => {
    montar();
    const principal = document.getElementById("main-content")!;
    expect(principal.tabIndex).toBe(-1);
    fireEvent.click(screen.getByRole("button", { name: "Abrir ranking" }));
    // O foco de rota fica no PageTransition (jsdom nao anima); aqui o que e
    // verificavel e o novo conteudo anunciado e o main focavel.
    expect(document.getElementById("main-content")!.tabIndex).toBe(-1);
    await waitFor(() => expect(screen.getByRole("heading", { name: "Ranking" })).toBeTruthy());
    await waitFor(() => expect(document.getElementById("route-announcer")?.textContent).toBe("Página: Ranking"));
  });

  it("o esqueleto de carga tambem e alvo do skip link (etapa 59)", () => {
    const { unmount } = render(<AppShellSkeleton />);
    const alvo = document.getElementById("main-content");
    expect(alvo).toBeTruthy();
    expect(alvo?.dataset.esqueleto).toBe("true");
    expect(alvo?.tabIndex).toBe(-1);
    expect(document.querySelectorAll("#main-content")).toHaveLength(1);
    unmount();
  });

  it("o skip link encontra o main em qualquer tela com PageShell", () => {
    montar();
    expect(document.querySelectorAll("#main-content")).toHaveLength(1);
  });

  it("nao anuncia placeholder nem titulo vazio", () => {
    const regiao = document.getElementById("route-announcer") ?? document.body.appendChild(document.createElement("div"));
    regiao.id = "route-announcer";
    regiao.textContent = "Página: Loja";
    atualizarAnuncioDeRota("Página");
    expect(regiao.textContent).toBe("Página: Loja");
    atualizarAnuncioDeRota("");
    expect(regiao.textContent).toBe("Página: Loja");
  });

  it("clique em botao que muda a URL leva o foco ao main", async () => {
    const principal = document.createElement("main");
    principal.id = "main-content";
    principal.tabIndex = -1;
    document.body.appendChild(principal);
    window.history.replaceState(null, "", "/loja");
    const botao = document.createElement("button");
    document.body.appendChild(botao);
    navegacaoPorClique({ target: botao } as unknown as MouseEvent);
    window.history.replaceState(null, "", "/ranking");
    await waitFor(() => expect(document.activeElement).toBe(principal));
    principal.remove();
    botao.remove();
  });
});
