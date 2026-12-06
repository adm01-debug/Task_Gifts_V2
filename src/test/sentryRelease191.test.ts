import { afterEach, expect, it, vi } from "vitest";

const sentry = vi.hoisted(() => ({ init: vi.fn() }));
const main = vi.hoisted(() => ({ ligado: vi.fn(), vitals: vi.fn() }));

vi.mock("@sentry/react", async (importOriginal) => {
  // O main.tsx usa outras exportacoes do SDK (integracao de router, wrap do
  // roteamento); herdar o modulo real evita quebrar a cada uma nova sem
  // depender de manter a lista sincronizada no mock.
  const real = await importOriginal<Record<string, unknown>>();
  return {
    ...real,
    init: sentry.init,
    browserTracingIntegration: () => ({ name: "tracing" }),
    replayIntegration: () => ({ name: "replay" }),
  };
});
vi.mock("react-dom/client", () => ({ createRoot: () => ({ render: vi.fn() }) }));
vi.mock("@/App.tsx", () => ({ default: () => null }));vi.mock("@/lib/destinoSentryDeEventos", () => ({ ligarDestinoSentry: main.ligado }));
vi.mock("@/lib/webVitals", () => ({ iniciarWebVitals: main.vitals }));

const DSN = "https://public@example.test/1";

afterEach(() => {
  sentry.init.mockClear();
  vi.unstubAllEnvs();
  vi.resetModules();
});

async function carregar(env: Record<string, string>) {
  for (const [chave, valor] of Object.entries(env)) vi.stubEnv(chave, valor);
  await import("@/main");
  const chamadas = sentry.init.mock.calls;
  return chamadas[chamadas.length - 1]?.[0] as Record<string, unknown>;
}

it("sem DSN o Sentry nem inicializa", async () => {
  vi.stubEnv("VITE_SENTRY_DSN", "");
  await import("@/main");
  expect(sentry.init).not.toHaveBeenCalled();
});

it("release vem de VITE_APP_VERSION", async () => {
  const cfg = await carregar({ VITE_SENTRY_DSN: DSN, VITE_APP_VERSION: "6bde6fc" });
  expect(cfg.release).toBe("6bde6fc");
});

it("preview do Vercel nao cai no environment de producao nem herda a amostragem", async () => {
  const preview = await carregar({
    VITE_SENTRY_DSN: DSN,
    VITE_APP_VERSION: "abc1234",
    VITE_VERCEL_ENV: "preview",
  });
  expect(preview.environment).toBe("preview");
  expect(preview.tracesSampleRate).toBe(1.0);
  expect(preview.replaysSessionSampleRate).toBe(0);
});

it("producao do Vercel mantem environment e amostragem baixa", async () => {
  const prod = await carregar({
    VITE_SENTRY_DSN: DSN,
    VITE_APP_VERSION: "abc1234",
    VITE_VERCEL_ENV: "production",
  });
  expect(prod.environment).toBe("production");
  expect(prod.tracesSampleRate).toBe(0.1);
});

it("fora do Vercel o environment volta a ser o MODE", async () => {
  const cfg = await carregar({ VITE_SENTRY_DSN: DSN, VITE_VERCEL_ENV: "" });
  expect(cfg.environment).toBe(import.meta.env.MODE);
});
