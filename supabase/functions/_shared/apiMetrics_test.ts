// Testes do produtor de `api_request_logs`. Rodam no CI pelo workflow deno.yml
// (job "Tipos e testes das Edge Functions"); local: `bun run test:edge`.
import { assertEquals, assert } from "https://deno.land/std@0.168.0/testing/asserts.ts";
import { endpointDeUrl, fetchComMetrica, registrarChamadaApi } from "./apiMetrics.ts";

interface Captura {
  inserts: Array<Record<string, unknown>>;
  urlsChamadas: string[];
}

const respostaOk = (status = 200) => Promise.resolve(new Response("{}", { status }));

/** Stub de fetch que separa o insert do log das chamadas reais. */
function stubFetch(captura: Captura, statusDoServico = 200) {
  globalThis.fetch = ((entrada: string | URL | Request, init?: RequestInit) => {
    const url = String(entrada);
    captura.urlsChamadas.push(url);
    if (url.includes("/rest/v1/api_request_logs")) {
      captura.inserts.push(JSON.parse(String(init?.body ?? "{}")));
      return respostaOk(201);
    }
    return respostaOk(statusDoServico);
  }) as typeof fetch;
}

function comEnv(fn: () => Promise<void>) {
  return async () => {
    Deno.env.set("SUPABASE_URL", "https://projeto.exemplo.com");
    Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-role-de-teste");
    try {
      await fn();
    } finally {
      Deno.env.delete("SUPABASE_URL");
      Deno.env.delete("SUPABASE_SERVICE_ROLE_KEY");
    }
  };
}

/** `fetchComMetrica` agenda o insert em segundo plano; o teste drena a fila. */
function drenarSegundoPlano(): Array<Promise<unknown>> {
  const pendentes: Array<Promise<unknown>> = [];
  (globalThis as { EdgeRuntime?: unknown }).EdgeRuntime = {
    waitUntil: (tarefa: Promise<unknown>) => pendentes.push(tarefa),
  };
  return pendentes;
}

Deno.test("endpointDeUrl mantem host e caminho e descarta a query string", () => {
  assertEquals(
    endpointDeUrl("https://openrouter.ai/api/v1/chat/completions?x=1"),
    "openrouter.ai/api/v1/chat/completions",
  );
  assertEquals(endpointDeUrl("https://api.resend.com/emails/"), "api.resend.com/emails");
});

Deno.test("endpointDeUrl nao lanca com URL invalida", () => {
  const saida = endpointDeUrl("nao-e-url");
  assert(saida.length > 0);
  assertEquals(saida, "nao-e-url");
});

Deno.test(
  "registrarChamadaApi grava endpoint, metodo, status e duracao",
  comEnv(async () => {
    const captura: Captura = { inserts: [], urlsChamadas: [] };
    stubFetch(captura);

    const ok = await registrarChamadaApi({
      url: "https://openrouter.ai/api/v1/chat/completions",
      metodo: "post",
      status: 429,
      durationMs: 812.4,
    });

    assertEquals(ok, true);
    assertEquals(captura.inserts.length, 1);
    assertEquals(captura.inserts[0], {
      endpoint: "openrouter.ai/api/v1/chat/completions",
      method: "POST",
      response_status: 429,
      duration_ms: 812,
    });
  }),
);

Deno.test(
  "registrarChamadaApi conta chamada sem destino (status 0) como falha registrada",
  comEnv(async () => {
    const captura: Captura = { inserts: [], urlsChamadas: [] };
    stubFetch(captura);

    await registrarChamadaApi({ url: "https://openrouter.ai/api/v1/chat/completions", status: 0, durationMs: 30 });

    assertEquals(captura.inserts[0].response_status, 0);
    assertEquals(captura.inserts[0].method, "GET");
  }),
);

Deno.test("registrarChamadaApi nao grava sem service role configurada", async () => {
  Deno.env.delete("SUPABASE_URL");
  Deno.env.delete("SUPABASE_SERVICE_ROLE_KEY");
  const captura: Captura = { inserts: [], urlsChamadas: [] };
  stubFetch(captura);

  const ok = await registrarChamadaApi({ url: "https://openrouter.ai/api/v1/chat/completions", status: 200, durationMs: 1 });

  assertEquals(ok, false);
  assertEquals(captura.urlsChamadas.length, 0);
});

Deno.test(
  "fetchComMetrica devolve a resposta e registra o status real",
  comEnv(async () => {
    const captura: Captura = { inserts: [], urlsChamadas: [] };
    const pendentes = drenarSegundoPlano();
    stubFetch(captura, 503);

    const resposta = await fetchComMetrica("https://api.resend.com/emails", { method: "POST" });
    await Promise.all(pendentes);

    assertEquals(resposta.status, 503);
    assertEquals(captura.inserts.length, 1);
    assertEquals(captura.inserts[0].response_status, 503);
    assertEquals(captura.inserts[0].method, "POST");
    assertEquals(captura.inserts[0].endpoint, "api.resend.com/emails");
    delete (globalThis as { EdgeRuntime?: unknown }).EdgeRuntime;
  }),
);

Deno.test(
  "fetchComMetrica propaga erro de rede e registra a falha como status 0",
  comEnv(async () => {
    const captura: Captura = { inserts: [], urlsChamadas: [] };
    const pendentes = drenarSegundoPlano();
    stubFetch(captura);
    const fetchOriginal = globalThis.fetch;
    globalThis.fetch = ((entrada: string | URL | Request, init?: RequestInit) => {
      const url = String(entrada);
      if (url.includes("/rest/v1/api_request_logs")) return fetchOriginal(entrada, init);
      return Promise.reject(new TypeError("network down"));
    }) as typeof fetch;

    let erro: unknown = null;
    try {
      await fetchComMetrica("https://openrouter.ai/api/v1/chat/completions", { method: "POST" });
    } catch (e) {
      erro = e;
    }
    await Promise.all(pendentes);
    globalThis.fetch = fetchOriginal;
    delete (globalThis as { EdgeRuntime?: unknown }).EdgeRuntime;

    assert(erro !== null, "o erro de rede deve continuar subindo para o chamador");
    assertEquals(captura.inserts.length, 1);
    assertEquals(captura.inserts[0].response_status, 0);
  }),
);