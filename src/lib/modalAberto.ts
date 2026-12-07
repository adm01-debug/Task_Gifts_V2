/**
 * Anexo A17: um atalho global (Ctrl/Cmd+K) nao pode abrir o painel de comandos
 * por cima de um dialogo que a pessoa ja esta usando — o painel roubava o foco
 * e o Esc do dialogo passava a fechar a coisa errada.
 *
 * Todo overlay do app e Radix: marcam `role="dialog"`/`role="alertdialog"` e
 * `data-state="open"` enquanto abertos, inclusive sheet e drawer.
 */
const SELETOR_DE_MODAL_ABERTO = [
  '[role="dialog"][data-state="open"]',
  '[role="alertdialog"][data-state="open"]',
].join(", ");

export function haModalAberto(): boolean {
  return document.querySelector(SELETOR_DE_MODAL_ABERTO) !== null;
}
