/**
 * Request ID propagation helper (Fase 23).
 *
 * Gera um requestId único por chamada e envia como `x-request-id` para
 * Edge Functions, permitindo correlação end-to-end com breadcrumbs do Sentry
 * (ver `supabase/functions/_shared/sentry.ts` → `withSentry`).
 *
 * Uso preferido:
 *   const { data, error } = await invokeEdge('ai-coach', { body });
 */
import { supabase } from "@/integrations/supabase/client";
import { describeEdgeError, type EdgeErrorInfo } from "@/lib/edgeErrors";
import {
  isFunctionDeployed,
  isEdgeAvailable,
  isEdgeSkillsDisabled,
  markEdgeUnavailable,
} from "@/lib/edgeAvailability";
import { encerrarSeSessaoMorta, renovarSessaoApos401 } from "@/lib/sessaoExpirada";
import * as Sentry from "@sentry/react";

/**
 * Correlação com o Sentry: cada invocação gera breadcrumb com `requestId`,
 * e falhas marcam a tag `edge.request_id`. Isso permite cruzar o evento do
 * front com os logs da edge function (`withSentry` injeta o mesmo id).
 * Envolvido em try/catch porque telemetria jamais pode quebrar o fluxo.
 */
function breadcrumb(
  fnName: string,
  requestId: string,
  level: "info" | "error",
  extra?: Record<string, unknown>,
): void {
  try {
    Sentry.addBreadcrumb({
      category: "edge-function",
      type: "http",
      level,
      message: `${fnName} (${requestId})`,
      data: { fnName, requestId, ...extra },
    });
  } catch {
    /* telemetria é best-effort */
  }
}

function tagFailure(fnName: string, requestId: string, info: EdgeErrorInfo): void {
  try {
    Sentry.withScope((scope) => {
      scope.setTag("edge.function", fnName);
      scope.setTag("edge.request_id", requestId);
      scope.setTag("edge.error_kind", info.kind);
      scope.setContext("edge_error", {
        status: info.status,
        kind: info.kind,
        retryable: info.retryable,
        retryAfterSeconds: info.retryAfterSeconds,
      });
      // Erros de rate limit/permissão são esperados: registramos como mensagem,
      // não como exceção, para não poluir o alerting com ruído operacional.
      scope.setLevel(info.kind === "server_error" || info.kind === "network" ? "error" : "warning");
      Sentry.captureMessage(`edge:${fnName}:${info.kind}`);
    });
  } catch {
    /* telemetria é best-effort */
  }
}

export function newRequestId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `req_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

type InvokeOptions = Parameters<typeof supabase.functions.invoke>[1] & {
  requestId?: string;
};

export async function invokeEdge<T = unknown>(
  fnName: string,
  options: InvokeOptions = {},
) {
  const requestId = options.requestId ?? newRequestId();
  const headers = {
    "x-request-id": requestId,
    ...(options.headers ?? {}),
  };
  const result = await supabase.functions.invoke<T>(fnName, {
    ...options,
    headers,
  });
  breadcrumb(fnName, requestId, result.error ? "error" : "info", {
    ok: !result.error,
  });
  return { ...result, requestId };
}
/**
 * Backoff exponencial com jitter determinístico por tentativa.
 * Exportado puro para permitir simulação exaustiva em testes.
 */
export function backoffDelayMs(attempt: number, baseMs = 300, capMs = 8000): number {
  const safeAttempt = Number.isFinite(attempt) && attempt > 0 ? Math.floor(attempt) : 1;
  const exponential = Math.min(baseMs * 2 ** (safeAttempt - 1), capMs);
  // Jitter de até 25% evita "thundering herd" quando vários clientes falham juntos.
  const jitter = exponential * 0.25 * Math.random();
  return Math.round(Math.min(exponential + jitter, capMs));
}

export interface SafeInvokeResult<T> {
  data: T | null;
  error: EdgeErrorInfo | null;
  requestId: string;
  attempts: number;
}

/**
 * `invokeEdge` + tratamento canônico de erro + retry apenas em falhas
 * transitórias (rede/5xx). Nunca repete 429/401/403/4xx — repetir um rate
 * limit só piora o problema que o originou.
 */
export async function invokeEdgeSafe<T = unknown>(
  fnName: string,
  options: InvokeOptions & { maxAttempts?: number } = {},
): Promise<SafeInvokeResult<T>> {
  // Default 1: toda chamada aqui é POST para uma função com efeito (push,
  // webhook, dispositivo, geração de curso). Repetir sozinho duplica o efeito;
  // quem é idempotente pede maxAttempts explicitamente.
  const { maxAttempts = 1, ...invokeOptions } = options;

  // Global kill-switch: when edge skills are disabled (set via
  // localStorage "edge-skills:disabled"), every call short-circuits without
  // touching the network. Useful while the functions are still being deployed.
  // Layer 1 — compiled allowlist (zero network traffic for undeployed functions):
  if (!isFunctionDeployed(fnName)) {
    return {
      data: null,
      error: {
        kind: "not_found",
        status: 404,
        retryAfterSeconds: null,
        message: `Edge function '${fnName}' nao encontrada (allowlist)`,
        retryable: false,
        fields: [],
      },
      requestId: invokeOptions.requestId ?? newRequestId(),
      attempts: 0,
    };
  }

  if (isEdgeSkillsDisabled() || isEdgeAvailable(fnName) === false) {
    return {
      data: null,
      error: {
        kind: "not_found",
        status: 404,
        retryAfterSeconds: null,
        message: `Edge function '${fnName}' desabilitada`,
        retryable: false,
        fields: [],
      },
      requestId: invokeOptions.requestId ?? newRequestId(),
      attempts: 0,
    };
  }

  const requestId = invokeOptions.requestId ?? newRequestId();
  let lastError: EdgeErrorInfo | null = null;
  let usedAttempts = 0;
  let sessaoRenovada = false;
  let limite = Math.max(1, maxAttempts);

  for (let attempt = 1; attempt <= limite; attempt++) {
    usedAttempts = attempt;
    const { data, error } = await invokeEdge<T>(fnName, { ...invokeOptions, requestId });

    if (!error) {
      return { data: (data ?? null) as T | null, error: null, requestId, attempts: attempt };
    }

    lastError = await describeEdgeError(error);
    tagFailure(fnName, requestId, lastError);

    // Só desabilita a função quando o GATEWAY disse que ela não existe. Um 404
    // de negócio vindo do handler (assinatura/recurso inexistente) desabilitava
    // a função inteira para o resto da sessão.
    if (lastError.status === 404) {
      if (lastError.functionMissing === true) markEdgeUnavailable(fnName);
      break;
    }

    // Etapa 28: 401 de token vencido ganha um refresh e uma reexecução (a
    // recusa acontece antes de qualquer efeito). 401 com código próprio do
    // handler (ex.: passkey `challenge_invalido`) não é problema de sessão.
    if (lastError.kind === "unauthorized" && !lastError.payloadCode) {
      if (sessaoRenovada) {
        await encerrarSeSessaoMorta();
        break;
      }
      if (!(await renovarSessaoApos401())) break;
      sessaoRenovada = true;
      limite += 1;
      continue;
    }

    if (!lastError.retryable || attempt >= limite) break;

    await new Promise((resolve) => setTimeout(resolve, backoffDelayMs(attempt)));
  }

  return { data: null, error: lastError, requestId, attempts: usedAttempts };
}
