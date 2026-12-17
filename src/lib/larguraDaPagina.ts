/**
 * Anexo A22: largura de pagina num so lugar. Telas de loja, quiz, mentoria e
 * feed usavam 5xl/6xl enquanto o resto usava 7xl.
 */
export const LARGURAS_DA_PAGINA = {
  padrao: "max-w-7xl",
  leitura: "max-w-3xl",
} as const;

export type LarguraDaPagina = keyof typeof LARGURAS_DA_PAGINA;
