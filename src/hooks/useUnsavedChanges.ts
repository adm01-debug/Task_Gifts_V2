import { createElement, useCallback, useState, type ReactElement } from "react";
import { useBeforeUnload } from "react-router-dom";
import { ConfirmDialog } from "@/components/ConfirmDialog";

/**
 * useUnsavedChanges - Prevents accidental navigation when form has unsaved data
 * 
 * @param isDirty - Whether the form has unsaved changes
 * @param message - Custom warning message
 */
export function useUnsavedChanges(
  isDirty: boolean,
  message = "Você tem alterações não salvas. Deseja sair mesmo assim?"
) {
  // Prevent browser tab close / refresh
  useBeforeUnload(
    useCallback(
      (e: BeforeUnloadEvent) => {
        if (isDirty) {
          e.preventDefault();
          // Modern browsers ignore custom messages but still show a dialog
          return message;
        }
      },
      [isDirty, message]
    )
  );
}

/**
 * useFormDirtyState - Track form dirty state easily
 */
export function useFormDirtyState() {
  const [isDirty, setIsDirty] = useState(false);

  const markDirty = useCallback(() => setIsDirty(true), []);
  const markClean = useCallback(() => setIsDirty(false), []);

  return { isDirty, markDirty, markClean, setIsDirty };
}

interface UseDirtyDialogOptions {
  title?: string;
  description?: string;
  confirmText?: string;
  cancelText?: string;
  /** Fecha o dialogo sem perguntar (ex.: depois de salvar). */
  close: () => void;
}

/**
 * useDirtyDialog - impede que um dialogo de formulario feche com texto digitado
 * sem avisar. Use `onOpenChange` no <Dialog> e renderize `confirmDialog` como
 * irmao do <Dialog> (fora do DialogContent).
 */
export function useDirtyDialog(isDirty: boolean, options: UseDirtyDialogOptions) {
  const [pedindo, setPedindo] = useState(false);

  const onOpenChange = useCallback(
    (aberto: boolean) => {
      if (aberto) return;
      if (isDirty) setPedindo(true);
      else options.close();
    },
    [isDirty, options]
  );

  const confirmDialog: ReactElement = createElement(ConfirmDialog, {
    open: pedindo,
    onOpenChange: setPedindo,
    variant: "warning",
    title: options.title ?? "Descartar o que você escreveu?",
    description: options.description ?? "O texto digitado não foi salvo e será perdido.",
    confirmText: options.confirmText ?? "Descartar",
    cancelText: options.cancelText ?? "Continuar editando",
    onConfirm: () => {
      setPedindo(false);
      options.close();
    },
    onCancel: () => setPedindo(false),
  });

  return { onOpenChange, confirmDialog };
}
