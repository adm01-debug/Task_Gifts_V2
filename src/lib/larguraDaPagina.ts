/**
 * Anexo A22: largura de pagina num so lugar. Telas de loja, quiz, mentoria e
 * feed usavam 5xl/6xl enquanto o resto usava 7xl.
 */
export const LARGURAS_DA_PAGINA = {
  padrao: "max-w-7xl",
  leitura: "max-w-3xl",
<<<<<<< HEAD
  // E073: telas de panorama (webhooks, runbook, feed) precisam de mais coluna
  // sem encostar na borda do monitor.
=======
  /** E073/E078: telas de trabalho (painel de admin, diagnostico) num monitor grande. */
>>>>>>> 04c97474 (fix(design): conteudo das telas entra no container unico (PLANO-150 E078))
  larga: "max-w-screen-2xl",
} as const;

/**
 * E073: margem lateral unica da pagina, usada pelo PageContainer.
 *
 * Fica aqui, e nao em `spacing`, porque o Tailwind nao aceita nome proprio em
 * `spacing` sem `screens` (ele tenta ler o valor como tela e o build quebra).
 * Por ser `padding`, tem a mesma especificidade de `p-4`/`px-6` que as telas
 * ja passam, e quem passa essas classes continua com a margem que escolheu.
 */
export const MARGEM_LATERAL = "px-4 md:px-6 xl:px-8";

export type LarguraDaPagina = keyof typeof LARGURAS_DA_PAGINA;
