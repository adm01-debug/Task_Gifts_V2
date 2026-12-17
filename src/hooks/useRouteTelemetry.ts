/**
 * page_view first-party por rota (etapa 193 do plano de UX).
 *
 * Emite `page_view` pelo `track()` a cada mudanca de location, com o padrao da
 * rota (`/trails/:id`, nunca o id real), a rota anterior, o tipo de navegacao
 * (PUSH/POP/REPLACE), viewport, papel e release. Query e hash nunca entram no
 * evento: `padraoDaRota` corta os dois antes de qualquer coisa.
 *
 * Dedupe por contador de navegacao, nao por `location.key`: em react-router a
 * key pertence a entrada do historico, entao voltar (POP) restaura a mesma key
 * do PUSH anterior e todo POP seria descartado — o aceite
 * "/ -> /loja -> voltar = PUSH,PUSH,POP" nunca fecharia. O contador so sobe
 * quando muda a navegacao (key + tipo + caminho), entao o StrictMode, que roda
 * o efeito duas vezes sobre a mesma navegacao, nao duplica o evento.
 */

import { useEffect, useRef } from "react";
import { useLocation, useNavigationType } from "react-router-dom";
import { coletaDeEventosPermitida, padraoDaRota, track } from "@/lib/trackEventos";

export type ContextoDeTelemetria = {
  /** Papel do usuario logado; `null` quando nao ha sessao. */
  papel?: string | null;
  /** Versao implantada, para cruzar mudanca de release com mudanca de rota. */
  release?: string | null;
};

export function useRouteTelemetry(contexto: ContextoDeTelemetria = {}): void {
  const location = useLocation();
  const tipoDeNavegacao = useNavigationType();
  const anterior = useRef<string | null>(null);
  const ultimaAssinatura = useRef<string | null>(null);
  const navegacoes = useRef(0);

  const { papel = null, release = null } = contexto;

  useEffect(() => {
    if (!coletaDeEventosPermitida()) return;

    const rota = padraoDaRota(location.pathname);
    const assinatura = `${location.key}|${tipoDeNavegacao}|${rota}`;

    // Sem sessao: anonimo nao entra em ux_events (decisao da revisao: o funil
    // de login fica fora da medicao para a policy poder ser TO authenticated).
    if (!papel) {
      anterior.current = rota;
      return;
    }

    if (ultimaAssinatura.current !== assinatura) {
      ultimaAssinatura.current = assinatura;
      navegacoes.current += 1;

      track("page_view", {
        rota,
        anterior: anterior.current,
        nav: tipoDeNavegacao,
        viewport: typeof window === "undefined" ? 1024 : window.innerWidth,
        papel,
        release,
      });
      anterior.current = rota;
    }
  }, [location.key, location.pathname, tipoDeNavegacao, papel, release]);
}
