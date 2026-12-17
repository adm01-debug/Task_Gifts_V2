import { createContext, useContext, useEffect, useMemo, useReducer, type ReactNode } from "react";

/**
 * Marca que a rota atual esta baixando chunk. Um `<Suspense>` por rota (filho
 * do `PageTransition`, que tem `key` do pathname) tem o fallback renderizado
 * enquanto o chunk carrega e desmontado quando ele chega.
 */
const SinalDeSuspensao = createContext<{ suspenso: boolean; alternar: (delta: number) => void }>({
  suspenso: false,
  alternar: () => {},
});

export function SinalDeCarregamentoDaRota({ children }: { children: ReactNode }) {
  const [suspensos, alternar] = useReducer((valor: number, delta: number) => Math.max(0, valor + delta), 0);
  const valor = useMemo(() => ({ suspenso: suspensos > 0, alternar }), [suspensos]);
  return <SinalDeSuspensao.Provider value={valor}>{children}</SinalDeSuspensao.Provider>;
}

/**
 * Chamado pelo fallback do Suspense de rota: avisa quando aparece e quando sai.
 * Volta a 0 quando o chunk chega, entao o caminho "carregou" nao conta.
 */
export function useAvisarSuspensao() {
  const { alternar } = useContext(SinalDeSuspensao);
  useEffect(() => {
    alternar(1);
    return () => alternar(-1);
  }, [alternar]);
}

export function useRotaSuspensa() {
  return useContext(SinalDeSuspensao).suspenso;
}
