import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useBeforeUnload, useBlocker, type BlockerFunction } from "react-router-dom";

/**
 * NavigationGuardContext - permite que uma tela com alteracoes nao salvas
 * intercepte a saida, tanto no Voltar do app quanto em link da sidebar,
 * breadcrumb e no Voltar/fechar aba do navegador.
 *
 * - `useSmartBack` e o `MobilePageLayout` perguntam a guarda antes de voltar.
 * - O `useBlocker` do React Router (exige data router, montado em App.tsx)
 *   pega as demais navegacoes internas e abre a mesma confirmacao; a tela
 *   conclui com `continuarNavegacao` ou fica com `cancelarNavegacao`.
 */
type Interceptador = () => void;

interface NavigationGuardValue {
  registrarInterceptador: (interceptar: Interceptador) => () => void;
  /** Se a tela atual bloqueia a saida, chama o interceptador e retorna true. */
  tentarSaida: () => boolean;
  /**
   * Consulta sem efeito: a tela tem trabalho nao salvo? Serve para quem bloqueia
   * a saida por conta propria (sair da conta) sem abrir o dialogo da tela.
   */
  temSaidaBloqueada: () => boolean;
  /**
   * Avisa a guarda que a tela vai sair (Voltar do app, que ja foi barrado
   * antes por `tentarSaida`). O `useBlocker` so reavalia o bloqueio quando o
   * estado dele muda, entao a marca em state libera a navegacao seguinte.
   */
  registrarSaidaPendente: (saindo: boolean) => void;
  /** Conclui a navegacao que o router interceptou. */
  continuarNavegacao: () => void;
  /** Abandona a navegacao interceptada e permanece na tela. */
  cancelarNavegacao: () => void;
}

const NavigationGuardContext = createContext<NavigationGuardValue | null>(null);

export function NavigationGuardProvider({ children }: { children: ReactNode }) {
  const interceptadorRef = useRef<Interceptador | null>(null);
  // Espelho em ref: o useBlocker le a guarda dentro do render do router, onde
  // state do React ainda nao refletiu o registro feito pela tela.
  const interceptarRef = useRef(false);
  // State (e nao ref): liberar a saida precisa reavaliar o useBlocker.
  const [saindo, setSaindo] = useState(false);

  // Só barra com tela registrada e sem saida liberada, para a arvore do app
  // nao re-renderizar a toa.
  const bloqueador = useBlocker(
    useCallback(({ currentLocation, nextLocation }: Parameters<BlockerFunction>[0]) =>
      !saindo && interceptarRef.current && currentLocation.pathname !== nextLocation.pathname, [saindo]),
  );

  const registrarInterceptador = useCallback((interceptar: Interceptador) => {
    interceptadorRef.current = interceptar;
    interceptarRef.current = true;
    return () => {
      if (interceptadorRef.current !== interceptar) return;
      interceptadorRef.current = null;
      interceptarRef.current = false;
      if (bloqueador.state === "blocked") bloqueador.reset?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Dialogo de descarte aberto libera a saida: o Voltar do app ja foi barrado
  // antes (tentarSaida) e o link/sidebar ja teve a rota guardada. Fechar pelo
  // Esc volta a barrar.
  const registrarSaidaPendente = useCallback((vaiSair: boolean) => {
    setSaindo((atual) => (atual === vaiSair ? atual : vaiSair));
  }, []);

  const continuarNavegacao = useCallback(() => {
    // Rota pedida por link/sidebar/Voltar do navegador: o router refaz a
    // navegacao, que agora passa sem bloqueio.
    if (bloqueador.state === "blocked") bloqueador.proceed();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bloqueador.state]);

  const cancelarNavegacao = useCallback(() => {
    setSaindo(false);
    if (bloqueador.state === "blocked") bloqueador.reset?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bloqueador.state]);

  // Navegacao barrada pelo router (Link, sidebar, Voltar do navegador): a
  // tela abre a confirmacao registrada em registrarInterceptador.
  useEffect(() => {
    if (bloqueador.state !== "blocked") return;
    const abrir = () => interceptadorRef.current?.();
    // No Voltar do navegador o router ainda esta desfazendo o POP (history.go,
    // assincrono). O dialogo empilha uma entrada ao abrir: antes da hora ela
    // cairia sobre a rota de destino e o historico ficaria trocado.
    // Sem `idx` o router nao usa o history da janela (memory router).
    const usaHistoryDaJanela = typeof window.history.state?.idx === "number";
    if (!usaHistoryDaJanela || window.location.pathname !== bloqueador.location.pathname) {
      abrir();
      return;
    }
    window.addEventListener("popstate", abrir, { once: true });
    return () => window.removeEventListener("popstate", abrir);
  }, [bloqueador]);

  // Fechar/recarregar a aba nao passa pelo router.
  useBeforeUnload(
    useCallback((evento) => {
      if (!interceptarRef.current) return;
      evento.preventDefault();
      evento.returnValue = "";
    }, []),
  );

  const valor = useMemo<NavigationGuardValue>(
    () => ({
      registrarInterceptador,
      registrarSaidaPendente,
      continuarNavegacao,
      cancelarNavegacao,
      tentarSaida: () => {
        if (!interceptadorRef.current) return false;
        interceptadorRef.current();
        return true;
      },
      temSaidaBloqueada: () => interceptarRef.current,
    }),
    [registrarInterceptador, registrarSaidaPendente, continuarNavegacao, cancelarNavegacao],
  );

  return <NavigationGuardContext.Provider value={valor}>{children}</NavigationGuardContext.Provider>;
}

const NEUTRA: NavigationGuardValue = {
  registrarInterceptador: () => () => {},
  tentarSaida: () => false,
  temSaidaBloqueada: () => false,
  registrarSaidaPendente: () => {},
  continuarNavegacao: () => {},
  cancelarNavegacao: () => {},
};

/** Fora do provider (pagina isolada em teste) nada bloqueia. */
export function useNavigationGuardContext(): NavigationGuardValue {
  return useContext(NavigationGuardContext) ?? NEUTRA;
}
