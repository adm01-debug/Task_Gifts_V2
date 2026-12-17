import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";

import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";

/**
 * FocusTrap nos overlays base: o Tab nao escapa do modal.
 * Os tres overlays (dialog, sheet, alert-dialog) usavam so o foco automatico do
 * Radix, que nao cicla — o Tab saia do dialogo e ia para a pagina atras.
 * O jsdom nao calcula layout, entao `offsetParent` e sempre nulo e o FocusTrap
 * enxergaria zero elementos focaveis; aqui devolvemos um pai para simular o
 * elemento visivel.
 */

const offsetParentOriginal = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetParent");
beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, "offsetParent", {
    configurable: true,
    get() {
      return this.ownerDocument.body;
    },
  });
});
afterAll(() => {
  if (offsetParentOriginal) Object.defineProperty(HTMLElement.prototype, "offsetParent", offsetParentOriginal);
});

const Modal = () => (
  <Dialog open>
    <DialogContent data-testid="corpo">
      <DialogHeader>
        <DialogTitle>Editar</DialogTitle>
      </DialogHeader>
      <button type="button">Primeiro</button>
      <button type="button">Ultimo</button>
      <DialogFooter>
        <button type="button">Salvar</button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
);

const Folha = () => (
  <Sheet open>
    <SheetContent data-testid="folha">
      <SheetTitle>Filtros</SheetTitle>
      <button type="button">A</button>
      <button type="button">B</button>
    </SheetContent>
  </Sheet>
);

/**
 * Mesmo seletor do FocusTrap (`button`, `input`, `textarea`, `select`, `a[href]`),
 * com o filtro de visibilidade do componente. O botao X do Radix esta dentro do
 * container do trap mas fora do nosso `DialogContent` de teste.
 */
const focaveis = (raiz: HTMLElement) => {
  const trap = raiz.querySelector<HTMLElement>("div[tabindex='-1']") ?? raiz;
  return Array.from(
    trap.querySelectorAll<HTMLButtonElement>("button:not([disabled])"),
  ).filter((botao) => !botao.classList.contains("sr-only"));
};

/** O FocusTrap foca no primeiro `requestAnimationFrame`; esperamos ele rodar. */
const esperaFocoInicial = async () => {
  await waitFor(() => {
    const ativo = document.activeElement as HTMLElement | null;
    expect(ativo?.dataset.testid ?? ativo?.closest("[tabindex='-1']")).toBeTruthy();
  });
};

describe("foco preso nos overlays base", () => {
  it("dialog: Tab no ultimo elemento volta ao primeiro", async () => {
    render(<Modal />);
    await esperaFocoInicial();
    const botoes = focaveis(screen.getByTestId("corpo"));

    botoes[botoes.length - 1].focus();
    fireEvent.keyDown(document, { key: "Tab" });
    expect(document.activeElement).toBe(botoes[0]);
  });

  it("dialog: Shift+Tab no primeiro vai ao ultimo", async () => {
    render(<Modal />);
    await esperaFocoInicial();
    const botoes = focaveis(screen.getByTestId("corpo"));

    botoes[0].focus();
    fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(botoes[botoes.length - 1]);
  });

  it("sheet: Tab cicla dentro da folha", async () => {
    render(<Folha />);
    await esperaFocoInicial();
    const botoes = focaveis(screen.getByTestId("folha"));

    botoes[botoes.length - 1].focus();
    fireEvent.keyDown(document, { key: "Tab" });
    expect(document.activeElement).toBe(botoes[0]);
  });
});