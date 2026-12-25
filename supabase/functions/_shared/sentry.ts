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
