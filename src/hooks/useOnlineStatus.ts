import { useSyncExternalStore } from "react";

const lerOnline = () => (typeof navigator !== "undefined" ? navigator.onLine : true);

// Assinatura e "já ficou offline" vêm de um registro único do módulo: qualquer
// tela que leia o hook vê o mesmo estado e a reconexão é detectada uma vez só.
const ouvintes = new Set<() => void>();
let jaFicouOffline = false;

const notificar = () => ouvintes.forEach((avisar) => avisar());

const assinar = (avisar: () => void) => {
  ouvintes.add(avisar);
  return () => {
    ouvintes.delete(avisar);
  };
};

let escutando = false;
const escutarNavegador = () => {
  if (escutando || typeof window === "undefined") return;
  escutando = true;
  window.addEventListener("offline", () => {
    jaFicouOffline = true;
    notificar();
  });
  window.addEventListener("online", () => {
    notificar();
  });
};
escutarNavegador();

/**
 * Estado da conexão para qualquer tela (etapa 126). Antes só o
 * OfflineIndicator sabia que o app estava offline; a loja e o check-in
 * falhavam com erro cru do navegador.
 */
export function useOnlineStatus() {
  const isOnline = useSyncExternalStore(assinar, lerOnline, () => true);
  const wasOffline = useSyncExternalStore(assinar, () => jaFicouOffline, () => false);

  return {
    isOnline,
    isOffline: !isOnline,
    wasOffline,
    resetWasOffline: () => {
      jaFicouOffline = false;
      notificar();
    },
  };
}
