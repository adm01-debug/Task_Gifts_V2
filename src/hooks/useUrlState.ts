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
