import { assertEquals } from "jsr:@std/assert@1";
import { handleRequest } from "./index.ts";

/**
 * Formato único de validação da porta `external-send-message`.
 *
 * Só os ramos ANTES da identidade são exercitáveis sem rede (JSON quebrado e
 * corpo que não é objeto): a validação de schema roda depois de `identifySystem`
 * de propósito, para que um chamador sem chave receba 401 e não um 422 que
 * descreveria o contrato. O schema em si é coberto por
 * `_shared/contracts/registry.contract.spec.ts`.
 */

const URL_PORTA = "https://exemplo.test/functions/v1/external-send-message";

function pedido(corpo: string): Request {
  return new Request(URL_PORTA, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: corpo,
  });
}

async function envelope(res: Response) {
  const corpo = await res.json() as Record<string, unknown>;
  return { status: res.status, corpo, chaves: Object.keys(corpo).sort() };
}

Deno.test("JSON quebrado devolve 422 no envelope único, nao 400 avulso", async () => {
  const { status, corpo, chaves } = await envelope(await handleRequest(pedido("{isso nao e json")));
  assertEquals(status, 422);
  assertEquals(corpo.code, "INVALID_JSON");
  assertEquals(corpo.fields, []);
  assertEquals(corpo.error, corpo.message);
  assertEquals(chaves, ["code", "error", "fields", "message"]);
});

Deno.test("corpo que nao e objeto devolve 422 apontando (body)", async () => {
  for (const bruto of ['"texto solto"', "42", "null", "true"]) {
    const { status, corpo, chaves } = await envelope(await handleRequest(pedido(bruto)));
    assertEquals(status, 422, `corpo ${bruto}`);
    assertEquals(corpo.code, "VALIDATION_ERROR");
    assertEquals(chaves, ["code", "error", "fields", "message"]);
    const campos = corpo.fields as Array<{ field: string }>;
    assertEquals(campos.length, 1);
    assertEquals(campos[0].field, "(body)");
  }
});

Deno.test("metodo fora do contrato continua 405, nunca 422", async () => {
  for (const method of ["GET", "PUT", "DELETE", "PATCH"]) {
    const res = await handleRequest(new Request(URL_PORTA, { method }));
    assertEquals(res.status, 405, `metodo ${method}`);
  }
});

Deno.test("preflight responde sem corpo e nao entra na validacao", async () => {
  const res = await handleRequest(new Request(URL_PORTA, { method: "OPTIONS" }));
  assertEquals(res.status, 200);
  assertEquals(await res.text(), "");
});
