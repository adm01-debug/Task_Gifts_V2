// Testes Deno do geobloqueio no gate de IP. Rodam no CI pelo job
// "Tipos e testes das Edge Functions"; local: `bun run test:edge`.
import { assertEquals } from "https://deno.land/std@0.168.0/testing/asserts.ts";
import type { ClienteRpc } from "./blocklist.ts";
import { consultarPaisBloqueado, paisDoCliente } from "./geoBlock.ts";

function clienteFalso(resposta: {
  data?: unknown;
  error?: { message: string } | null;
  lanca?: Error;
}): ClienteRpc & { chamadas: Array<Record<string, unknown>> } {
  const chamadas: Array<Record<string, unknown>> = [];
  return {
    chamadas,
    rpc(fn, args) {
      chamadas.push({ fn, args });
      if (resposta.lanca) return Promise.reject(resposta.lanca);
      return Promise.resolve({
        data: resposta.data ?? null,
        error: resposta.error ?? null,
      });
    },
  };
}

Deno.test("paisDoCliente normaliza cf-ipcountry para maiúsculas", () => {
  const req = new Request("https://x/verify-ip", { headers: { "cf-ipcountry": " br " } });
  assertEquals(paisDoCliente(req), "BR");
});

Deno.test("paisDoCliente trata XX e T1 como desconhecido", () => {
  for (const valor of ["XX", "T1", "xx", "t1"]) {
    const req = new Request("https://x/verify-ip", { headers: { "cf-ipcountry": valor } });
    assertEquals(paisDoCliente(req), null);
  }
});

Deno.test("paisDoCliente ignora header ausente ou inválido", () => {
  assertEquals(paisDoCliente(new Request("https://x/verify-ip")), null);
  const invalido = new Request("https://x/verify-ip", { headers: { "cf-ipcountry": "BRA" } });
  assertEquals(paisDoCliente(invalido), null);
});

Deno.test("país fora da allowlist bloqueia", async () => {
  const cliente = clienteFalso({ data: false });
  const resultado = await consultarPaisBloqueado(cliente, "CN");
  assertEquals(resultado, { bloqueado: true, falhou: false, erro: null, pais: "CN" });
  assertEquals(cliente.chamadas, [{ fn: "is_country_allowed", args: { p_country_code: "CN" } }]);
});

Deno.test("país na allowlist (ou recurso desligado) libera", async () => {
  const cliente = clienteFalso({ data: true });
  const resultado = await consultarPaisBloqueado(cliente, "BR");
  assertEquals(resultado, { bloqueado: false, falhou: false, erro: null, pais: "BR" });
});

Deno.test("erro da RPC não bloqueia, mas fica marcado como falha", async () => {
  const cliente = clienteFalso({ error: { message: "permission denied" } });
  const resultado = await consultarPaisBloqueado(cliente, "BR");
  assertEquals(resultado, { bloqueado: false, falhou: true, erro: "permission denied", pais: "BR" });
});

Deno.test("exceção da RPC não escapa", async () => {
  const cliente = clienteFalso({ lanca: new Error("boom") });
  const resultado = await consultarPaisBloqueado(cliente, null);
  assertEquals(resultado, { bloqueado: false, falhou: true, erro: "boom", pais: null });
});
