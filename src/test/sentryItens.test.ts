import { describe, expect, it, vi } from "vitest";

const init = vi.hoisted(() => vi.fn());
vi.mock("@sentry/react", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  init,
}));
vi.mock("react-dom/client", () => ({
  createRoot: () => ({ render: vi.fn() }),
}));
vi.mock("@/App.tsx", () => ({ default: () => null }));

/** Opções do init real do main.tsx, com teto por aba novo a cada chamada. */
async function opcoes() {
  vi.stubEnv("VITE_SENTRY_DSN", "https://public@example.test/1");
  vi.resetModules();
  await import("@/main");
  return init.mock.calls[init.mock.calls.length - 1][0];
}

describe("itens obrigatórios de privacidade do Sentry", () => {
  it("1: código de link público sai de url, trilha, transação, span e texto livre", async () => {
    const opts = await opcoes();
    const evento = JSON.stringify([
      opts.beforeSend({
        message: `falhou em https://app.local/verificar/segredo123?x=1`,
        transaction: "/verificar/segredo123",
        request: { url: "https://app.local/verificar/segredo123" },
        breadcrumbs: [
          {
            category: "navigation",
            data: { from: "/verificar/segredo123", to: "/" },
          },
        ],
        contexts: { r: { rota: "/verificar/segredo123" } },
      }),
      opts.beforeSendSpan({
        name: "/verificar/segredo123",
        attributes: { "url.full": "https://app.local/verificar/segredo123" },
      }),
    ]);
    expect(evento).not.toContain("segredo123");
    expect(evento).toContain("/verificar/[codigo]");
  });

  it("2 e 3: spans sem user.* além do id e sem rótulo; clique sem rótulo", async () => {
    const opts = await opcoes();
    const span = opts.beforeSendSpan({
      name: 'body > button[aria-label="Ver Ana"][title="Ana"]',
      attributes: {
        "user.id": "u1",
        "user.email": "ana@x.com",
        "user.name": "Ana",
        "ui.element.alt": "Ana",
        alvo: 'img[alt="Ana"] > input[name="Ana"]',
      },
    }) as { name: string; attributes: Record<string, unknown> };
    expect(span.name).toBe("body > button");
    expect(span.attributes).toEqual({ "user.id": "u1", alvo: "img > input" });
    const clique = opts.beforeBreadcrumb({
      category: "ui.click",
      message: 'div > button[type="button"][aria-label="Excluir Ana"]',
    }) as { message: string };
    expect(clique.message).toBe('div > button[type="button"]');
  });

  it("5 e 6: linha do Postgres, arquivo do Storage, Referer e query não saem", async () => {
    const opts = await opcoes();
    const saida = opts.beforeSend({
      message: "Failing row contains (1, Ana Souza, (x), 10).",
      exception: {
        values: [
          {
            value:
              "GET https://p.supabase.co/storage/v1/object/sign/docs/u1/holerite-ana.pdf?token=abc " +
              'e "Contrato Ana Souza.pdf" e pasta/u1/RG Ana.jpg e foto_ana.png',
          },
        ],
      },
      request: {
        url: "https://app.local/x?nome=Ana",
        headers: { referer: "https://a/x?n=Ana" },
      },
    });
    const texto = JSON.stringify(saida);
    for (const dado of ["Ana", "ana", "token=abc", "referer", "?"]) {
      expect(texto).not.toContain(dado);
    }
    expect(texto).toContain("/storage/v1/object/sign/docs/[arquivo]");
  });

  it("4 e 7: __serialized__ só com code e message e campo secreto oculto", async () => {
    const opts = await opcoes();
    const saida = opts.beforeSend({
      extra: {
        __serialized__: {
          code: "23505",
          message: "duplicado",
          details: "Ana",
          hint: "Ana",
        },
        token: "abc",
      },
      contexts: {
        c: { access_token: "abc", Senha: "x", password: "y", ok: "z" },
      },
    }) as Record<string, unknown>;
    expect(saida.extra).toEqual({
      __serialized__: { code: "23505", message: "duplicado" },
      token: "[oculto]",
    });
    expect(saida.contexts).toEqual({
      c: {
        access_token: "[oculto]",
        Senha: "[oculto]",
        password: "[oculto]",
        ok: "z",
      },
    });
  });

  it("8: o teto por aba vale também para captureMessage", async () => {
    const opts = await opcoes();
    const igual = () => opts.beforeSend({ message: "edge:fn:network" });
    expect([igual(), igual()].every(Boolean)).toBe(true);
    expect(igual()).toBeNull();
    let enviadas = 2;
    for (let i = 0; i < 40; i += 1)
      if (opts.beforeSend({ message: `m${i}` })) enviadas += 1;
    expect(enviadas).toBe(20);
  });
});
