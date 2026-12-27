import { logger } from "@/services/loggingService";

/**
 * Etapa 37: quando o websocket do realtime cai (rede móvel, aba em segundo
 * plano, token renovado), os eventos perdidos durante a queda nunca são
 * reenviados e o hook não fica sabendo — o ranking de liga, os kudos e o feed
 * ficam velhos até o staleTime de 5 min vencer (Providers.tsx:36), porque
 * refetchOnWindowFocus está desligado (Providers.tsx:38). Ao receber status de
 * erro/fechamento, revalidamos as queries do hook — e de novo quando o canal
 * volta a `SUBSCRIBED`, porque o refetch feito durante a queda não cobre o que
 * mudou até a reconexão.
 */
export function tratarStatusRealtime(
  rotulo: string,
  revalidar: () => void,
  // O mesmo status CLOSED chega quando o proprio cleanup do efeito chama
  // removeChannel: nesse caso o canal nao "caiu", foi descartado de proposito e
  // revalidar so gasta rede de um componente que ja saiu da tela.
  canalAtivo: () => boolean = () => true,
) {
  let caiu = false;
  return (status: string) => {
    if (status === "SUBSCRIBED") {
      if (caiu && canalAtivo()) revalidar();
      caiu = false;
      return;
    }
    if (status !== "CHANNEL_ERROR" && status !== "TIMED_OUT" && status !== "CLOSED") return;
    if (!canalAtivo()) return;
    caiu = true;
    logger.warn(`Canal realtime ${rotulo} caiu (${status}); revalidando queries`, "realtime");
    revalidar();
  };
}
