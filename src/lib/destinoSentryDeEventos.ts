/**
 * Liga os eventos de UX ao Sentry (etapa 183/193). Sem DSN configurado o
 * `addBreadcrumb`/`captureMessage` do SDK ja sao no-op, entao nao ha custo.
 */
import * as Sentry from "@sentry/react";
import { registrarDestinoDeEventos } from "./trackEventos";

export function ligarDestinoSentry(): () => void {
  return registrarDestinoDeEventos((evento, dados) => {
    Sentry.addBreadcrumb({
      category: "ux",
      level: "info",
      message: evento,
      data: dados as Record<string, unknown>,
    });
    Sentry.captureMessage(evento, {
      level: "info",
      fingerprint: [evento],
      tags: { evento },
      contexts: { ux: dados as Record<string, unknown> },
    });
  });
}
