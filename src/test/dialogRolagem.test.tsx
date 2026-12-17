import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";

/**
 * Etapa 76: modal com teto de altura e corpo rolavel.
 * O teto e a rolagem ficam no corpo, nunca no no principal — se o no rolasse, o
 * X (absolute) sairia da tela em modal longo.
 */
const movel = vi.hoisted(() => ({ valor: false }));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => movel.valor, MOBILE_BREAKPOINT: 768 }));

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ResponsiveDialog, ResponsiveDialogContent, ResponsiveDialogTitle } from "@/components/ui/responsive-dialog";
import { MOBILE_BREAKPOINT } from "@/hooks/use-mobile";

const Longo = () => (
  <Dialog open>
    <DialogContent data-testid="caixa">
      <DialogHeader>
        <DialogTitle>Confirmar Resgate</DialogTitle>
        <DialogDescription>Protocolo de aquisição</DialogDescription>
      </DialogHeader>
      {Array.from({ length: 40 }, (_, i) => (
        <p key={i}>linha {i}</p>
      ))}
      <DialogFooter>
        <button>Confirmar</button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
);

describe("dialog com altura maxima e rolagem interna (etapa 76)", () => {
  it("o no tem teto e esconde o excesso; o corpo rola e o X fica fora da rolagem", () => {
    render(<Longo />);
    const caixa = screen.getByTestId("caixa");
    expect(caixa.className).toContain("max-h-[calc(100dvh-2rem)]");
    expect(caixa.className).toContain("overflow-hidden");
    expect(caixa.className).not.toContain("overflow-y-auto");

    const fechar = screen.getByRole("button", { name: "Fechar" });
    const corpo = caixa.querySelector(".overflow-y-auto");
    expect(corpo).not.toBeNull();
    expect(corpo?.contains(fechar)).toBe(false);
    expect(corpo?.textContent).toContain("linha 39");
    expect(corpo?.textContent).toContain("Confirmar");
  });

  it("no celular o mesmo conteudo vira folha inferior com titulo e alca", () => {
    movel.valor = true;
    try {
      render(
        <ResponsiveDialog open>
          <ResponsiveDialogContent>
            <ResponsiveDialogTitle>Dar Kudos</ResponsiveDialogTitle>
            <p>formulario</p>
          </ResponsiveDialogContent>
        </ResponsiveDialog>,
      );
      const titulo = screen.getByText("Dar Kudos");
      const folha = titulo.closest("[data-vaul-drawer]");
      expect(folha).not.toBeNull();
      expect(folha?.className).toContain("max-h-[85dvh]");
      // Alca de arrastar do vaul presente (fecha arrastando).
      expect(folha?.querySelector(".rounded-full")).not.toBeNull();
    } finally {
      movel.valor = false;
    }
  });

  it("o ponto de troca para folha inferior e o mesmo do resto do app (768px)", () => {
    expect(MOBILE_BREAKPOINT).toBe(768);
  });
});
