/**
 * Anexo A22: largura de pagina num so lugar. Telas de loja, quiz, mentoria e
 * feed usavam 5xl/6xl enquanto o resto usava 7xl.
 */
export const LARGURAS_DA_PAGINA = {
  padrao: "max-w-7xl",
  leitura: "max-w-3xl",
  // E073: telas de panorama (webhooks, runbook, feed) precisam de mais coluna
  // sem encostar na borda do monitor.
  larga: "max-w-screen-2xl",
} as const;

export type LarguraDaPagina = keyof typeof LARGURAS_DA_PAGINA;
