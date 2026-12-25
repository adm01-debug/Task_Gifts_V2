/**
 * @fileoverview Tratamento canônico de erros de Edge Functions (Fase 24).
 * @module lib/edgeErrors
 *
 * Contexto do incidente que originou este módulo:
 * `supabase.functions.invoke` NÃO lança em respostas não-2xx — ele devolve
 * `{ data: null, error: FunctionsHttpError }`, com o `Response` original
 * pendurado em `error.context`. Componentes que liam `data.error` direto
 * quebravam com `TypeError: Cannot read properties of null`, resultando em
 * tela branca quando a função respondia 429 (rate limit).
 *
 * Este módulo centraliza:
 *  1. extração segura de status/corpo do `Response` de contexto;
 *  2. classificação determinística (pura, testável) do erro;
 *  3. mensagens em PT-BR prontas para UI, sem vazar detalhes internos.
 */

/** Categorias estáveis usadas por UI e telemetria. */
export type EdgeErrorKind =
  | "rate_limited"
  | "payment_required"
  | "unauthorized"
  | "forbidden"
  | "not_found"
  | "validation"
  | "bad_request"
  | "server_error"
  | "network"
  | "unknown";

export interface EdgeErrorPayload {
  error?: unknown;
  message?: unknown;
  retryAfter?: unknown;
  /** Código do gateway do Supabase (ex.: "NOT_FOUND" quando a função não existe). */
  code?: unknown;
  /**
   * Campos inválidos do formato único 422 das edge functions
   * (`supabase/functions/_shared/validation.ts`). Chega como `unknown` porque o
   * corpo vem da rede: quem normaliza é `pickValidationFields`.
   */
  fields?: unknown;
}

/** Um campo inválido do 422, já normalizado para uso na UI. */
export interface EdgeValidationField {
  /** Caminho do campo ("user_ids.2", "event.type"); "(body)" quando é o corpo inteiro. */
  field: string;
  message: string;
  code: string;
}

/**
 * Códigos de máquina do formato único 422 (`_shared/validation.ts`). São
 * MAIÚSCULOS e viajam em `payload.code`, não em `payload.error`.
 */
export const VALIDATION_ERROR_CODES = [
  "VALIDATION_ERROR",
  "INVALID_JSON",
  "UNSUPPORTED_VERSION",
] as const;
export type ValidationErrorCode = (typeof VALIDATION_ERROR_CODES)[number];

export interface EdgeErrorInfo {
  kind: EdgeErrorKind;
  /** Status HTTP quando conhecido. `null` para falhas de rede/erros locais. */
  status: number | null;
  /** Segundos sugeridos de espera (apenas em `rate_limited`). */
  retryAfterSeconds: number | null;
  /**
   * Código curto devolvido pela edge em `payload.error` (`rate_limited`,
   * `credencial_nao_encontrada`, ...). Status com mensagem fixa (401/429)
   * descartariam o código, e a tela não teria como diferenciar os motivos.
   */
  payloadCode?: string | null;
  /** Mensagem amigável em PT-BR, segura para exibir ao usuário. */
  message: string;
  /** Indica se faz sentido oferecer "Tentar novamente" imediatamente. */
  retryable: boolean;
  /**
   * Campos recusados pelo 422 do contrato. Sempre presente (vazio fora de 422 e
   * em `INVALID_JSON`, que não tem campo a apontar), para o formulário poder
   * marcar o campo errado em vez de mostrar só "2 campo(s) inválido(s)".
   */
  fields: EdgeValidationField[];
  /**
   * Só em 404: `true` quando o gateway respondeu que a FUNÇÃO não existe
   * (`{"code":"NOT_FOUND"}`), e não quando o handler devolveu 404 de negócio
   * ("assinatura não encontrada"). Um 404 de negócio não pode desabilitar a
   * função inteira para o resto da sessão.
   */
  functionMissing?: boolean;
}

const DEFAULT_RETRY_AFTER = 60;
const MAX_RETRY_AFTER = 3600;

/** Retorna a string apenas se ela tiver conteúdo útil. */
function nonEmpty(value: string | null | undefined): string | null {
  return typeof value === "string" && value.trim() !== "" ? value : null;
}

/** Normaliza `retryAfter` vindo do corpo JSON ou do header `Retry-After`. */
export function normalizeRetryAfter(raw: unknown): number {
  const value =
    typeof raw === "number"
      ? raw
      : typeof raw === "string" && raw.trim() !== ""
        ? Number(raw)
        : Number.NaN;

  if (!Number.isFinite(value) || value <= 0) return DEFAULT_RETRY_AFTER;
  return Math.min(Math.ceil(value), MAX_RETRY_AFTER);
}

function pickPayloadMessage(payload: EdgeErrorPayload | null): string | null {
  if (!payload) return null;
  const candidate = payload.error ?? payload.message;
  if (typeof candidate === "string" && candidate.trim() !== "") {
    // Não repassamos stacks/SQL para a UI.
    if (candidate.length > 180 || /\bat\s.+:\d+:\d+/.test(candidate)) return null;
    return candidate;
  }
  return null;
}

/**
 * Códigos das edges são identificadores (`snake_case`). A mensagem humana
 * também chega em `error` (ver `_shared/contracts/README.md`), então só
 * aceitamos o que parece código — assim nada de prosa interna vaza para a UI.
 */
const PAYLOAD_CODE_PATTERN = /^[a-z][a-z0-9_]{0,39}$/;

/** Código curto de `payload.error`, quando ele é um identificador. */
export function pickPayloadCode(payload: EdgeErrorPayload | null): string | null {
  const candidate = payload?.error;
  if (typeof candidate === "string" && PAYLOAD_CODE_PATTERN.test(candidate)) return candidate;
  // Formato único 422: o código de máquina está em `code` (MAIÚSCULO) e `error`
  // é cópia da frase em PT-BR, que o regex acima descarta de propósito.
  const unified = payload?.code;
  return typeof unified === "string" &&
      (VALIDATION_ERROR_CODES as readonly string[]).includes(unified)
    ? unified
    : null;
}

/**
 * Normaliza `payload.fields` do 422. Descarta item que não tenha `field` string:
 * o corpo vem da rede e um item malformado não pode derrubar a tela nem marcar
 * um campo que não existe no formulário.
 */
export function pickValidationFields(payload: EdgeErrorPayload | null): EdgeValidationField[] {
  const raw = payload?.fields;
  if (!Array.isArray(raw)) return [];
  const out: EdgeValidationField[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const { field, message, code } = item as Record<string, unknown>;
    if (typeof field !== "string" || field.trim() === "") continue;
    out.push({
      field,
      message: typeof message === "string" ? message : "",
      code: typeof code === "string" ? code : "",
    });
  }
  return out;
}

/**
 * Classificador puro — sem I/O, para simulação exaustiva em testes.
 */
export function classifyEdgeError(
  status: number | null,
  payload: EdgeErrorPayload | null,
  fallbackMessage?: string,
): EdgeErrorInfo {
  const payloadMessage = pickPayloadMessage(payload);

  if (status === null) {
    return {
      kind: "network",
      status: null,
      retryAfterSeconds: null,
      message:
        nonEmpty(fallbackMessage) ??
        "Falha de conexão com o servidor. Verifique sua internet e tente novamente.",
      retryable: true,
      fields: [],
    };
  }

  if (status === 429) {
    const seconds = normalizeRetryAfter(payload?.retryAfter);
    return {
      kind: "rate_limited",
      status,
      retryAfterSeconds: seconds,
      message: `Muitas solicitações seguidas. Tente novamente em ${seconds} segundos.`,
      retryable: false,
      fields: [],
    };
  }

  if (status === 402) {
    return {
      kind: "payment_required",
      status,
      retryAfterSeconds: null,
      message: "Créditos de IA insuficientes no momento. Fale com um administrador.",
      retryable: false,
      fields: [],
    };
  }

  if (status === 401) {
    return {
      kind: "unauthorized",
      status,
      retryAfterSeconds: null,
      message: "Sessão expirada. Entre novamente para continuar.",
      retryable: false,
      fields: [],
    };
  }

  if (status === 403) {
    return {
      kind: "forbidden",
      status,
      retryAfterSeconds: null,
      message: payloadMessage ?? "Você não tem permissão para esta ação.",
      retryable: false,
      fields: [],
    };
  }

  // 422 é o formato único de validação das edge functions: além da frase resumo
  // ("2 campo(s) inválido(s)"), o corpo diz QUAIS campos falharam. Classificar
  // junto com os demais 4xx jogava essa lista fora.
  if (status === 422) {
    const fields = pickValidationFields(payload);
    return {
      kind: "validation",
      status,
      retryAfterSeconds: null,
      message: payloadMessage ?? "Os dados enviados não foram aceitos. Revise os campos e tente de novo.",
      retryable: false,
      fields,
    };
  }

  if (status === 404) {
    return {
      kind: "not_found",
      status,
      retryAfterSeconds: null,
      message: payloadMessage ?? "Recurso não encontrado.",
      retryable: false,
      fields: [],
      functionMissing: payload?.code === "NOT_FOUND" && payload?.error === undefined,
    };
  }

  if (status >= 500) {
    return {
      kind: "server_error",
      status,
      retryAfterSeconds: null,
      message: "O serviço está instável no momento. Tente novamente em instantes.",
      retryable: true,
      fields: [],
    };
  }

  if (status >= 400) {
    return {
      kind: "bad_request",
      status,
      retryAfterSeconds: null,
      message: payloadMessage ?? "Não foi possível concluir a solicitação.",
      retryable: false,
      fields: [],
    };
  }

  return {
    kind: "unknown",
    status,
    retryAfterSeconds: null,
    message: payloadMessage ?? nonEmpty(fallbackMessage) ?? "Ocorreu um erro inesperado.",
    retryable: true,
    fields: [],
  };
}

interface ErrorWithContext {
  context?: unknown;
  message?: unknown;
}

/** Lê status + corpo do `Response` anexado pelo supabase-js, sem lançar. */
async function readContext(
  err: unknown,
): Promise<{ status: number | null; payload: EdgeErrorPayload | null }> {
  const context = (err as ErrorWithContext | null)?.context as
    | (Response & { status?: number })
    | undefined;

  if (!context || typeof context.status !== "number") {
    return { status: null, payload: null };
  }

  let payload: EdgeErrorPayload | null = null;
  try {
    const cloned = typeof context.clone === "function" ? context.clone() : context;
    payload = (await cloned.json()) as EdgeErrorPayload;
  } catch {
    payload = null;
  }

  // Header padrão prevalece quando o corpo não trouxe `retryAfter`.
  if (payload && payload.retryAfter == null && typeof context.headers?.get === "function") {
    const header = context.headers.get("retry-after");
    if (header) payload = { ...payload, retryAfter: header };
  }

  return { status: context.status, payload };
}

/**
 * Ponto de entrada para componentes/serviços: transforma qualquer erro de
 * `functions.invoke` em informação estruturada e segura.
 */
export async function describeEdgeError(err: unknown): Promise<EdgeErrorInfo> {
  const fallback =
    err instanceof Error
      ? err.message
      : typeof err === "string"
        ? err
        : undefined;

  const { status, payload } = await readContext(err);
  return { ...classifyEdgeError(status, payload, fallback), payloadCode: pickPayloadCode(payload) };
}

/** Açúcar sintático quando só a mensagem importa. */
export async function describeEdgeErrorMessage(err: unknown): Promise<string> {
  return (await describeEdgeError(err)).message;
}
