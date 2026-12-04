/**
 * Destino de "voltar" registrado pela tela de onde a pessoa veio.
 *
 * Uma notificacao (ou outro atalho) navega com `state.backTo`; quando existe e
 * e um caminho do proprio app, ele vence o pai do manifesto: voltar do
 * "resgate aprovado" devolve ao Feed de onde o sino foi aberto, e nao ao
 * Dashboard.
 */
export function destinoRegistrado(state: unknown): string | null {
  const backTo = (state as { backTo?: unknown } | null | undefined)?.backTo;
  if (typeof backTo !== "string" || !backTo.startsWith("/") || backTo.startsWith("//")) return null;
  return backTo;
}
