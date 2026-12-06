import { createElement, useCallback, type ReactElement } from "react";
import { useBlocker } from "react-router-dom";
import { ConfirmDialog } from "@/components/ConfirmDialog";

interface UseNavigationGuardOptions {
  /** Ha texto digitado que sumiria ao sair. */
  isDirty: boolean;
  message?: string;
  title?: string;
  confirmText?: string;
  cancelText?: string;
}

/**
 * Trava a navegacao interna do SPA (clique no menu, "Voltar" do app, atalho
 * G+tecla) quando o formulario tem alteracao nao salva.
 *
 * Etapa 200 do PLANO-200-ETAPAS-UX-NAVEGACAO.md. Antes disso `useUnsavedChanges`
 * so cobria fechar a aba: sair pelo menu descartava o texto sem aviso.
 *
 * Exige data router (`createBrowserRouter`) — por isso fica separado do
 * `useUnsavedChanges`, que segue funcionando isolado em teste e em arvore
 * montada sem router.
 *
 * @returns `confirmDialog` — renderize como irmao do formulario. Sem ele o
 * bloqueio nao tem como perguntar nada e a navegacao fica presa.
 */
export function useNavigationGuard({
  isDirty,
  message = "O que você digitou não foi salvo e será perdido.",
  title = "Sair sem salvar?",
  confirmText = "Sair e descartar",
  cancelText = "Continuar editando",
}: UseNavigationGuardOptions): { confirmDialog: ReactElement } {
  const blocker = useBlocker(
    useCallback(
      ({ currentLocation, nextLocation }: { currentLocation: { pathname: string }; nextLocation: { pathname: string } }) =>
        isDirty && currentLocation.pathname !== nextLocation.pathname,
      [isDirty],
    ),
  );

  const confirmDialog: ReactElement = createElement(ConfirmDialog, {
    open: blocker.state === "blocked",
    onOpenChange: (aberto: boolean) => {
      if (!aberto && blocker.state === "blocked") blocker.reset();
    },
    variant: "warning",
    title,
    description: message,
    confirmText,
    cancelText,
    onConfirm: () => {
      if (blocker.state === "blocked") blocker.proceed();
    },
    onCancel: () => {
      if (blocker.state === "blocked") blocker.reset();
    },
  });

  return { confirmDialog };
}
