import { assertEquals } from "https://deno.land/std@0.168.0/testing/asserts.ts";
import { conferirAssinatura, criarHandler, lerSegredos, type Deps } from "./index.ts";
import { computeHmacSha256 } from "../_shared/webhookSecurity.ts";

const SEGREDO = "segredo-de-teste";
const UUID_TAREFA = "44444444-4444-4444-4444-444444444444";
const UUID_EVENTO = "00000000-0000-0000-0000-000000000001";

type Chamada = { fn: string; args: Record<string, unknown> };

function deps(over: Partial<Deps> = {}): Deps & { chamadas: Chamada[] } {
  const chamadas: Chamada[] = [];
  return {
    chamadas,
    segredos: [SEGREDO],
    rpc: async (fn, args) => {
      chamadas.push({ fn, args });
      return {
        data: { aplicado: true, motivo: "aplicado", tarefa_dono_id: UUID_TAREFA, pontuou: true, xp_earned: 55 },
        error: null,
      };
    },
    ...over,
  };
}

function envelope(tipo = "tarefa.concluida", dados: Record<string, unknown> = {}, ids: Record<string, unknown> = {}) {
  return {
    evento_id: UUID_EVENTO,
    tipo,
    versao: 1,
    origem: "promo-tarefas",
    ocorrido_em: "2026-12-15T12:00:00-03:00",
    ids: { tarefa_dono_id: UUID_TAREFA, ...ids },
    dados: {
      sistema_dono: "promo-tarefas",
      versao_dono: 3,
      titulo: "Pagar fornecedor",
      tipo: "operacao",
      origem: "regra",
      ...dados,
    },
  };
}

async function hex(segredo: string, ts: string, corpo: string): Promise<string> {
  const bytes = await computeHmacSha256(`${ts}.${corpo}`, segredo);
  return Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function post(corpo: unknown, opts: { segredo?: string | null; ts?: number; assinar?: boolean } = {}): Promise<Request> {
  const cru = typeof corpo === "string" ? corpo : JSON.stringify(corpo);
  const ts = String(opts.ts ?? Math.floor(Date.now() / 1000));
  const headers: Record<string, string> = { "Content-Type": "application/json", "x-timestamp": ts };
  if (opts.assinar !== false) {
    headers["x-webhook-signature"] = `sha256=${await hex(opts.segredo ?? SEGREDO, ts, cru)}`;
  }
  return new Request("http://local/tarefa-eventos", { method: "POST", headers, body: cru });
}

Deno.test("envelope assinado chega na RPC com os campos do contrato", async () => {
  const d = deps();
  const res = await criarHandler(d)(await post(envelope("tarefa.concluida", { atraso_horas_uteis: 0 })));
  assertEquals(res.status, 200);
  assertEquals(d.chamadas.length, 1);
  assertEquals(d.chamadas[0].fn, "aplicar_evento_tarefa");
  const args = d.chamadas[0].args;
  assertEquals(args.p_evento_id, UUID_EVENTO);
  assertEquals(args.p_tipo, "tarefa.concluida");
  assertEquals((args.p_ids as Record<string, unknown>).tarefa_dono_id, UUID_TAREFA);
  assertEquals((args.p_dados as Record<string, unknown>).versao_dono, 3);
  const corpo = await res.json();
  assertEquals(corpo.ok, true);
  assertEquals(corpo.tipo, "tarefa.concluida");
});

Deno.test("tarefa.atrasada e entregue para a RPC (nao e mais 202 vazio)", async () => {
  const d = deps();
  const res = await criarHandler(d)(await post(envelope("tarefa.atrasada", {
    prazo: "2026-12-10T18:00:00-03:00",
    dia: "2026-12-12T00:00:00-03:00",
    dias_uteis_atraso: 2,
    atraso_horas_uteis: 8,
  })));
  assertEquals(res.status, 200);
  assertEquals(d.chamadas[0].fn, "aplicar_evento_tarefa");
  assertEquals(d.chamadas[0].args.p_tipo, "tarefa.atrasada");
});

Deno.test("assinatura ausente ou errada responde 401 e nao chama o banco", async () => {
  for (const opts of [{ assinar: false }, { segredo: "outro" }]) {
    const d = deps();
    const res = await criarHandler(d)(await post(envelope(), opts));
    assertEquals(res.status, 401, JSON.stringify(opts));
    assertEquals(d.chamadas.length, 0);
  }
});

Deno.test("timestamp fora da janela de 300s responde 401", async () => {
  const d = deps();
  const velho = Math.floor(Date.now() / 1000) - 600;
  const res = await criarHandler(d)(await post(envelope(), { ts: velho }));
  assertEquals(res.status, 401);
  assertEquals(d.chamadas.length, 0);
});

Deno.test("assinatura de outro corpo responde 401", async () => {
  const d = deps();
  const ts = String(Math.floor(Date.now() / 1000));
  const assinado = JSON.stringify(envelope());
  const enviado = JSON.stringify(envelope("tarefa.cancelada"));
  const req = new Request("http://local/tarefa-eventos", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-timestamp": ts,
      "x-webhook-signature": `sha256=${await hex(SEGREDO, ts, assinado)}`,
    },
    body: enviado,
  });
  const res = await criarHandler(d)(req);
  assertEquals(res.status, 401);
});

Deno.test("rotacao de segredo: qualquer um dos segredos configurados vale", async () => {
  const d = deps({ segredos: ["antigo", SEGREDO] });
  const res = await criarHandler(d)(await post(envelope()));
  assertEquals(res.status, 200);
});

Deno.test("JSON invalido com assinatura valida responde 422 INVALID_JSON", async () => {
  const d = deps();
  const res = await criarHandler(d)(await post("{nao e json"));
  assertEquals(res.status, 422);
  const corpo = await res.json();
  assertEquals(corpo.code, "INVALID_JSON");
  assertEquals(corpo.fields, []);
  // `error` repete `message`: o front le `payload.error ?? payload.message`.
  assertEquals(corpo.error, corpo.message);
  assertEquals(d.chamadas.length, 0);
});

Deno.test("envelope fora do contrato responde 422", async () => {
  const casos: unknown[] = [
    { ...envelope(), tipo: "tarefa.comentada" },
    { ...envelope(), ids: { tarefa_dono_id: "T-1" } },
    { ...envelope(), dados: { sistema_dono: "", versao_dono: 1, titulo: "x", tipo: "y" } },
  ];
  for (const caso of casos) {
    const d = deps();
    const res = await criarHandler(d)(await post(caso));
    assertEquals(res.status, 422, JSON.stringify(caso).slice(0, 120));
    const corpo = await res.json();
    assertEquals(corpo.code, "VALIDATION_ERROR");
    assertEquals(Object.keys(corpo).sort(), ["code", "error", "fields", "message"]);
    assertEquals(corpo.fields.length > 0, true, JSON.stringify(corpo));
    assertEquals(d.chamadas.length, 0);
  }
});

Deno.test("envelope sem tarefa ou versao vira 422 (erro do chamador, nao 500)", async () => {
  const d = deps({
    rpc: async () => ({ data: null, error: { message: "envelope sem ids", code: "22023" } }),
  });
  const res = await criarHandler(d)(await post(envelope()));
  assertEquals(res.status, 422);
  // Mesmo formato unico das recusas de schema, nao `{error}` solto.
  const corpo = await res.json();
  assertEquals(corpo.code, "VALIDATION_ERROR");
  assertEquals(corpo.fields.map((f: { field: string }) => f.field), [
    "ids.tarefa_dono_id",
    "dados.versao_dono",
  ]);
});

Deno.test("sem responsavel responde 409 em vez de fingir sucesso", async () => {
  const d = deps({
    rpc: async () => ({ data: null, error: { message: "sem_responsavel: tarefa sem dono", code: "P0002" } }),
  });
  const res = await criarHandler(d)(await post(envelope()));
  assertEquals(res.status, 409);
  const corpo = await res.json();
  assertEquals(corpo.error, "sem_responsavel");
});

Deno.test("erro do banco responde 500 e nao 2xx", async () => {
  const d = deps({
    rpc: async () => ({ data: null, error: { message: "boom", code: "XX000" } }),
  });
  const res = await criarHandler(d)(await post(envelope()));
  assertEquals(res.status, 500);
});

Deno.test("metodo diferente de POST responde 405", async () => {
  const d = deps();
  const res = await criarHandler(d)(new Request("http://local/tarefa-eventos", { method: "GET" }));
  assertEquals(res.status, 405);
});

Deno.test("sem segredo configurado nada e aceito", async () => {
  const d = deps({ segredos: [] });
  const res = await criarHandler(d)(await post(envelope()));
  assertEquals(res.status, 401);
});

Deno.test("lerSegredos aceita lista com virgula e espacos", () => {
  assertEquals(lerSegredos(" a , b ,, "), ["a", "b"]);
  assertEquals(lerSegredos(undefined), []);
});

Deno.test("lerSegredos entende o JSON de mapa do kit (ativa + proxima)", () => {
  // O kit publica {"ativa":"...","proxima":"..."} para rotacao sem queda.
  assertEquals(lerSegredos(JSON.stringify({ ativa: "a", proxima: "b" })), ["a", "b"]);
  assertEquals(lerSegredos(JSON.stringify({ ativa: "a" })), ["a"]);
  // Um nivel de aninhamento (por destino) tambem vale.
  assertEquals(lerSegredos(JSON.stringify({ "tarefa.concluida": { chave: "x" } })), ["x"]);
});

Deno.test("lerSegredos JSON vazio ou quebrado nao inventa segredo", () => {
  // Erro de configuracao nao pode virar "nenhum segredo, aceita qualquer coisa".
  assertEquals(lerSegredos("{}"), []);
  assertEquals(lerSegredos(JSON.stringify({ ativa: "  " })), []);
  // Rotacao em andamento: so `proxima` configurada continua valendo.
  assertEquals(lerSegredos(JSON.stringify({ proxima: "b" })), ["b"]);
});

Deno.test("conferirAssinatura recusa sem cabecalho de timestamp", async () => {
  const req = new Request("http://local", { method: "POST", body: "{}", headers: { "x-webhook-signature": "sha256=ab" } });
  const r = await conferirAssinatura(req, "{}", [SEGREDO]);
  assertEquals(r, { ok: false, motivo: "missing_timestamp" });
});