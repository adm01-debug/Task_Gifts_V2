import { useEffect, useRef, useState, type ReactElement } from "react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { useNavigationGuardContext } from "@/contexts/NavigationGuardContext";

/**
 * Etapas 20/40: pergunta antes de sair da tela (menu, link, Voltar do aparelho
 * ou fechar a aba) com formulario preenchido.
 *
 * Usa a guarda unica do NavigationGuardProvider em vez de um `useBlocker`
 * proprio: o router so aceita um bloqueador por vez. Fora do provider (teste
 * isolado) fica inerte.
 *
 * @returns o dialogo de confirmacao; renderize junto do formulario.
 */
export function useGuardaDeSaida(isDirty: boolean, aoDescartar: () => void): ReactElement {
  const { registrarInterceptador, registrarSaidaPendente, continuarNavegacao, cancelarNavegacao } =
    useNavigationGuardContext();
  const [aberto, setAberto] = useState(false);
  // O Radix chama onOpenChange(false) tambem depois de confirmar: sem a marca,
  // a confirmacao cancelaria a navegacao que acabou de liberar.
  const descartou = useRef(false);

  useEffect(() => {
    if (!isDirty) return;
    return registrarInterceptador(() => {
      descartou.current = false;
      setAberto(true);
    });
  }, [isDirty, registrarInterceptador]);

  useEffect(() => {
    registrarSaidaPendente(aberto);
  }, [aberto, registrarSaidaPendente]);

  return (
    <ConfirmDialog
      open={aberto}
      onOpenChange={(valor) => {
        setAberto(valor);
        if (!valor && !descartou.current) cancelarNavegacao();
      }}
      variant="warning"
      title="Sair sem salvar?"
      description="O que você digitou não foi salvo e será perdido."
      confirmText="Sair e descartar"
      cancelText="Continuar editando"
      onConfirm={() => {
        descartou.current = true;
        continuarNavegacao();
        aoDescartar();
      }}
    />
  );
}
