/**
 * Anexo A22: largura de pagina num so lugar. Telas de loja, quiz, mentoria e
 * feed usavam 5xl/6xl enquanto o resto usava 7xl.
 */
export const LARGURAS_DA_PAGINA = {
  padrao: "max-w-7xl",
  leitura: "max-w-3xl",
  // E073/E078: telas de panorama e de trabalho (webhooks, runbook, feed, painel
  // de admin, diagnostico) precisam de mais coluna sem encostar na borda.
  larga: "max-w-screen-2xl",
} as const;

export type LarguraDaPagina = keyof typeof LARGURAS_DA_PAGINA;
