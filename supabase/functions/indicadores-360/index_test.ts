import { assertEquals } from "jsr:@std/assert@1";
import { criarHandler, lerChave } from "./index.ts";

// E338: a porta que o Promo 360 le nao pode aceitar chamada sem chave nem
// vazar por que recusou. O que a funcao do banco devolve e' contrato aqui.
const CONTA = { contrato_versao: "1", fonte: "gifts", itens: [] as unknown[] };

function deps(resultado: { data?: unknown; error?: { message: string; code?: string } | null }, vistos: Record<string, unknown>[] = []) {
  return {
    vistos,
    rpc: async (fn: string, args: Record<string, unknown>) => {
      vistos.push({ fn, args });
      return { data: resultado.data ?? null, error: resultado.error ?? null };
    },
  };
}

function pedido(chave?: string, init: RequestInit & { url?: string } = {}) {
  const { url, ...resto } = init;
  const cabecalhos = new Headers(resto.headers);
  if (chave) cabecalhos.set("authorization", `Bearer ${chave}`);
  return new Request(url ?? "https://exemplo.test/functions/v1/indicadores-360", { ...resto, headers: cabecalhos });
}

Deno.test("GET com chave valida devolve a conta do contrato", async () => {
  const d = deps({ data: CONTA });
  const resposta = await criarHandler(d)(pedido("k".repeat(64)));
  assertEquals(resposta.status, 200);
  assertEquals(await resposta.json(), CONTA);
  assertEquals(d.vistos[0], { fn: "indicadores_360_gifts", args: { p_chave: "k".repeat(64) } });
});

Deno.test("POST aceita a chave no corpo", async () => {
  const d = deps({ data: CONTA });
  const resposta = await criarHandler(d)(
    pedido(undefined, {
      method: "POST",
      body: JSON.stringify({ chave: "z".repeat(64) }),
      headers: { "content-type": "application/json" },
    }),
  );
  assertEquals(resposta.status, 200);
  assertEquals(d.vistos[0].args, { p_chave: "z".repeat(64) });
});

Deno.test("chave no querystring tambem vale", async () => {
  const d = deps({ data: CONTA });
  const resposta = await criarHandler(d)(
    pedido(undefined, { url: `https://exemplo.test/functions/v1/indicadores-360?chave=${"q".repeat(64)}` }),
  );
  assertEquals(resposta.status, 200);
});

Deno.test("sem chave: 401 e o banco nem e' chamado", async () => {
  const d = deps({ data: CONTA });
  const resposta = await criarHandler(d)(pedido());
  assertEquals(resposta.status, 401);
  assertEquals(d.vistos.length, 0);
  assertEquals(await resposta.json(), { error: "chave invalida para indicadores-360" });
});

Deno.test("corpo quebrado no POST conta como sem chave", async () => {
  const d = deps({ data: CONTA });
  const resposta = await criarHandler(d)(pedido(undefined, { method: "POST", body: "{" }));
  assertEquals(resposta.status, 401);
  assertEquals(d.vistos.length, 0);
});

Deno.test("chave recusada pelo banco: 401 sem dizer o motivo", async () => {
  const d = deps({ error: { message: "chave invalida para indicadores-360", code: "42501" } });
  const resposta = await criarHandler(d)(pedido("x".repeat(64)));
  assertEquals(resposta.status, 401);
  const corpo = await resposta.json();
  assertEquals(corpo, { error: "chave invalida para indicadores-360" });
});

Deno.test("erro do banco vira 500 sem vazar a mensagem do banco", async () => {
  const d = deps({ error: { message: "relation does not exist", code: "42P01" } });
  const resposta = await criarHandler(d)(pedido("x".repeat(64)));
  assertEquals(resposta.status, 500);
  const corpo = await resposta.json() as Record<string, unknown>;
  assertEquals(corpo.error, "Erro interno do servidor");
  assertEquals(JSON.stringify(corpo).includes("relation"), false);
});

Deno.test("metodo fora do contrato: 405", async () => {
  const d = deps({ data: CONTA });
  const resposta = await criarHandler(d)(pedido("x".repeat(64), { method: "DELETE" }));
  assertEquals(resposta.status, 405);
});

Deno.test("lerChave prefere cabecalho a querystring", async () => {
  const req = pedido("A".repeat(64), { url: `https://exemplo.test/x?chave=${"b".repeat(64)}` });
  assertEquals(await lerChave(req), "A".repeat(64));
});
