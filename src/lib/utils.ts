import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/**
 * O tailwind-merge so conhece os tamanhos de texto que vem de fabrica (xs, sm,
 * base...). Sem registrar os nossos, `text-caption text-muted-foreground` era
 * resolvido como dois tamanhos de texto e o caption sumia do className.
 * Etapa 87.
 */
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: [
        "caption",
        "label",
        // Papeis de texto (etapa E063 do PLANO-150)
        "titulo",
        "secao",
        "bloco",
        "corpo",
        "metrica",
        "leitura",
        "vitrine",
      ],
    },
  },
});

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
