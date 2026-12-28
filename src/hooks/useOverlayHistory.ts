import { useEffect, useRef } from "react";

interface EstadoDaPagina {
  usr?: Record<string, unknown> & { overlayBack?: string[] };
  [chave: string]: unknown;
}

/** Quando o Voltar fechou um overlay (ver consumiuGestoDeVoltar). */
let consumidoEm = 0;

/**
 * True quando o Voltar acabou de ser consumido por um overlay (ex.: a gaveta
 * "Mais"). O `useSwipeNavigation` usa isso para fechar a gaveta sem tambem
 * sair da pagina no mesmo gesto.
 */
export function consumiuGestoDeVoltar(): boolean {
  return consumidoEm > 0 && Date.now() - consumidoEm < 500;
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
 * X/ESC desfaz so a entrada ainda viva: se a pessoa continua na mesma pagina,
 * com `history.back()`; se ja navegou (fechar e trocar de tela no mesmo
 * clique), tirando a marcacao do estado, para nao voltar depois da navegacao.
 */
export function useOverlayHistory(aberto: boolean, aoFechar: () => void, id?: string) {
  const fecharRef = useRef(aoFechar);
  const marcador = useRef<string | null>(null);
  // Fechamento ja tratado (limpeza do effect ou Voltar). O unmount logo depois
  // (ex.: fechar por Esc desmonta o MobileBottomNav) nao repete o trabalho.
  const saidaFeita = useRef(false);
  // O que o effect atual ja fez: o cleanup pode rodar antes do commit da nova
  // abertura (navegacao no mesmo clique), entao ele nao pode depender de refs
  // compartilhadas entre aberturas.
  const pilhaNaAbertura = useRef<string[]>([]);

  useEffect(() => {
    fecharRef.current = aoFechar;
  }, [aoFechar]);

  useEffect(() => {
    if (!aberto) return;
    const minhaMarcacao = id ?? `overlay-${Math.random().toString(36).slice(2)}`;
    const caminhoAbertura = window.location.pathname + window.location.search;
    saidaFeita.current = false;
    const estadoAtual = (window.history.state ?? {}) as EstadoDaPagina;
    pilhaNaAbertura.current = pilhaDeOverlays();
    window.history.pushState(
      { ...estadoAtual, usr: { ...(estadoAtual.usr ?? {}), overlayBack: [...pilhaNaAbertura.current, minhaMarcacao] } },
      "",
    );
    marcador.current = minhaMarcacao;

    // Se o overlay empilhou por cima, o popstate volta para a entrada dele e
    // a nossa marcacao continua na pilha: nada a fechar neste nivel.
    const aoVoltar = () => {
      // Entrada ja consumida e overlay ainda aberto (formulario que pediu
      // confirmacao): outro popstate reabriria a confirmacao sem parar.
      if (marcador.current !== minhaMarcacao) return;
      if (pilhaDeOverlays().includes(minhaMarcacao)) return;
      // A entrada ja saiu: a limpeza do effect nao precisa desfazer nada.
      saidaFeita.current = true;
      consumidoEm = Date.now();
      marcador.current = null;
      fecharRef.current();
    };
    window.addEventListener("popstate", aoVoltar);

    return () => {
      window.removeEventListener("popstate", aoVoltar);
      const vivo = marcador.current === minhaMarcacao;
      marcador.current = null;
      // Rede de seguranca do effect de fechamento (rodada em outro commit):
      // fechar e navegar na mesma acao tira a entrada do estado da rota nova,
      // senao o proximo Voltar cai numa rota ja coberta pelo overlay.
      const estado = window.history.state as EstadoDaPagina | null;
      if (!vivo || !pilhaDeOverlays().includes(minhaMarcacao)) return;
      if (saidaFeita.current) return;
      saidaFeita.current = true;
      if (window.location.pathname + window.location.search === caminhoAbertura) {
        window.history.back();
        return;
      }
      if (!estado) return;
      window.history.replaceState(
        { ...estado, usr: { ...(estado.usr ?? {}), overlayBack: pilhaNaAbertura.current } },
        "",
      );
    };
  }, [aberto, id]);

  // Overlay fechado por qualquer via (X, backdrop, Esc, arrastar): a entrada
  // sai agora, no mesmo passo. Esperar o cleanup do effect nao serve: se o
  // mesmo clique tambem navega, o unico `history.back` possivel chega depois
  // da navegacao e tira a pessoa da tela nova.
  useEffect(() => {
    if (aberto || saidaFeita.current) return;
    const marcadorVivo = marcador.current;
    if (!marcadorVivo || !pilhaDeOverlays().includes(marcadorVivo)) return;
    saidaFeita.current = true;
    window.history.back();
  }, [aberto]);
}
