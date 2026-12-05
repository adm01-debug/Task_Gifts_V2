import { useEffect, useState } from "react";

/**
 * Fica `true` quando `ativo` continua verdadeiro por mais de `limite` ms.
 *
 * Serve de saída de emergência para ação travada na tela: se a requisição
 * pendurar, a interface precisa parar de prometer que o resultado vem.
 */
export function useTempoEsgotado(ativo: boolean, limite: number): boolean {
  const [esgotado, setEsgotado] = useState(false);

  useEffect(() => {
    if (!ativo) {
      setEsgotado(false);
      return;
    }
    const timer = setTimeout(() => setEsgotado(true), limite);
    return () => clearTimeout(timer);
  }, [ativo, limite]);

  return ativo && esgotado;
}
