import { useCallback } from "react";
import { useSearchParams } from "react-router-dom";

/**
 * useUrlState - estado de tela (aba, filtro) que vive na query string.
 *
 * Motivo: o Voltar de uma subpagina remonta a tela e perdia a aba escolhida.
 * Com o valor na URL (e `replace`, para trocar de aba nao empilhar historico)
 * o Voltar devolve a mesma visao e o link fica compartilhavel
 * (`/admin?tab=seguranca`).
 *
 * `validos` protege contra valor digitado a mao na URL: fora da lista cai no
 * `padrao`.
 */
export function useUrlState<T extends string>(
  chave: string,
  padrao: T,
  validos?: readonly T[],
): [T, (valor: T) => void] {
  const [searchParams, setSearchParams] = useSearchParams();
  const bruto = searchParams.get(chave);
  const valor = (validos && bruto && !validos.includes(bruto as T) ? padrao : (bruto as T | null)) ?? padrao;

  const definir = useCallback(
    (novo: T) => {
      const proximos = new URLSearchParams(searchParams);
      if (novo === padrao) {
        proximos.delete(chave);
      } else {
        proximos.set(chave, novo);
      }
      setSearchParams(proximos, { replace: true });
    },
    [searchParams, setSearchParams, chave, padrao],
  );

  return [valor, definir];
}

/**
 * usePaginaUrl - pagina atual de uma lista longa em `?page=N` (1 = sem
 * parametro, para o link limpo continuar sendo o topo da lista).
 *
 * `replace` para trocar de pagina nao empilhar historico; `paginaValida`
 * corrige o que vem digitado a mao (pagina 0, negativa ou acima do total) para
 * a ultima pagina existente.
 */
export function usePaginaUrl(chave = "page"): [number, (pagina: number) => void] {
  const [searchParams, setSearchParams] = useSearchParams();
  const bruto = Number(searchParams.get(chave));
  const pagina = Number.isInteger(bruto) && bruto > 0 ? bruto : 1;

  const definir = useCallback(
    (nova: number) => {
      const proximos = new URLSearchParams(searchParams);
      if (nova <= 1) {
        proximos.delete(chave);
      } else {
        proximos.set(chave, String(nova));
      }
      setSearchParams(proximos, { replace: true });
    },
    [searchParams, setSearchParams, chave],
  );

  return [pagina, definir];
}

/**
 * Divide a lista em paginas e devolve a pagina ajustada ao total: page maior
 * que o total abre a ultima; lista vazia fica na 1.
 */
export function paginar<T>(itens: T[], pagina: number, porPagina: number) {
  const totalPaginas = Math.max(1, Math.ceil(itens.length / porPagina));
  const atual = Math.min(Math.max(1, pagina), totalPaginas);
  const inicio = (atual - 1) * porPagina;
  return {
    pagina: atual,
    totalPaginas,
    total: itens.length,
    itens: itens.slice(inicio, inicio + porPagina),
    primeiro: itens.length === 0 ? 0 : inicio + 1,
    ultimo: Math.min(inicio + porPagina, itens.length),
  };
}
