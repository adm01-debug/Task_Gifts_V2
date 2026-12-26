// Dynamic import keeps Sentry optional and avoids type-check pulling the module.
// deno-lint-ignore no-explicit-any
let SentryMod: any = null;
let initPromise: Promise<void> | null = null;

async function getSentry(): Promise<any> {
  const dsn = Deno.env.get("SENTRY_DSN");
  if (!dsn) return null;
  if (SentryMod) return SentryMod;
  if (!initPromise) {
    initPromise = (async () => {
      try {
        // @ts-ignore - runtime dynamic import; type-check skipped
        // `deno.land/x/sentry` nao existe mais (404 desde 2026-12): o import
        // falhava sempre e nenhum erro de edge function chegava ao Sentry.
        // `esm.sh/@sentry/deno@11.27.0` serve o pacote oficial compilado para
        // Deno, versao pinada - nao depende de node_modules no bundle.
        const mod = await import("https://esm.sh/@sentry/deno@11.27.0");
        mod.init({
          dsn,
          tracesSampleRate: 1.0,
          environment: Deno.env.get("SENTRY_ENV") ?? "production",
          // Nenhuma forma de dado de pessoa sai daqui (ver limparEvento).
          beforeSend: limparEvento,
        });
        SentryMod = mod;
      } catch (e) {
        console.error("[sentry] init failed", e);
      }
    })();
  }
  await initPromise;
  return SentryMod;
}

/**
 * Máscara do que sai da edge para o Sentry: e-mail, CPF, telefone, token e
 * segredo de URL. O front tem a equivalente em `src/lib/sentryPrivacidade.ts`.
 *
 * Limite: reconhece FORMATO. Nome de pessoa em texto livre não é reconhecido —
 * por isso mensagem de erro não pode carregar nome.
 */
const EXTENSOES = "pdf|docx?|xlsx?|csv|jpe?g|png|webp|gif|heic|zip|xml|ofx|txt|mp4|pfx";

const PADROES: Array<[RegExp, string]> = [
  [/\[(?:aria-label|title|alt|name)="[\s\S]*?"\]/g, ""],
  [/(\/(?:verificar)\/)[^/\s?#"'<>()]+/gi, "$1[codigo]"],
  [/(Failing row contains )\([\s\S]*\)/g, "$1([valor])"],
  [
    /(\/storage\/v1\/(?:object|render\/image)\/(?:(?:public|sign|authenticated|info|list|upload)\/)*[^/\s?#"'<>]+\/)[^\s?#"'<>]+/g,
    "$1[arquivo]",
  ],
  [new RegExp(`(["'])[^"'/\\n]{1,200}\\.(?:${EXTENSOES})\\1`, "gi"), "$1[arquivo]$1"],
  [new RegExp(`/[^/\\n"'?#]{1,200}\\.(?:${EXTENSOES})(?![\\w.])`, "gi"), "/[arquivo]"],
  [new RegExp(`[^\\s/"'()=:]+\\.(?:${EXTENSOES})(?![\\w.])`, "gi"), "[arquivo]"],
  // JWT (sessão do Supabase) — nunca pode sair.
  [/eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g, "[token]"],
  [/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[email]"],
  // Detalhe do Postgres: `Key (nome)=(Maria da Silva) already exists`.
  [/\)=\([^)]{1,200}\)/g, ")=([valor])"],
  [/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g, "[cpf]"],
  [/\+?\b55[\s.-]?\(?[1-9]\d\)?[\s.-]?9?\d{4}[\s.-]?\d{4}\b/g, "[telefone]"],
  [/(?:\+?55\s?)?\(?\b[1-9]\d\)?[\s.-]?9?\d{4}[\s.-]?\d{4}\b/g, "[telefone]"],
];

/** Troca e-mail, CPF, telefone, token e valor de chave do Postgres por marcadores. */
export function mascararTexto(texto: string): string {
  let saida = texto;
  for (const [padrao, marcador] of PADROES) saida = saida.replace(padrao, marcador);
  return saida;
}

const PROFUNDIDADE_MAXIMA = 6;
const CHAVE_SECRETA = /token|senha|password|passwd|secret|authorization|api_?key|cookie/i;
/** `nome` e `email` saem mesmo quando estão dentro de um objeto (`user.nome`). */
const CHAVE_DADO_PESSOAL = /^nome$|^email$/i;
const CHAVE_DESCARTADA = /(^|\.)(referr?er|aria-label|title|alt)$/i;

function soCodigoEMensagem(valor: unknown): unknown {
  if (valor === null || typeof valor !== "object") return valor;
  const { code, message } = valor as Record<string, unknown>;
  return { code, message };
}

/**
 * Aplica a máscara em todo texto de um valor. Segredo vira `[oculto]`, `nome` e
 * `email` de qualquer nível viram marcador, e abaixo da profundidade máxima o
 * conteúdo é cortado em vez de sair sem máscara.
 */
export function mascararValor(valor: unknown, profundidade = 0): unknown {
  if (typeof valor === "string") return mascararTexto(valor);
  if (valor === null || typeof valor !== "object") return valor;
  if (profundidade >= PROFUNDIDADE_MAXIMA) return "[cortado]";
  if (Array.isArray(valor)) return valor.map((item) => mascararValor(item, profundidade + 1));
  const saida: Record<string, unknown> = {};
  for (const [chave, item] of Object.entries(valor as Record<string, unknown>)) {
    if (CHAVE_DESCARTADA.test(chave)) continue;
    if (CHAVE_SECRETA.test(chave)) saida[chave] = "[oculto]";
    else if (CHAVE_DADO_PESSOAL.test(chave) && typeof item === "string" && item !== "") {
      saida[chave] = "[oculto]";
    } else {
      const bruto = chave === "__serialized__" ? soCodigoEMensagem(item) : item;
      saida[chave] = mascararValor(bruto, profundidade + 1);
    }
  }
  return saida;
}

/** Texto livre: máscara e corte da query string de URLs citadas. */
export function limparTexto(texto: string): string {
  return mascararTexto(texto).replace(/((?:https?:\/\/|\/)[^\s?#"'<>]*)[?#][^\s"'<>)]*/g, "$1");
}

/**
 * Usuário do evento: só o identificador interno sai. E-mail, nome, IP e
 * endereço nunca chegam ao Sentry, mesmo que o SDK os preencha sozinho.
 */
export function usuarioSeguro(
  valor: unknown,
): { id?: string; username?: string } | undefined {
  if (valor === null || typeof valor !== "object") return undefined;
  const { id, username } = valor as Record<string, unknown>;
  const saida: { id?: string; username?: string } = {};
  if (typeof id === "string" && id !== "") saida.id = id;
  if (typeof username === "string" && username !== "") saida.username = mascararTexto(username);
  return Object.keys(saida).length > 0 ? saida : undefined;
}

/** `beforeSend` da edge: limpa mensagem, extras, breadcrumbs, usuário e request. */
// deno-lint-ignore no-explicit-any
export function limparEvento<T>(entrada: T): T {
  // O evento do Sentry é um objeto solto de campos opcionais; aqui ele é
  // tratado como qualquer e devolvido no tipo de entrada (`beforeSend` exige).
  // deno-lint-ignore no-explicit-any
  const evento = entrada as any;
  if (!evento) return entrada;
  if (typeof evento.message === "string") evento.message = limparTexto(evento.message);
  if (evento.logentry?.message) evento.logentry.message = limparTexto(String(evento.logentry.message));
  if (evento.exception) {
    if (Array.isArray(evento.exception.values)) {
      for (const excecao of evento.exception.values) {
        if (typeof excecao?.value === "string") excecao.value = limparTexto(excecao.value);
        if (typeof excecao?.type === "string") excecao.type = limparTexto(excecao.type);
      }
    }
    if (typeof evento.exception.message === "string") {
      evento.exception.message = limparTexto(evento.exception.message);
    }
  }
  if (evento.extra) evento.extra = mascararValor(evento.extra) as unknown;
  if (evento.tags) evento.tags = mascararValor(evento.tags) as unknown;
  if (evento.contexts) evento.contexts = mascararValor(evento.contexts) as unknown;
  if (Array.isArray(evento.breadcrumbs)) {
    evento.breadcrumbs = evento.breadcrumbs.map((crumb: Record<string, unknown>) => ({
      ...crumb,
      message: typeof crumb?.message === "string" ? limparTexto(crumb.message) : crumb?.message,
      data: crumb?.data ? mascararValor(crumb.data) : crumb?.data,
    }));
  }
  if (evento.user) evento.user = usuarioSeguro(evento.user);
  if (evento.request) {
    const { url } = evento.request as Record<string, unknown>;
    const seguro: Record<string, unknown> = {
      method: (evento.request as Record<string, unknown>).method,
    };
    if (typeof url === "string") seguro.url = limparTexto(url);
    evento.request = seguro;
  }
  return entrada;
}

export const initSentry = () => {
  // Fire and forget; getSentry() is idempotent
  void getSentry();
};

export const captureException = (error: unknown, context?: Record<string, unknown>) => {
  console.error(error);
  void getSentry().then((s) => {
    if (s) s.captureException(error as Error, { extra: context });
  });
};

export const captureMessage = (
  message: string,
  level: "info" | "warning" | "error" = "info",
  context?: Record<string, unknown>,
) => {
  console.info(`[sentry:${level}] ${message}`, context ? JSON.stringify(context) : "");
  void getSentry().then((s) => {
    if (s) s.captureMessage(message, { level, extra: context });
  });
};

export const addBreadcrumb = (
  message: string,
  data?: Record<string, unknown>,
  level: "info" | "warning" | "error" = "info",
  category = "edge",
) => {
  void getSentry().then((s) => {
    if (s) s.addBreadcrumb({ message, data, level, category, timestamp: Date.now() / 1000 });
  });
};

/**
 * Records a numeric metric as a structured log line and a Sentry breadcrumb.
 * Use for durations (ms), attempts, sizes, counts, etc.
 */
export const recordMetric = (
  fnName: string,
  metric: string,
  value: number,
  tags?: Record<string, string | number | boolean | null | undefined>,
) => {
  const payload = { metric, value, ...(tags ?? {}) };
  console.info(`[${fnName}] metric`, JSON.stringify(payload));
  addBreadcrumb(`${fnName}:metric:${metric}`, payload, "info", "metric");
};

/**
 * Measures the duration of an async step and records it via recordMetric.
 * Adds start/end breadcrumbs for step-by-step traceability.
 */
export const timeStep = async <T>(
  fnName: string,
  step: string,
  fn: () => Promise<T>,
  tags?: Record<string, string | number | boolean | null | undefined>,
): Promise<T> => {
  const started = Date.now();
  addBreadcrumb(`${fnName}:${step}:start`, tags);
  try {
    const result = await fn();
    const duration = Date.now() - started;
    recordMetric(fnName, `${step}.duration_ms`, duration, { ...tags, status: "ok" });
    return result;
  } catch (err) {
    const duration = Date.now() - started;
    recordMetric(fnName, `${step}.duration_ms`, duration, { ...tags, status: "error" });
    throw err;
  }
};

/**
 * Headers de resposta que o navegador precisa enxergar: correlacao de request e
 * o aviso de versao/depreciacao de contrato (RFC 8594 / RFC 9745), escrito por
 * `_shared/contracts/webhook-dispatcher.ts`. Minusculo: e assim que o header
 * `Access-Control-Expose-Headers` e comparado.
 */
export const EXPOSED_HEADERS = [
  "x-request-id",
  "x-contract-version",
  "deprecation",
  "sunset",
  "link",
] as const;

/**
 * Wraps an edge function handler with Sentry init, request breadcrumbs,
 * requestId correlation and centralized exception capture.
 */
export const withSentry = (
  fnName: string,
  handler: (req: Request, ctx: { requestId: string }) => Promise<Response>,
) => {
  initSentry();
  return async (req: Request): Promise<Response> => {
    const requestId =
      req.headers.get("x-request-id") ??
      req.headers.get("x-correlation-id") ??
      crypto.randomUUID();
    addBreadcrumb(`${fnName}:request`, {
      method: req.method,
      url: req.url,
      requestId,
    });
    // Structured log for correlation even without Sentry DSN configured
    console.info(`[${fnName}] request`, JSON.stringify({ requestId, method: req.method }));
    try {
      const res = await handler(req, { requestId });
      addBreadcrumb(`${fnName}:response`, { status: res.status, requestId });
      console.info(`[${fnName}] response`, JSON.stringify({ requestId, status: res.status }));
      // Echo requestId back so clients (and tests) can confirm correlation
      if (!res.headers.has("x-request-id")) {
        res.headers.set("x-request-id", requestId);
      }
      // Ensure browsers/proxies expose the header to callers.
      // Os headers de versao/depreciacao de contrato (webhook-dispatcher.ts:
      // X-Contract-Version, Deprecation, Sunset, Link) entram aqui porque sem
      // expose o navegador os filtra — o consumidor v1 nao conseguia ler o
      // aviso de sunset nem se quisesse.
      const expose = res.headers.get("access-control-expose-headers");
      const atuais = (expose ?? "").split(",").map((h) => h.trim().toLowerCase()).filter(Boolean);
      const faltando = EXPOSED_HEADERS.filter((h) => !atuais.includes(h));
      if (faltando.length > 0) {
        res.headers.set("access-control-expose-headers", [...atuais, ...faltando].join(", "));
      }
      return res;
    } catch (err) {
      captureException(err, { fnName, requestId, url: req.url });
      throw err;
    }
  };
};
