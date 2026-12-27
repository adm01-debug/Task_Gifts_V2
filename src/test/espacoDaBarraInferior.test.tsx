import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * A barra inferior fixa cobria o fim de toda tela montada pelo PageShell.
 *
 * `MobileBottomNav` é `fixed bottom-0 ... z-30` com `min-h-[4.25rem]` e
 * `paddingBottom: max(env(safe-area-inset-bottom), 4px)`: ~68 px por cima do
 * conteúdo, sem nada reservando o espaço na casca. Em formulário longo isso
 * escondia o próprio botão de enviar.
 *
 * jsdom não calcula layout (nem resolve `env()`), então o teste prova duas
 * coisas verificáveis: o padding de reserva está na raiz do PageShell e some no
 * `md`, e a altura reservada continua casando com a altura real da barra — se
 * alguém mudar o `min-h` do `MobileBottomNav`, o segundo teste quebra.
 */

const mobile = vi.hoisted(() => ({ valor: true }));

vi.mock("@/hooks/use-mobile", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/hooks/use-mobile")>();
  return {
    ...real,
    useIsMobile: () => mobile.valor,
    useMobile: () => mobile.valor,
    useIsMobileWithHydration: () => ({ isMobile: mobile.valor, isHydrated: true }),
    useBreakpoint: () => (mobile.valor ? "mobile" : "desktop"),
  };
});
vi.mock("@/hooks/useHaptics", () => ({
  useHapticFeedback: () => ({ buttonPress: vi.fn(), trigger: vi.fn() }),
  triggerHaptic: vi.fn(),
}));
vi.mock("@/hooks/useSoundFeedback", () => ({
  playSound: vi.fn(),
  useSoundFeedback: () => ({ playSound: vi.fn() }),
}));
vi.mock("@/components/MobileHeader", () => ({ MobileHeader: () => null }));
vi.mock("@/contexts/BreadcrumbLabelContext", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/contexts/BreadcrumbLabelContext")>();
  return {
    ...real,
    useBreadcrumbLabels: () => ({ registrados: {}, registrar: vi.fn(), remover: vi.fn() }),
  };
});

import { PageShell } from "@/components/navigation/PageShell";

function montar() {
  const cliente = new QueryClient();
  render(
    <QueryClientProvider client={cliente}>
      <MemoryRouter initialEntries={["/"]}>
        <PageShell title="Tela de teste">
          <p>conteudo</p>
        </PageShell>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  // A raiz do PageShell é o elemento que envolve o <main>.
  const main = screen.getByRole("main");
  const raiz = main.parentElement;
  expect(raiz, "o <main> precisa ter um elemento-raiz acima").not.toBeNull();
  return raiz as HTMLElement;
}

const fonte = (caminho: string) => readFileSync(resolve(process.cwd(), caminho), "utf-8");

describe("espaço da barra inferior fixa", () => {
  it("a raiz do PageShell reserva o espaço e o zera no md", () => {
    mobile.valor = true;
    const raiz = montar();

    // Reserva: altura da barra + área segura do aparelho, com piso de 4 px (o
    // mesmo piso que a barra usa no próprio paddingBottom).
    expect(raiz.className).toContain(
      "[padding-bottom:calc(4.25rem+max(env(safe-area-inset-bottom,0px),4px))]",
    );
    // E some onde a barra deixa de ser montada.
    expect(raiz.className).toContain("md:[padding-bottom:0px]");
  });

  it("a reserva é CSS pura: o desktop recebe as mesmas classes", () => {
    // Se o padding dependesse de `isMobile`, ele só entraria depois do primeiro
    // render e a página inteira pularia (etapa 55). O `md:` é quem desliga.
    mobile.valor = false;
    const raiz = montar();

    expect(raiz.className).toContain(
      "[padding-bottom:calc(4.25rem+max(env(safe-area-inset-bottom,0px),4px))]",
    );
    expect(raiz.className).toContain("md:[padding-bottom:0px]");
  });

  it("a altura reservada continua casando com a altura real da barra", () => {
    const barra = fonte("src/components/mobile/MobileBottomNav.tsx");
    const casca = fonte("src/components/navigation/PageShell.tsx");

    // Mudou o min-h da barra? Então a reserva da casca precisa mudar junto.
    expect(barra).toContain("min-h-[4.25rem]");
    expect(barra).toContain('paddingBottom: "max(env(safe-area-inset-bottom), 4px)"');
    expect(casca).toContain("4.25rem");
  });

  it("o ponto de corte da casca é o mesmo em que a barra deixa de existir", () => {
    // `md` do Tailwind = 768 px = MOBILE_BREAKPOINT, que decide se o
    // MobileBottomNav é montado (App.tsx).
    const hook = fonte("src/hooks/use-mobile.tsx");
    expect(hook).toContain("export const MOBILE_BREAKPOINT = 768");
  });
});
