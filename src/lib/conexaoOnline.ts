import { onlineManager } from "@tanstack/react-query";

/**
 * Anexo A19 — liga o estado de conexão do TanStack Query ao navegador.
 *
 * O `onlineManager` nasce em `true` e, sem este registro, nunca muda: o Query
 * continuava achando que estava online depois de uma queda, então
 * `refetchOnReconnect` não disparava e a tela voltava da reconexão com o dado
 * velho (o toast dizia "Conexão restaurada" e nada era buscado de novo).
 *
 * Silencioso por desenho: ambiente sem `window` (SSR/teste de nó) não pode
 * quebrar o app — o Query segue com o default dele.
 */
export function conectarOnlineManager() {
  if (typeof window === "undefined") return;

  const aoMudar = () => onlineManager.setOnline(navigator.onLine);

  aoMudar();
  window.addEventListener("online", aoMudar);
  window.addEventListener("offline", aoMudar);

  return () => {
    window.removeEventListener("online", aoMudar);
    window.removeEventListener("offline", aoMudar);
  };
}
