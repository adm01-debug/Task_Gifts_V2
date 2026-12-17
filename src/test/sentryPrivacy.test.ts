import { afterEach, expect, it, vi } from "vitest";
const sentry = vi.hoisted(() => ({
  init: vi.fn(),
  routing: vi.fn((opcoes: Record<string, unknown>) => ({ name: "routing", opcoes })),
}));
vi.mock("@sentry/react", () => ({
  init: sentry.init,
  browserTracingIntegration: () => ({ name: "tracing" }),
  // Etapa 186: a app usa a integracao com o react-router.
  reactRouterBrowserTracingIntegration: sentry.routing,
  wrapReactRouterRouting: (rotas: unknown) => rotas,
  replayIntegration: () => ({ name: "replay" }),
}));
vi.mock("react-dom/client", () => ({ createRoot: () => ({ render: vi.fn() }) }));
vi.mock("@/App.tsx", () => ({ default: () => null }));
vi.mock("@/lib/webVitals", () => ({ iniciarWebVitals: vi.fn() }));
afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); sentry.routing.mockClear(); });
it("configuração Sentry 11 mantém coleta restritiva sem corpos ou entradas de IA", async () => {
  vi.stubEnv("VITE_SENTRY_DSN", "https://public@example.test/1");
  await import("@/main");
  expect(sentry.init).toHaveBeenCalledWith(expect.objectContaining({
    dataCollection: expect.objectContaining({ userInfo: false, cookies: false, httpBodies: [], databaseQueryData: false, queues: false, genAI: { inputs: false, outputs: false }, graphQL: { document: false, variables: false } }),
  }));
});

it("etapa 186: inicializa o tracing pelo react-router, sem a integracao generica", async () => {
  vi.stubEnv("VITE_SENTRY_DSN", "https://public@example.test/1");
  await import("@/main");
  expect(sentry.routing).toHaveBeenCalledTimes(1);
  const opcoes = sentry.routing.mock.calls[0][0];
  // Sem estes quatro, o Sentry nao consegue casar a URL com a rota e cai no cru.
  for (const chave of ["useLocation", "useNavigationType", "createRoutesFromChildren", "matchRoutes"]) {
    expect(typeof opcoes[chave]).toBe("function");
  }
  const integracoes = sentry.init.mock.calls[0][0].integrations as { name: string }[];
  expect(integracoes.some((i) => i.name === "routing")).toBe(true);
  expect(integracoes.some((i) => i.name === "tracing")).toBe(false);
});
