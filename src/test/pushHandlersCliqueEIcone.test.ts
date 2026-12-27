import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";

/** Executa o push-handlers.js de verdade com um `self` de mentira. */
const raiz = resolve(__dirname, "../..");
const ORIGEM = "https://app.exemplo";

type Aba = { url: string; focus: ReturnType<typeof vi.fn>; navigate: ReturnType<typeof vi.fn> };

const aba = (url: string, navigate = vi.fn(async () => null)): Aba => ({
  url,
  focus: vi.fn(async () => null),
  navigate,
});

function carregarHandlers(abas: Aba[] = []) {
  // Como no Chrome: um clique na notificação vale uma vez, para focus() OU openWindow().
  let permissoes = 1;
  const gastarPermissao = async () => {
    if (permissoes-- <= 0) throw new DOMException("Not allowed.", "InvalidAccessError");
    return null;
  };
  for (const a of abas) a.focus.mockImplementation(gastarPermissao);
  const ouvintes: Record<string, (evento: unknown) => void> = {};
  const sw = {
    location: { origin: ORIGEM },
    addEventListener: (tipo: string, fn: (evento: unknown) => void) => (ouvintes[tipo] = fn),
    registration: { showNotification: vi.fn(async (_t: string, _o: Record<string, unknown>) => {}) },
    clients: { matchAll: vi.fn(async () => abas), openWindow: vi.fn(async (_url: string) => gastarPermissao()) },
  };
  new Function("self", readFileSync(resolve(raiz, "public/push-handlers.js"), "utf8"))(sw);

  const disparar = async (tipo: string, evento: Record<string, unknown>) => {
    let espera: Promise<unknown> = Promise.resolve();
    ouvintes[tipo]({ ...evento, waitUntil: (p: Promise<unknown>) => (espera = p) });
    await espera;
  };
  const clicar = (url: string) =>
    disparar("notificationclick", { notification: { data: { url }, close: () => {} } });
  return { sw, disparar, clicar };
}

describe("clique no push (etapa 62)", () => {
  it("foca a aba do app que está em outra rota e navega até o destino", async () => {
    const deFora = aba("https://outro.site/?volta=" + ORIGEM + "/campanhas/7");
    const noFeed = aba(ORIGEM + "/feed");
    const { sw, clicar } = carregarHandlers([deFora, noFeed]);

    await clicar("/campanhas/7");

    expect(noFeed.focus).toHaveBeenCalled();
    expect(noFeed.navigate).toHaveBeenCalledWith(ORIGEM + "/campanhas/7");
    expect(deFora.focus).not.toHaveBeenCalled();
    expect(sw.clients.openWindow).not.toHaveBeenCalled();
  });

  it("abre janela nova se a aba não aceita navegar", async () => {
    const naoControlada = aba(
      ORIGEM + "/feed",
      vi.fn(async () => {
        throw new TypeError("This service worker is not the client's active service worker.");
      }),
    );
    const { sw, clicar } = carregarHandlers([naoControlada]);

    // Resolve sem InvalidAccessError: o focus() não gastou a permissão antes.
    await clicar("/campanhas/7");

    expect(sw.clients.openWindow).toHaveBeenCalledWith(ORIGEM + "/campanhas/7");
  });

  it("sem aba do app aberta, abre uma", async () => {
    const { sw, clicar } = carregarHandlers([]);

    await clicar("/campanhas/7");

    expect(sw.clients.openWindow).toHaveBeenCalledWith(ORIGEM + "/campanhas/7");
  });
});

describe("ícone da notificação (etapa 146)", () => {
  it("todo ícone citado na notificação existe em public/", async () => {
    const { sw, disparar } = carregarHandlers();

    await disparar("push", { data: null });

    const opcoes = sw.registration.showNotification.mock.calls[0][1];
    expect(opcoes.icon).toBeTruthy();
    const citados = [opcoes.icon, opcoes.badge].filter(Boolean) as string[];
    for (const caminho of citados) {
      expect(existsSync(resolve(raiz, "public" + caminho)), caminho).toBe(true);
    }
  });
});
