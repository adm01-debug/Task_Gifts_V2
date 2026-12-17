import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";

/**
 * Etapa 171 — ao voltar do segundo plano (PWA no celular, aba minimizada), o
 * WebSocket do Realtime pode ter caido e os dados em tela ficam velhos ate a
 * proxima navegacao. Aqui refazemos as queries ao ficar visivel de novo.
 *
 * Regras de convivio:
 * - so age depois de `MINIMO_OCULTO_MS` (60s): alternar de janela nao gera
 *   refetch em cascata;
 * - debounce de `DEBOUNCE_MS` (2s) para varias abas voltando juntas;
 * - nao refaz tudo: so o que muda fora da tela (notificacoes, perfil, loja).
 */
export const MINIMO_OCULTO_MS = 60_000;
export const DEBOUNCE_MS = 2_000;

/** Raizes das queries que devem ser atualizadas na retomada. */
export const CHAVES_NA_RETOMADA = [
  ["notifications"],
  ["profiles"],
  ["shop"],
] as const;

export function useRetomadaDoSegundoPlano() {
  const queryClient = useQueryClient();
  const ocultoDesde = useRef<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (typeof document === "undefined") return;

    if (document.hidden) ocultoDesde.current = Date.now();

    const aoMudarVisibilidade = () => {
      if (document.hidden) {
        ocultoDesde.current = Date.now();
        return;
      }
      const desde = ocultoDesde.current;
      ocultoDesde.current = null;
      if (desde === null || Date.now() - desde < MINIMO_OCULTO_MS) return;

      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        CHAVES_NA_RETOMADA.forEach((chave) => {
          queryClient.invalidateQueries({ queryKey: chave });
        });
      }, DEBOUNCE_MS);
    };

    document.addEventListener("visibilitychange", aoMudarVisibilidade);
    return () => {
      document.removeEventListener("visibilitychange", aoMudarVisibilidade);
      if (timer.current) clearTimeout(timer.current);
    };
  }, [queryClient]);
}
