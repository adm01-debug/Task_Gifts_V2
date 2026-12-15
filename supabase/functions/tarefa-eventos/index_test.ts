import { assertEquals } from "https://deno.land/std@0.168.0/testing/asserts.ts";
import {
  autorizaSegredo,
  criarHandler,
  statusDaConclusao,
  validarEvento,
  type Deps,
} from "./index.ts";

const SEGREDO = "segredo-de-teste";

function deps(over: Partial<Deps> = {}): Deps & { chamadas: Array<{ fn: string; args: Record<string, unknown> }> } {
  const chamadas: Array<{ fn: string; args: Record<string, unknown> }> = [];
  return {
    chamadas,
    segredo: SEGREDO,
    rpc: async (fn, args) => {
      chamadas.push({ fn, args });
      if (fn === "complete_external_task") {
        return { data: { success: true, xp_earned: 50, coins_earned: 25, has_early_bonus: true }, error: null };
      }
      return { data: { ok: true }, error: null };
    },
    verificarUsuario: async () => ({ id: "u-admin" }),
    ehGestor: async () => true,
    ...over,
  };
}

function post(corpo: unknown, headers: Record<string, string> = { "x-internal-secret": SEGREDO }): Request {
  return new Request("http://local/tarefa-eventos", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(corpo),
  });
}

Deno.test("tarefa.criada abre a tarefa sem pontuar", async () => {
  const d = deps();
  const res = await criarHandler(d)(post({
    event: "tarefa.criada", system: "promo_tarefas", task_id: "T-1",
    title: "Relatorio semanal", assignee_email: "ana@promo.com",
    deadline_at: "2026-12-20T00:00:00Z", xp_reward: 100, coin_reward: 40,
  }));
  assertEquals(res.status, 200);
  assertEquals(d.chamadas.length, 1);
  assertEquals(d.chamadas[0].fn, "registrar_tarefa_externa");
  assertEquals(d.chamadas[0].args.p_external_id, "T-1");
  assertEquals(d.chamadas[0].args.p_xp_reward, 100);
  assertEquals(d.chamadas[0].args.p_user_email, "ana@promo.com");
});

Deno.test("tarefa.concluida pontua pela RPC do banco", async () => {
  const d = deps();
  const res = await criarHandler(d)(post({
    event: "tarefa.concluida", system: "promo_tarefas", task_id: "T-1", outcome: "on_time",
  }));
  const corpo = await res.json();
  assertEquals(res.status, 200);
  assertEquals(d.chamadas[0].fn, "complete_external_task");
  assertEquals(d.chamadas[0].args.p_status, "on_time");
  assertEquals(corpo.xp_earned, 50);
});

Deno.test("tarefa.concluida sem resultado e com prazo vencido vira late", async () => {
  const d = deps();
  await criarHandler(d)(post({
    event: "tarefa.concluida", system: "promo_tarefas", task_id: "T-2",
    deadline_at: new Date(Date.now() - 86_400_000).toISOString(),
  }));
  assertEquals(d.chamadas[0].args.p_status, "late");
});

Deno.test("reaberta e cancelada desfazem a pontuacao", async () => {
  for (const evento of ["tarefa.reaberta", "tarefa.cancelada"]) {
    const d = deps();
    const res = await criarHandler(d)(post({ event: evento, system: "promo_tarefas", task_id: "T-3" }));
    assertEquals(res.status, 200);
    assertEquals(d.chamadas[0].fn, "reabrir_tarefa_externa");
  }
});

Deno.test("tarefa.atrasada recebe 202 e nao mexe na economia", async () => {
  const d = deps();
  const res = await criarHandler(d)(post({ event: "tarefa.atrasada", system: "promo_tarefas", task_id: "T-4" }));
  assertEquals(res.status, 202);
  assertEquals(d.chamadas.length, 0);
});

Deno.test("evento desconhecido e recusado com 422", async () => {
  const d = deps();
  const res = await criarHandler(d)(post({ event: "tarefa.comentada", system: "promo_tarefas", task_id: "T-5" }));
  assertEquals(res.status, 422);
  assertEquals(d.chamadas.length, 0);
});

Deno.test("tarefa.criada sem titulo e recusada", () => {
  assertEquals(validarEvento({ event: "tarefa.criada", system: "s", task_id: "1" }), "title obrigatorio em tarefa.criada");
  assertEquals(validarEvento({ event: "tarefa.criada", system: "s", task_id: "1", title: "x" }), null);
});

Deno.test("sem segredo e sem sessao de gestor responde 401", async () => {
  const d = deps({ verificarUsuario: async () => { throw new Error("sem sessao"); } });
  const res = await criarHandler(d)(post({ event: "tarefa.concluida", system: "s", task_id: "1" }, {}));
  assertEquals(res.status, 401);
});

Deno.test("sessao sem papel de gestor responde 403", async () => {
  const d = deps({ ehGestor: async () => false });
  const res = await criarHandler(d)(post({ event: "tarefa.concluida", system: "s", task_id: "1" }, {}));
  assertEquals(res.status, 403);
  assertEquals(d.chamadas.length, 0);
});

Deno.test("segredo errado nao autoriza", () => {
  const casos: Array<[Record<string, string>, string | undefined, boolean]> = [
    [{ "x-internal-secret": "outro" }, SEGREDO, false],
    [{}, SEGREDO, false],
    [{ "x-internal-secret": SEGREDO }, SEGREDO, true],
    [{ "x-internal-secret": "" }, undefined, false],
  ];
  for (const [headers, segredo, esperado] of casos) {
    assertEquals(autorizaSegredo(post({}, headers), segredo), esperado, JSON.stringify({ headers, segredo }));
  }
});
Deno.test("statusDaConclusao respeita o resultado declarado", () => {
  assertEquals(statusDaConclusao({ outcome: "rework" }), "rework");
  assertEquals(statusDaConclusao({ outcome: "qualquer" }), "on_time");
  assertEquals(statusDaConclusao({ deadline_at: "2000-01-01T00:00:00Z" }), "late");
});