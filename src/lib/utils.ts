import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Cede o controle ao navegador para que a interface possa repintar no meio de
 * uma operacao longa (validacao de planilha, envio em lotes). Usa
 * `MessageChannel` para nao depender do throttling de `setTimeout` em abas em
 * segundo plano.
 */
export function proximoQuadro(): Promise<void> {
  return new Promise((resolve) => {
    const canal = new MessageChannel();
    canal.port1.onmessage = () => {
      canal.port1.close();
      resolve();
    };
    canal.port2.postMessage(null);
  });
}
