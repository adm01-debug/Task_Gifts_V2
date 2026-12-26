import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";

import { ConfirmDialog } from "@/components/ConfirmDialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

/**
 * Foco inicial de diálogo destrutivo.
 *
 * `AlertDialogContent` abria com `initialFocus="button:not([disabled]):last-of-type"`.
 * No rodapé, o Cancel vem ANTES do Action no DOM (`ConfirmDialog.tsx:94-105`), então o
 * `last-of-type` era justamente o botão de risco: o diálogo abria com o foco em "Excluir"
 * e um Enter apagava o registro. São 42 arquivos usando `ConfirmDialog`, quase todos com
 * `variant="danger"`.
 *
 * O jsdom não calcula layout, então `offsetParent` é sempre nulo e o FocusTrap enxergaria
 * zero focáveis — devolvemos um pai, como em `focusTrapNosOverlays.test.tsx`.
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

describe("diálogo de confirmação abre o foco na saída segura", () => {
  it("ConfirmDialog danger: o foco inicial é Cancelar, não Excluir", async () => {
    const onConfirm = vi.fn();
    render(
      <ConfirmDialog
        open
        onOpenChange={() => {}}
        title="Excluir usuário"
        description="Esta ação não tem volta."
        confirmText="Excluir"
        cancelText="Cancelar"
        variant="danger"
        onConfirm={onConfirm}
      />,
    );

    await waitFor(() => {
      expect((document.activeElement as HTMLElement | null)?.textContent).toBe("Cancelar");
    });
    // A prova do bug: antes, o Enter no foco inicial disparava onConfirm.
    (document.activeElement as HTMLElement).click();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("sem Cancelar no rodapé, cai no PRIMEIRO focável, nunca no último", async () => {
    const perigoso = vi.fn();
    render(
      <AlertDialog open>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmar</AlertDialogTitle>
          </AlertDialogHeader>
          <button type="button">Primeiro</button>
          <AlertDialogFooter>
            <AlertDialogAction variant="destructive" onClick={perigoso}>
              Apagar tudo
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>,
    );

    await waitFor(() => {
      expect((document.activeElement as HTMLElement | null)?.textContent).toBe("Primeiro");
    });
    expect(perigoso).not.toHaveBeenCalled();
  });

  it("um data-autofocus do consumidor, mais acima no DOM, continua ganhando", async () => {
    render(
      <AlertDialog open>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Renomear</AlertDialogTitle>
          </AlertDialogHeader>
          <input data-autofocus aria-label="Novo nome" />
          <AlertDialogFooter>
            <AlertDialogAction>Salvar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>,
    );

    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByLabelText("Novo nome"));
    });
  });
});
