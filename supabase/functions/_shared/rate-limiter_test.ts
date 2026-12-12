// Testes da guarda de rate limit das Edge Functions. Rodam no CI pelo workflow
// deno.yml (job "Tipos e testes das Edge Functions"); local: `bun run test:edge`.
import { assertEquals, assert } from "https://deno.land/std@0.168.0/testing/asserts.ts";
import {
  aplicarLimiteDeTaxa,
  limparCacheDeRegras,
  RATE_LIMITS,
  type RegraRateLimit,
} from "./rate-limiter.ts";

const CORS = { "Access-Control-Allow-Origin": "*" };
const UPSTASH = "https://upstash.exemplo.com";

// O limite por minuto/hora passa pelo Upstash quando as credenciais existem.
// Fixamos um destino falso para o stub controlar os contadores: sem isso o teste
// herdaria o ambiente de outro arquivo de teste e viraria dependente de ordem.
Deno.env.set("SUPABASE_URL", "https://projeto.exemplo.com");
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-role-de-teste");
Deno.env.set("UPSTASH_REDIS_REST_URL", UPSTASH);
Deno.env.set("UPSTASH_REDIS_REST_TOKEN", "token-de-teste");

const regra = (over: Partial<RegraRateLimit> = {}): RegraRateLimit => ({
  regra_id: "r1",
  nome: "AI Coach",
  endpoint_pattern: "/functions/ai-coach",
  requests_per_minute: 2,
  requests_per_hour: 100,
  block_duration_minutes: 15,
  is_active: true,
  applies_to_authenticated: true,
  applies_to_anonymous: true,
  ...over,
});

interface Captura {
  registros: Array<Record<string, unknown>>;
  consultasDeRegra: number;
}

/** Stub de fetch: contadores proprios por chave + registro das RPCs chamadas. */
function stubFetch(linhasDeRegra: RegraRateLimit[]): Captura {
  const contadores = new Map<string, number>();
  const captura: Captura = { registros: [], consultasDeRegra: 0 };
  globalThis.fetch = ((entrada: string | URL | Request, init?: RequestInit) => {
    const url = String(entrada);
    const json = (corpo: unknown, status = 200) =>
      Promise.resolve(new Response(JSON.stringify(corpo), { status }));

    if (url.includes("/rpc/rate_limit_regra_efetiva")) {
      captura.consultasDeRegra++;
      return json(linhasDeRegra);
    }
    if (url.includes("/rpc/rate_limit_registrar")) {
      captura.registros.push(JSON.parse(String(init?.body ?? "{}")));
      return json("uuid-do-log", 201);
    }
    if (url.includes("/incr/")) {
      const chave = decodeURIComponent(url.split("/incr/")[1]);
      const atual = (contadores.get(chave) ?? 0) + 1;
      contadores.set(chave, atual);
      return json({ result: atual });
    }
    if (url.includes("/expire/")) return json({ result: 1 });
    if (url.includes("/ttl/")) return json({ result: 30 });
    return json({ result: 1 });
  }) as typeof fetch;
  return captura;
}

const requisicao = (ip: string, comToken = false) =>
  new Request("https://projeto.exemplo.com/functions/ai-coach", {
    method: "POST",
    headers: {
      "cf-connecting-ip": ip,
      "user-agent": "teste/1.0",
      ...(comToken ? { authorization: `Bearer x.${btoa(JSON.stringify({ sub: "u-1" }))}.y` } : {}),
    },
    body: "{}",
  });

const originalFetch = globalThis.fetch;

Deno.test("bloqueia conforme a regra do banco e grava o evento em rate_limit_logs", async () => {
  const captura = stubFetch([regra()]);
  limparCacheDeRegras();
  try {
    assertEquals(await aplicarLimiteDeTaxa(requisicao("198.51.100.1"), "ai-coach", CORS), null);
    assertEquals(await aplicarLimiteDeTaxa(requisicao("198.51.100.1"), "ai-coach", CORS), null);

    const bloqueio = await aplicarLimiteDeTaxa(requisicao("198.51.100.1"), "ai-coach", CORS);
    assert(bloqueio instanceof Response, "terceira chamada deveria ser bloqueada");
    assertEquals(bloqueio!.status, 429);

    assertEquals(captura.registros.length, 1);
    const registro = captura.registros[0];
    assertEquals(registro.p_endpoint, "/functions/ai-coach");
    assertEquals(registro.p_ip, "198.51.100.1");
    assertEquals(registro.p_request_count, 2);
    assertEquals(registro.p_window_seconds, 60);
    assertEquals(registro.p_method, "POST");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

Deno.test("regra desligada nao limita nada", async () => {
  const captura = stubFetch([regra({ is_active: false })]);
  limparCacheDeRegras();
  try {
    for (let i = 0; i < 5; i++) {
      assertEquals(await aplicarLimiteDeTaxa(requisicao("198.51.100.2"), "ai-coach", CORS), null);
    }
    assertEquals(captura.registros.length, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

Deno.test("regra so para autenticados deixa o anonimo passar", async () => {
  stubFetch([regra({ applies_to_anonymous: false })]);
  limparCacheDeRegras();
  try {
    for (let i = 0; i < 5; i++) {
      assertEquals(await aplicarLimiteDeTaxa(requisicao("198.51.100.3"), "ai-coach", CORS), null);
    }
    await aplicarLimiteDeTaxa(requisicao("198.51.100.4", true), "ai-coach", CORS);
    await aplicarLimiteDeTaxa(requisicao("198.51.100.4", true), "ai-coach", CORS);
    const bloqueio = await aplicarLimiteDeTaxa(requisicao("198.51.100.4", true), "ai-coach", CORS);
    assert(bloqueio instanceof Response);
    assertEquals(bloqueio!.status, 429);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

Deno.test("sem regra cadastrada cai no limite padrao do codigo", async () => {
  const captura = stubFetch([]);
  limparCacheDeRegras();
  try {
    const padrao = { windowMs: 60_000, maxRequests: 1 };
    assertEquals(await aplicarLimiteDeTaxa(requisicao("198.51.100.5"), "funcao-nova", CORS, padrao), null);
    const bloqueio = await aplicarLimiteDeTaxa(requisicao("198.51.100.5"), "funcao-nova", CORS, padrao);
    assert(bloqueio instanceof Response);
    assertEquals(bloqueio!.status, 429);
    assertEquals(captura.registros[0].p_endpoint, "/functions/funcao-nova");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

Deno.test("cache evita consultar a regra a cada request", async () => {
  const captura = stubFetch([regra({ is_active: false })]);
  limparCacheDeRegras();
  try {
    for (let i = 0; i < 4; i++) {
      await aplicarLimiteDeTaxa(requisicao("198.51.100.6"), "ai-coach", CORS, RATE_LIMITS.standard);
    }
    assertEquals(captura.consultasDeRegra, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
});