import { useCallback, useEffect, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useNavigationGuardContext } from "@/contexts/NavigationGuardContext";

/**
 * useSmartBack - Provides intelligent back navigation
 * Falls back to a default route if there's no browser history
 */
export function useSmartBack(fallbackPath = "/") {
  const navigate = useNavigate();
  const location = useLocation();
  // Derivado do location (sem effect, sem ref): quem esconde/mostra botao
  // precisa re-renderizar quando o historico interno aparece, e o goBack
  // precisa enxergar o mesmo valor no clique.
  const podeVoltar = location.key !== "default";

  const { tentarSaida } = useNavigationGuardContext();

  const goBack = useCallback(() => {
    // Guarda de formulario com alteracoes: Voltar desktop, Voltar mobile e
    // swipe passam todos por aqui, entao um unico ponto cobre as ~89 rotas.
    if (tentarSaida()) return;
    if (podeVoltar) {
      navigate(-1);
    } else {
      navigate(fallbackPath);
    }
  }, [navigate, fallbackPath, podeVoltar, tentarSaida]);

  return { goBack, canGoBack: podeVoltar };
}

/**
 * useScrollRestoration - Restores scroll position on back navigation
 */
export function useScrollRestoration() {
  const location = useLocation();
  const scrollPositions = useRef<Map<string, number>>(new Map());

  // Save scroll position before leaving
  useEffect(() => {
    const saveScroll = () => {
      scrollPositions.current.set(location.pathname, window.scrollY);
    };

    window.addEventListener("beforeunload", saveScroll);
    
    return () => {
      saveScroll();
      window.removeEventListener("beforeunload", saveScroll);
    };
  }, [location.pathname]);

  // Restore scroll position on navigation
  useEffect(() => {
    const savedPosition = scrollPositions.current.get(location.pathname);
    if (savedPosition !== undefined) {
      requestAnimationFrame(() => {
        window.scrollTo(0, savedPosition);
      });
    } else {
      window.scrollTo(0, 0);
    }
  }, [location.pathname]);
}
