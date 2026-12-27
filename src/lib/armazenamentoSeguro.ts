/**
 * `localStorage` que nunca lança. Com cookies/storage bloqueados o próprio
 * getter `window.localStorage` estoura SecurityError; aqui o valor fica em
 * memória e vale até a aba ser fechada.
 */
const memoria = new Map<string, string>();

export const armazenamentoSeguro = {
  getItem(chave: string): string | null {
    const emMemoria = memoria.get(chave);
    if (emMemoria !== undefined) return emMemoria;
    try {
      return window.localStorage.getItem(chave);
    } catch {
      return null;
    }
  },
  setItem(chave: string, valor: string): void {
    try {
      window.localStorage.setItem(chave, valor);
      memoria.delete(chave);
    } catch {
      memoria.set(chave, valor);
    }
  },
  removeItem(chave: string): void {
    memoria.delete(chave);
    try {
      window.localStorage.removeItem(chave);
    } catch {
      // storage bloqueado: nada gravado para apagar
    }
  },
};
