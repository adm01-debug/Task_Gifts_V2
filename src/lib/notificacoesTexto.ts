/** Texto acessivel do sino de notificacoes: mesma frase no celular e no desktop. */
export function textoDoSino(naoLidas: number): string {
  return `Notificações${naoLidas > 0 ? ` (${naoLidas} não lidas)` : ""}`;
}
