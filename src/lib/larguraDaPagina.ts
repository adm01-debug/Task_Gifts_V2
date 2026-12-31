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

/**
 * E073: margem lateral unica da pagina, aplicada pelo PageContainer (e por ele no
 * PageShell). Sem ela o conteudo encosta na borda do celular.
 */
export const MARGEM_LATERAL = "px-4 md:px-6 xl:px-8";
