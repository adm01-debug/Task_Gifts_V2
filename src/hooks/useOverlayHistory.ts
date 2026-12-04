import { useEffect, useRef } from "react";

interface EstadoDaPagina {
  usr?: Record<string, unknown> & { overlayBack?: string[] };
  [chave: string]: unknown;
}

function pilhaDeOverlays(): string[] {
  const usr = (window.history.state as EstadoDaPagina | null)?.usr;
  return usr?.overlayBack ?? [];
}

/**
 * Faz o Voltar (botao do sistema/gesto) fechar o overlay aberto em vez de
 * sair da pagina. Usa o history do react-router ({usr,key,idx}) atraves de
 * pushState/replaceState preservando `state`, porque um pushState cru apaga
 * `idx`/`key` e quebra navigate(-1) e a restauracao de scroll.
 *
 * Overlays empilhados: cada nivel consome a sua propria entrada. Fechar por
 * X/ESC desfaz so a entrada ainda viva e so se continuar na mesma pagina
 * (fechar e navegar nao deve voltar).
 */
export function useOverlayHistory(aberto: boolean, aoFechar: () => void, id?: string) {
  const fecharRef = useRef(aoFechar);
  const marcador = useRef<string | null>(null);

  useEffect(() => {
    fecharRef.current = aoFechar;
  }, [aoFechar]);

  useEffect(() => {
    if (!aberto) return;
    const minhaMarcacao = id ?? `overlay-${Math.random().toString(36).slice(2)}`;
    const caminhoAbertura = window.location.pathname + window.location.search;
    const estadoAtual = (window.history.state ?? {}) as EstadoDaPagina;
    window.history.pushState(
      { ...estadoAtual, usr: { ...(estadoAtual.usr ?? {}), overlayBack: [...pilhaDeOverlays(), minhaMarcacao] } },
      "",
    );
    marcador.current = minhaMarcacao;

    // Se o overlay empilhou por cima, o popstate volta para a entrada dele e
    // a nossa marcacao continua na pilha: nada a fechar neste nivel.
    const aoVoltar = () => {
      if (pilhaDeOverlays().includes(minhaMarcacao)) return;
      marcador.current = null;
      fecharRef.current();
    };
    window.addEventListener("popstate", aoVoltar);

    return () => {
      window.removeEventListener("popstate", aoVoltar);
      const vivo = marcador.current === minhaMarcacao;
      marcador.current = null;
      const naMesmaPagina = window.location.pathname + window.location.search === caminhoAbertura;
      if (vivo && naMesmaPagina && pilhaDeOverlays().includes(minhaMarcacao)) {
        window.history.back();
      }
    };
  }, [aberto, id]);
}
