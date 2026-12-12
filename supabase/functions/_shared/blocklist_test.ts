// Testes Deno da aplicação da blocklist no gate de IP. Rodam no CI pelo job
// "Tipos e testes das Edge Functions"; local: `bun run test:edge`.
import { assert, assertEquals } from "https://deno.land/std@0.168.0/testing/asserts.ts";
import type { ClienteRpc } from "./blocklist.ts";
import { consultarIpBloqueado, ipConsultavel } from "./blocklist.ts";

/** Cliente falso: registra as RPCs chamadas e devolve a resposta combinada. */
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

Deno.test("IP na blocklist nega o acesso", async () => {
  const cliente = clienteFalso({ data: true });
  const resultado = await consultarIpBloqueado(cliente, "203.0.113.9");
  assertEquals(resultado, { bloqueado: true, falhou: false, erro: null });
  assertEquals(cliente.chamadas[0], {
    fn: "is_ip_blocked",
    args: { p_ip_address: "203.0.113.9" },
  });
});

Deno.test("IP fora da blocklist segue para a whitelist", async () => {
  const resultado = await consultarIpBloqueado(
    clienteFalso({ data: false }),
    "198.51.100.4",
  );
  assert(!resultado.bloqueado);
  assert(!resultado.falhou);
});

Deno.test("sem IP confiável não chama o banco e não bloqueia", async () => {
  const cliente = clienteFalso({ data: true });
  const resultado = await consultarIpBloqueado(cliente, "unknown");
  assertEquals(resultado, { bloqueado: false, falhou: false, erro: null });
  assertEquals(cliente.chamadas.length, 0);
});

Deno.test("erro na consulta é sinalizado sem bloquear todo mundo", async () => {
  const resultado = await consultarIpBloqueado(
    clienteFalso({ error: { message: "connection reset" } }),
    "192.0.2.7",
  );
  assertEquals(resultado, {
    bloqueado: false,
    falhou: true,
    erro: "connection reset",
  });
});

Deno.test("exceção na RPC também vira falha sinalizada", async () => {
  const resultado = await consultarIpBloqueado(
    clienteFalso({ lanca: new Error("network down") }),
    "192.0.2.8",
  );
  assertEquals(resultado, { bloqueado: false, falhou: true, erro: "network down" });
});

Deno.test("ipConsultavel rejeita vazio, nulo e IPv6 malformado", () => {
  assertEquals(ipConsultavel(null), null);
  assertEquals(ipConsultavel(""), null);
  assertEquals(ipConsultavel("0.0.0.0.0"), null);
  assertEquals(ipConsultavel(" 10.1.2.3 "), "10.1.2.3");
});