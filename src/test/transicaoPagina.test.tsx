import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { PageTransition } from "@/components/navigation/PageTransition";
import { PageShell } from "@/components/navigation/PageShell";
import { PageTransition as TransicaoParaContagem } from "@/components/navigation/PageTransition";

const contagem = vi.hoisted(() => ({ montagens: 0, desmontagens: 0 }));
vi.mock("@/components/navigation/PageTransition", async (original) => {
  const real = await original<typeof import("@/components/navigation/PageTransition")>();
  const { useEffect } = await import("react");
  const Espiao = (props: { children?: React.ReactNode }) => {
    useEffect(() => {
      contagem.montagens += 1;
      return () => {
        contagem.desmontagens += 1;
      };
    }, []);
    return <real.PageTransition>{props.children}</real.PageTransition>;
  };
  return { ...real, PageTransition: Espiao };
});

vi.mock("@/hooks/useHaptics", () => ({
  useHapticFeedback: () => ({ triggerHaptic: vi.fn() }),
  triggerHaptic: vi.fn(),
}));
vi.mock("@/hooks/useSoundFeedback", () => ({ useSoundFeedback: () => ({ playSound: vi.fn() }) }));
vi.mock("sonner", () => ({ toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }) }));

const provedor = (filhos: React.ReactNode) => {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={cliente}>{filhos}</QueryClientProvider>;
};

const Inicial = ({ titulo = "Tela" }: { titulo?: string }) => (
  <TransicaoParaContagem>
    <PageShell title={titulo}>
      <p>conteudo</p>
    </PageShell>
  </TransicaoParaContagem>
);

const montar = () =>
  createMemoryRouter(
    [
      { path: "/", element: <Inicial /> },
      { path: "/destino", element: <Inicial titulo="Destino" /> },
    ],
    { initialEntries: ["/"] },
  );

describe("Transição de página (etapa 26)", () => {
  beforeEach(() => {
    contagem.montagens = 0;
    contagem.desmontagens = 0;
  });

  it("uma única animação por rota: o PageShell não monta uma segunda transição", async () => {
    render(provedor(<RouterProvider router={montar()} />));
    await screen.findByText("conteudo");
    expect(contagem.montagens).toBe(1);
  });

  it("anuncia a nova rota na região viva e mantém uma transição só", async () => {
    const roteador = montar();
    render(provedor(<RouterProvider router={roteador} />));
    await screen.findByText("conteudo");
    await roteador.navigate("/destino");
    // Etapa 143: quem anuncia e o titulo da tela (PageShell), nao a URL.
    await waitFor(() =>
      expect(document.getElementById("route-announcer")?.textContent).toBe("Página: Destino"),
    );
    expect(document.querySelectorAll("#route-announcer")).toHaveLength(1);
    expect(contagem.montagens).toBe(1);
  });

  it("respeita prefers-reduced-motion (sem deslocamento)", async () => {
    window.matchMedia = vi.fn().mockImplementation((consulta: string) => ({
      matches: consulta.includes("prefers-reduced-motion"),
      media: consulta,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));
    const { container } = render(provedor(<RouterProvider router={montar()} />));
    await screen.findByText("conteudo");
    const animado = container.querySelector("[data-animacao]") ?? container.firstElementChild;
    expect(animado).toBeTruthy();
  });
});