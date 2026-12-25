import { afterEach, describe, expect, it, vi } from "vitest";
import { urlSemSegredo } from "@/lib/sentryPrivacidade";

const sentry = vi.hoisted(() => ({ init: vi.fn() }));
vi.mock("@sentry/react", () => ({
  init: sentry.init,
  browserTracingIntegration: () => ({ name: "tracing" }),
  reactRouterBrowserTracingIntegration: () => ({ name: "routing" }),
  wrapReactRouterRouting: (rotas: unknown) => rotas,
  replayIntegration: () => ({ name: "replay" }),
}));
vi.mock("react-dom/client", () => ({ createRoot: () => ({ render: vi.fn() }) }));
vi.mock("@/App.tsx", () => ({ default: () => null }));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
  sentry.init.mockClear();
});

async function configuracaoSentry() {
  vi.stubEnv("VITE_SENTRY_DSN", "https://public@example.test/1");
  await import("@/main");
  expect(sentry.init).toHaveBeenCalledOnce();
  return sentry.init.mock.calls[0][0] as {
    beforeSend: (e: unknown, h?: unknown) => unknown;
    beforeBreadcrumb: (b: unknown) => unknown;
    dataCollection: { urlQueryParams: { deny: string[] } };
  };
}

const RESET = "https://task-gifts-v2.vercel.app/reset-password?token=11111111-2222-3333-4444-555555555555";
const CALLBACK = "https://task-gifts-v2.vercel.app/auth/callback#access_token=segredo&refresh_token=outro";

describe("urlSemSegredo", () => {
  it("corta query e hash de URL absoluta", () => {
    expect(urlSemSegredo(RESET)).toBe("https://task-gifts-v2.vercel.app/reset-password");
    expect(urlSemSegredo(CALLBACK)).toBe("https://task-gifts-v2.vercel.app/auth/callback");
  });

  it("corta query e hash de caminho relativo", () => {
    expect(urlSemSegredo("/reset-password?token=abc")).toBe("/reset-password");
    expect(urlSemSegredo("/auth/callback#access_token=abc")).toBe("/auth/callback");
  });

  it("nunca devolve nada depois de ? ou #", () => {
    for (const entrada of [RESET, CALLBACK, "/x?token=a#b", "lixo?token=a", "???", "#token=a"]) {
      const saida = urlSemSegredo(entrada) ?? "";
      expect(saida).not.toContain("token");
      expect(saida).not.toContain("?");
      expect(saida).not.toContain("#");
    }
  });

  it("devolve undefined para valor que nao e string util", () => {
    expect(urlSemSegredo(undefined)).toBeUndefined();
    expect(urlSemSegredo(null)).toBeUndefined();
    expect(urlSemSegredo("")).toBeUndefined();
    expect(urlSemSegredo(42)).toBeUndefined();
  });
});

describe("beforeSend do Sentry", () => {
  it("manda o evento do /reset-password sem o token na url", async () => {
    const { beforeSend } = await configuracaoSentry();
    const evento = beforeSend({ request: { url: RESET, query_string: "token=11111111" } }) as {
      request: { url: string; query_string?: string };
    };
    expect(evento.request.url).toBe("https://task-gifts-v2.vercel.app/reset-password");
    expect(evento.request.query_string).toBeUndefined();
    expect(JSON.stringify(evento)).not.toContain("11111111");
  });

  it("limpa o access_token do hash do callback de autenticacao", async () => {
    const { beforeSend } = await configuracaoSentry();
    const evento = beforeSend({ request: { url: CALLBACK } }) as { request: { url: string } };
    expect(evento.request.url).toBe("https://task-gifts-v2.vercel.app/auth/callback");
    expect(JSON.stringify(evento)).not.toContain("segredo");
  });

  it("limpa o Referer, que tambem carrega a url inteira", async () => {
    const { beforeSend } = await configuracaoSentry();
    const evento = beforeSend({
      request: { url: "https://task-gifts-v2.vercel.app/", headers: { Referer: RESET } },
    }) as { request: { headers: Record<string, string> } };
    expect(evento.request.headers.Referer).toBe(
      "https://task-gifts-v2.vercel.app/reset-password",
    );
    expect(JSON.stringify(evento)).not.toContain("555555555555");
  });

  it("continua descartando erro de extensao do navegador", async () => {
    const { beforeSend } = await configuracaoSentry();
    const erro = new Error("falhou");
    erro.stack = "at chrome-extension://abc/content.js:1:1";
    expect(beforeSend({ request: { url: "https://task-gifts-v2.vercel.app/" } }, {
      originalException: erro,
    })).toBeNull();
  });

  it("nao quebra em evento sem request", async () => {
    const { beforeSend } = await configuracaoSentry();
    expect(beforeSend({ message: "sem request" })).toEqual({ message: "sem request" });
  });
});

describe("beforeBreadcrumb do Sentry", () => {
  it("limpa de/para do breadcrumb de navegacao", async () => {
    const { beforeBreadcrumb } = await configuracaoSentry();
    const crumb = beforeBreadcrumb({
      category: "navigation",
      data: { from: "/auth", to: "/reset-password?token=segredo-do-reset" },
    }) as { data: Record<string, string> };
    expect(crumb.data.to).toBe("/reset-password");
    expect(JSON.stringify(crumb)).not.toContain("segredo-do-reset");
  });

  it("limpa a url do breadcrumb de fetch", async () => {
    const { beforeBreadcrumb } = await configuracaoSentry();
    const crumb = beforeBreadcrumb({
      category: "fetch",
      data: { url: "https://api.example.test/v1/reset?access_token=segredo-do-fetch" },
    }) as { data: Record<string, string> };
    expect(crumb.data.url).toBe("https://api.example.test/v1/reset");
    expect(JSON.stringify(crumb)).not.toContain("segredo-do-fetch");
  });

  it("nao quebra em breadcrumb sem data", async () => {
    const { beforeBreadcrumb } = await configuracaoSentry();
    expect(beforeBreadcrumb({ category: "ui.click" })).toEqual({ category: "ui.click" });
  });
});

describe("coleta automática e máscara", () => {
  it("não coleta query nenhuma nem grava a tela", async () => {
    const cfg = (await configuracaoSentry()) as unknown as {
      dataCollection: { urlQueryParams: boolean; userInfo: boolean };
      replaysSessionSampleRate: number;
      replaysOnErrorSampleRate: number;
      integrations: { name: string }[];
    };
    expect(cfg.dataCollection.urlQueryParams).toBe(false);
    expect(cfg.dataCollection.userInfo).toBe(false);
    expect(cfg.replaysSessionSampleRate).toBe(0);
    expect(cfg.replaysOnErrorSampleRate).toBe(0);
    expect(cfg.integrations.map((i) => i.name)).not.toContain("replay");
  });

  it("mascara e-mail e CPF na mensagem, exceção, extra e tags e reduz o usuário ao id", async () => {
    const { beforeSend } = await configuracaoSentry();
    const saida = beforeSend({
      message: "ana@x.com GET /rest/v1/p?nome=eq.Ana",
      exception: { values: [{ value: "CPF 123.456.789-00" }] },
      extra: { dados: { detalhe: "Key (nome)=(Ana Souza) already exists" } },
      tags: { quem: "ana@x.com" },
      user: { id: "u1", email: "ana@x.com" },
    }) as Record<string, unknown>;
    const texto = JSON.stringify(saida);
    for (const dado of ["ana@x.com", "123.456.789-00", "Ana"]) expect(texto).not.toContain(dado);
    expect(saida.user).toEqual({ id: "u1" });
  });

  it("descarta a trilha de console e o rótulo com nome na trilha de clique", async () => {
    const { beforeBreadcrumb } = await configuracaoSentry();
    expect(beforeBreadcrumb({ category: "console", message: "Ana Souza" })).toBeNull();
    const clique = beforeBreadcrumb({
      category: "ui.click",
      message: 'div > button[type="button"][aria-label="Ver perfil de Ana"]',
    }) as { message: string };
    expect(clique.message).toBe('div > button[type="button"]');
  });
});
