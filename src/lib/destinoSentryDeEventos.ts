/**
 * Liga os eventos de UX ao Sentry (etapas 183/185/193). Sem DSN configurado o
 * `addBreadcrumb`/`captureMessage` do SDK ja sao no-op, entao nao ha custo.
 */
import * as Sentry from "@sentry/react";
import { registrarDestinoDeEventos } from "./trackEventos";

export function ligarDestinoSentry(): () => void {
  return registrarDestinoDeEventos((evento, dados) => {
    Sentry.addBreadcrumb({
      category: evento === "vital" ? "performance" : "ux",
      level: "info",
      message: evento === "vital" ? `vital ${String(dados.nome)}` : evento,
      data: dados as Record<string, unknown>,
    });
    // Vitals sao medição de rotina (ruido se virar issue); o Sentry Performance
    // ja os consome pelo browserTracingIntegration.
    if (evento === "vital") return;
    Sentry.captureMessage(evento, {
      level: "info",
      fingerprint: [evento],
      tags: { evento },
      contexts: { ux: dados as Record<string, unknown> },
    });
  });
}
