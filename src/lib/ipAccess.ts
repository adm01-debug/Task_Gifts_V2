import { invokeEdgeSafe } from "@/lib/requestId";
import { isFunctionDeployed } from "@/lib/edgeAvailability";
import { logger } from "@/services/loggingService";

export interface IpVerificationResult {
  allowed: boolean;
  ip: string;
  reason: string;
  message: string;
}

const LIBERADO_POR_FALHA: IpVerificationResult = {
  allowed: true,
  ip: "",
  reason: "verificacao_indisponivel",
  message: "",
};

let consulta: Promise<IpVerificationResult> | null = null;

/**
 * Etapa 39: IpAccessGuard (montado em Providers, acima do AuthProvider) e a
 * tela de Auth chamavam verify-ip separadamente ao abrir a app — duas viagens
 * de rede e risco de 429 no rate limit da edge. O resultado é o mesmo para toda
 * a sessão, então fica em cache de módulo; `forcar` refaz a consulta.
 */
export function verificarAcessoIp(forcar = false): Promise<IpVerificationResult> {
  if (forcar || !consulta) consulta = executarVerificacao();
  return consulta;
}

async function executarVerificacao(): Promise<IpVerificationResult> {
  // Allowlist: não chama a rede se verify-ip não está na lista de deployadas.
  if (!isFunctionDeployed("verify-ip")) return LIBERADO_POR_FALHA;

  try {
    const { data, error, requestId } = await invokeEdgeSafe<IpVerificationResult>("verify-ip");
    if (error || !data) {
      // Fail open continua (indisponibilidade não pode travar o acesso), mas com
      // telemetria: sem registro não se sabe quantas vezes a restrição por IP
      // foi contornada por falha da edge.
      logger.apiError(
        `verifyIP (requestId=${requestId})`,
        new Error(error?.message ?? "Resposta vazia do verificador de IP"),
        "ipAccess",
      );
      return LIBERADO_POR_FALHA;
    }
    return data;
  } catch (err: unknown) {
    logger.apiError("IP check", err, "ipAccess");
    return LIBERADO_POR_FALHA;
  }
}

/** Limpa o cache da sessão (uso em testes e no retry da tela de bloqueio). */
export function limparCacheAcessoIp(): void {
  consulta = null;
}
