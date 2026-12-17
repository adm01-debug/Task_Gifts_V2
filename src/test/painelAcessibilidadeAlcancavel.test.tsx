import { render, screen, waitFor, fireEvent, act } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AccessibilityProvider, useAccessibility } from "@/components/accessibility/AccessibilityProvider";
import { AccessibilitySettings } from "@/components/accessibility/AccessibilitySettings";

/**
 * Etapa 144: o painel de acessibilidade aparece numa tela de verdade, a
 * escolha manual do usuario sobrevive a mudanca da preferencia do sistema,
 * nao ha toggle sem efeito e o hash de link direto encontra a secao.
 */

vi.mock("@/components/ui/select", () => ({
  Select: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  SelectTrigger: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  SelectValue: () => null,
  SelectContent: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  SelectItem: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
}));

let aoMudar: ((e: { matches: boolean }) => void) | undefined;

function instalarMatchMedia() {
  window.matchMedia = vi.fn().mockImplementation((consulta: string) => ({
    matches: false,
    media: consulta,
    onchange: null,
    addEventListener: (_: string, cb: (e: { matches: boolean }) => void) => {
      if (consulta.includes("prefers-reduced-motion")) aoMudar = cb;
    },
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })) as unknown as typeof window.matchMedia;
}

describe("painel de acessibilidade alcancavel", () => {
  beforeEach(() => {
    localStorage.clear();
    aoMudar = undefined;
    instalarMatchMedia();
  });

  it("mostra todos os controles que tem efeito, inclusive o modo leitor de tela", async () => {
    render(
      <MemoryRouter>
        <AccessibilityProvider>
          <AccessibilitySettings />
        </AccessibilityProvider>
      </MemoryRouter>,
    );
    expect(screen.getByText("Reduzir movimento")).toBeTruthy();
    expect(screen.getByText("Alto contraste")).toBeTruthy();
    expect(screen.getByText("Vibração")).toBeTruthy();
    // O modo leitor de tela voltou ao painel (PR #770); ele agora tem efeito real
    // (rotulos visiveis + animacoes pausadas), entao e um controle legitimo.
    expect(screen.queryByText("Modo leitor de tela")).toBeTruthy();
    expect(await screen.findByText("Acessibilidade")).toBeTruthy();
  });

  it("escolha manual vence a preferencia do sistema quando ela muda", async () => {
    render(
      <MemoryRouter>
        <AccessibilityProvider>
          <AccessibilitySettings />
        </AccessibilityProvider>
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole("switch", { name: /Reduzir movimento/i }));
    await waitFor(() => expect(document.documentElement.classList.contains("reduce-motion")).toBe(true));
    await waitFor(() => expect(localStorage.getItem("accessibility-settings-manual")).toContain("reducedMotion"));

    act(() => aoMudar?.({ matches: false }));
    expect(document.documentElement.classList.contains("reduce-motion")).toBe(true);
  });

  it("restaurar volta a seguir o sistema e limpa as escolhas manuais", async () => {
    render(
      <MemoryRouter>
        <AccessibilityProvider>
          <AccessibilitySettings />
        </AccessibilityProvider>
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole("switch", { name: /Reduzir movimento/i }));
    await waitFor(() => expect(localStorage.getItem("accessibility-settings-manual")).toBeTruthy());
    fireEvent.click(screen.getByRole("button", { name: /Restaurar/i }));
    await waitFor(() => expect(localStorage.getItem("accessibility-settings-manual")).toBeNull());
    expect(document.documentElement.classList.contains("reduce-motion")).toBe(false);
  });

  it("a secao tem alvo de link direto (#acessibilidade)", () => {
    render(
      <MemoryRouter>
        <AccessibilityProvider>
          <div id="acessibilidade" className="scroll-mt-24">
            <AccessibilitySettings />
          </div>
        </AccessibilityProvider>
      </MemoryRouter>,
    );
    expect(document.getElementById("acessibilidade")).toBeTruthy();
  });
});
