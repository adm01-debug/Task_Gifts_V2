import { createContext, useCallback, useContext, useMemo, useRef, type ReactNode } from "react";

/**
 * NavigationGuardContext - permite que uma tela com alteracoes nao salvas
 * intercepte o Voltar do app. O App usa BrowserRouter declarativo, onde
 * `useBlocker` (React Router v7) nao funciona; por isso o interceptador vive
 * aqui e e consultado por `useSmartBack` e pelo `MobilePageLayout`.
 *
 * Cobertura: botoes de Voltar (desktop e mobile) e swipe de borda. O Voltar do
 * navegador / botao fisico do Android (popstate) continua saindo sem
 * confirmacao - sem data router nao ha como interceptar.
 */
type Interceptador = () => void;

interface NavigationGuardValue {
  registrarInterceptador: (interceptar: Interceptador) => () => void;
  /** Se a tela atual bloqueia a saida, chama o interceptador e retorna true. */
  tentarSaida: () => boolean;
}

const NavigationGuardContext = createContext<NavigationGuardValue | null>(null);

export function NavigationGuardProvider({ children }: { children: ReactNode }) {
  const interceptadorRef = useRef<Interceptador | null>(null);

  const registrarInterceptador = useCallback((interceptar: Interceptador) => {
    interceptadorRef.current = interceptar;
    return () => {
      if (interceptadorRef.current === interceptar) interceptadorRef.current = null;
    };
  }, []);

  const valor = useMemo<NavigationGuardValue>(
    () => ({
      registrarInterceptador,
      tentarSaida: () => {
        if (!interceptadorRef.current) return false;
        interceptadorRef.current();
        return true;
      },
    }),
    [registrarInterceptador],
  );

  return <NavigationGuardContext.Provider value={valor}>{children}</NavigationGuardContext.Provider>;
}

const NEUTRA: NavigationGuardValue = {
  registrarInterceptador: () => () => {},
  tentarSaida: () => false,
};

/** Fora do provider (pagina isolada em teste) nada bloqueia. */
export function useNavigationGuardContext(): NavigationGuardValue {
  return useContext(NavigationGuardContext) ?? NEUTRA;
}
