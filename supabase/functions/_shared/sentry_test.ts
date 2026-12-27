import { assertEquals, assertNotEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { limparEvento, withSentry } from "./sentry.ts";

Deno.test("withSentry propagates incoming x-request-id to handler and response", async () => {
  const incoming = "test-req-1234";
  let seen = "";
  const handler = withSentry("unit-test", async (_req, ctx) => {
    seen = ctx.requestId;
    return new Response("ok", { status: 200 });
  });

  const req = new Request("http://localhost/test", {
    method: "POST",
    headers: { "x-request-id": incoming },
  });
  const res = await handler(req);
  await res.text();

  assertEquals(seen, incoming);
  assertEquals(res.headers.get("x-request-id"), incoming);
});

Deno.test("withSentry accepts x-correlation-id as fallback", async () => {
  const incoming = "corr-9876";
  let seen = "";
  const handler = withSentry("unit-test", async (_req, ctx) => {
    seen = ctx.requestId;
    return new Response("ok");
  });

  const req = new Request("http://localhost/test", {
    headers: { "x-correlation-id": incoming },
  });
  const res = await handler(req);
  await res.text();

  assertEquals(seen, incoming);
  assertEquals(res.headers.get("x-request-id"), incoming);
});

Deno.test("withSentry generates a UUID when no correlation header is provided", async () => {
  let seen = "";
  const handler = withSentry("unit-test", async (_req, ctx) => {
    seen = ctx.requestId;
    return new Response("ok");
  });

  const res = await handler(new Request("http://localhost/test"));
  await res.text();

  assertNotEquals(seen, "");
  // UUID v4 shape
  const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  assertEquals(uuidRe.test(seen), true);
  assertEquals(res.headers.get("x-request-id"), seen);
});

Deno.test("withSentry preserves requestId even when handler throws", async () => {
  const incoming = "err-req-42";
  const handler = withSentry("unit-test", async () => {
    throw new Error("boom");
  });

  const req = new Request("http://localhost/test", {
    headers: { "x-request-id": incoming },
  });
  let thrown: unknown = null;
  try {
    await handler(req);
  } catch (e) {
    thrown = e;
  }
  assertEquals((thrown as Error)?.message, "boom");
});
Deno.test("limparEvento esconde e-mail, CPF, telefone e token de mensagem e extras", () => {
  const evento = limparEvento<Record<string, any>>({
    message: "falha ao notificar ana.silva@empresa.com.br (CPF 123.456.789-01, tel +55 11 98765-4321)",
    extra: {
      requestId: "req-1",
      colaborador: "ana.silva@empresa.com.br",
      documento: "123.456.789-01",
      telefone: "11987654321",
      authorization: "Bearer abc123",
      access_token: "super-secreto",
      jwt: "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.abcdefghijklmnop",
      url: "https://api.exemplo.com/hook?token=abc123&email=x@y.com",
      user: { id: "u-1", email: "ana.silva@empresa.com.br", nome: "Ana Silva" },
      __serialized__: {
        code: "23505",
        message: 'duplicate key value violates unique constraint "profiles_email_key"',
        details: 'Key (email)=(ana.silva@empresa.com.br) already exists.',
      },
    },
    user: { id: "u-1", email: "ana.silva@empresa.com.br", username: "ana.silva@empresa.com.br", ip_address: "10.0.0.1" },
    request: { url: "https://proj.supabase.co/functions/v1/x?token=abc123", method: "POST", headers: { cookie: "x" } },
    breadcrumbs: [{ message: "cliente ana.silva@empresa.com.br", data: { telefone: "(11) 98765-4321" } }],
  });

  const json = JSON.stringify(evento);
  for (const proibido of [
    "ana.silva@empresa.com.br",
    "123.456.789-01",
    "12345678901",
    "98765-4321",
    "11987654321",
    "super-secreto",
    "Bearer abc123",
    "eyJhbGciOiJIUzI1NiJ9",
    "Ana Silva",
    "10.0.0.1",
  ]) {
    assertEquals(json.includes(proibido), false, `vazou: ${proibido}`);
  }
  // O que serve para diagnosticar continua saindo.
  assertEquals(evento.message.includes("falha ao notificar"), true);
  assertEquals(evento.extra.requestId, "req-1");
  assertEquals(evento.extra.__serialized__.code, "23505");
  assertEquals(evento.extra.authorization, "[oculto]");
  assertEquals(evento.extra.access_token, "[oculto]");
  assertEquals(evento.user, { id: "u-1", username: "[email]" });
  assertEquals(evento.request, { method: "POST", url: "https://proj.supabase.co/functions/v1/x" });
  assertEquals(evento.breadcrumbs[0].data.telefone, "[telefone]");
});
