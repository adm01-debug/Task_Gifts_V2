/**
 * Numero inteiro i grafado como a tela mostra no pt-BR: 1.234 ou 1234.
 * O texto do Locator escapa cada digito e ponto ("2\\.345"): por isso a
 * fronteira so olha o que nao e digito, ponto ou virgula, e `0*` deixa passar
 * um zero a esquerda do numero (nunca dois, que ja seria outro valor).
 */
export function grafiasDoNumero(i: number): RegExp {
  const inteiro = String(i);
  const comMilhar = inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, "[.\u00a0\u202f]?");
  return new RegExp(`(^|[^0-9.,])0*(?:${comMilhar})(?=$|[^0-9.,])`);
}

/** O cartao de missoes so escreve as moedas quando ha saldo. */
export function cartaoMostraMoedas(texto: string, moedas: number): boolean {
  return moedas > 0 ? grafiasDoNumero(moedas).test(texto) : !texto.includes("\u{1FA99}");
}
