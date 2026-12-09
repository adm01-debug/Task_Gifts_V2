import { useCallback, useEffect, useRef, useState } from "react";
import type { useHapticFeedback } from "@/hooks/useHaptics";

export type EstadoAtualizacao = "idle" | "sucesso" | "falha";

type Haptico = Pick<ReturnType<typeof useHapticFeedback>, "trigger">;

type Opcoes = {
  onRefresh: () => Promise<void> | void;
  setPullDistance: (valor: number) => void;
  haptic: Haptico;
  threshold: number;
  duracaoConfirmacao?: number;
};

/**
 * Resultado da atualização por gesto (etapa 57): sucesso confirma, falha oferece
 * nova tentativa. Fica fora do componente para ser testável sem TouchEvent —
 * o jsdom não emite eventos touch e o React descarta os montados à mão.
 */
export const useAtualizacao = ({ onRefresh, setPullDistance, haptic, threshold, duracaoConfirmacao = 800 }: Opcoes) => {
  const [estado, setEstado] = useState<EstadoAtualizacao>("idle");
  // O indicador do gesto só gira durante a busca: antes ele era um estado do
  // componente que nada atualizava e o spinner jamais aparecia.
  const [atualizando, setAtualizando] = useState(false);
  const temporizador = useRef<number | null>(null);
  const montado = useRef(true);

  const limparTemporizador = useCallback(() => {
    if (temporizador.current !== null) {
      window.clearTimeout(temporizador.current);
      temporizador.current = null;
    }
  }, []);

  useEffect(() => {
    montado.current = true;
    return () => {
      montado.current = false;
      limparTemporizador();
    };
  }, [limparTemporizador]);

  const atualizar = useCallback(async () => {
    setPullDistance(threshold);
    setEstado("idle");
    setAtualizando(true);
    haptic.trigger("light");
    let resultado: EstadoAtualizacao = "sucesso";
    try {
      await onRefresh();
      haptic.trigger("success");
    } catch {
      resultado = "falha";
      haptic.trigger("error");
    }
    if (montado.current) setAtualizando(false);
    if (!montado.current) return;
    setPullDistance(0);
    setEstado(resultado);
    limparTemporizador();
    // Tempo para ler a confirmação sem ficar grudado na tela.
    temporizador.current = window.setTimeout(() => {
      temporizador.current = null;
      if (montado.current) setEstado("idle");
    }, duracaoConfirmacao);
  }, [onRefresh, setPullDistance, haptic, threshold, duracaoConfirmacao, limparTemporizador]);

  return { estado, atualizando, atualizar, limparTemporizador };
};

export type { Haptico };
