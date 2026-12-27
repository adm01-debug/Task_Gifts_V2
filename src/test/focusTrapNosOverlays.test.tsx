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

/**
 * O X de fechar precisa estar DENTRO do ciclo de Tab.
 *
 * Antes o `CloseButton` era irmao do trap: o Tab o pulava nas duas direcoes, e
 * em modal sem rodape de Cancelar a unica saida por teclado era o Esc — que nao
 * esta escrito em lugar nenhum da tela. Controle visivel de fechar que o
 * teclado nao opera e WCAG 2.1.1.
 */
describe("o X de fechar entra no ciclo de Tab", () => {
  it("dialog: o Tab chega no botao Fechar", async () => {
    render(<Modal />);
    await esperaFocoInicial();
    const botoes = focaveis(screen.getByTestId("corpo"));

    const fechar = botoes.find((b) => b.getAttribute("aria-label") === "Fechar");
    expect(fechar, "o X precisa estar entre os focaveis do trap").toBeTruthy();

    // Ciclo fechado: do ultimo focavel o Tab volta para o X, e o Shift+Tab a
    // partir do X vai para o ultimo.
    botoes[botoes.length - 1].focus();
    fireEvent.keyDown(document, { key: "Tab" });
    expect(document.activeElement).toBe(fechar);

    fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(botoes[botoes.length - 1]);
  });

  it("sheet: o Tab chega no botao Fechar", async () => {
    render(<Folha />);
    await esperaFocoInicial();
    const botoes = focaveis(screen.getByTestId("folha"));

    const fechar = botoes.find((b) => b.getAttribute("aria-label") === "Fechar");
    expect(fechar, "o X precisa estar entre os focaveis do trap").toBeTruthy();

    botoes[botoes.length - 1].focus();
    fireEvent.keyDown(document, { key: "Tab" });
    expect(document.activeElement).toBe(fechar);
  });

  it("dialog: o corpo continua sendo o unico a rolar (o X fica fixo no canto)", () => {
    // `contents` no div do trap existe para isso: se o trap virasse um bloco de
    // layout, o X iria junto com o conteudo em modal longo (etapa 76).
    render(<Modal />);
    const conteudo = screen.getByTestId("corpo");
    const trap = conteudo.querySelector<HTMLElement>("div[tabindex='-1']");

    expect(trap?.className).toContain("contents");
    // O X e filho do trap, e nao do corpo rolavel.
    const fechar = conteudo.querySelector<HTMLElement>('[aria-label="Fechar"]');
    expect(fechar?.parentElement).toBe(trap);
    const corpoRolavel = conteudo.querySelector<HTMLElement>("div.overflow-y-auto");
    expect(corpoRolavel?.contains(fechar as Node)).toBe(false);
  });
});