/**
 * Liga os eventos de UX ao Sentry (etapas 183/185/193). Sem DSN configurado o
 * `addBreadcrumb`/`metrics` do SDK ja sao no-op, entao nao ha custo.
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
    // Vitals sao medicao de rotina (ruido se virar issue); quem os consome
    // hoje e o track() da etapa 185 e o breadcrumb acima.
    if (evento === "vital") return;
    // Contagem em métrica, não em `captureMessage`: cada mensagem gastaria a
    // cota de erros do plano. Vai só o nome do evento, sem os dados.
    Sentry.metrics.count(`ux.${evento}`, 1);
  });
}
