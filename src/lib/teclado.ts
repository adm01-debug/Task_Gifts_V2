import type { KeyboardEvent } from "react";

/**
 * Teclado para elementos que agem como botão sem serem <button>:
 * Enter e Espaço disparam a ação, sem acionar quando o foco está num filho.
 */
export function aoPressionarTecla(acao: () => void) {
  return (evento: KeyboardEvent<HTMLElement>) => {
    if (evento.target !== evento.currentTarget) return;
    if (evento.key !== "Enter" && evento.key !== " ") return;
    evento.preventDefault();
    acao();
  };
}
