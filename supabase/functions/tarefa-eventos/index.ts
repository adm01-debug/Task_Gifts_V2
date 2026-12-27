/**
 * tarefa-eventos - porta de entrada dos eventos `tarefa.*` do kit promo-tarefas.
 *
 * Contrato (DD-88, anexo TAREFAS-KANBAN-CALENDARIO.md): o Task Gifts NAO cria
 * tarefa; ele pontua a conclusao. O sistema dono da tarefa publica um
 * envelope `{evento_id, tipo, versao, origem, ocorrido_em, correlacao_id,
 * ids, dados}` assinado com HMAC-SHA256 no cabecalho
 * `x-webhook-signature: sha256=<hex>`, calculado sobre
 * `${x-timestamp}.${corpo cru}` (o mesmo esquema do kit). Esta edge confere
 * a assinatura e entrega o envelope para `aplicar_evento_tarefa`, que faz
 * tudo numa transacao:
 *
 *   tarefa.criada    -> abre/atualiza a linha, nao pontua
 *   tarefa.atrasada  -> desconta por dia util, uma vez por dia
 *   tarefa.concluida -> credita (bonus se no prazo)
 *   tarefa.cancelada -> estorna por lancamento (nao apaga)
 *   tarefa.reaberta  -> estorna por lancamento (nao apaga)
 *
 * Idempotencia: `evento_inbox.evento_id` (PK) barra reentrega. Ordem:
 * `tarefa_evento_estado.versao_aplicada` barra versao velha. Atraso vem
 * medido pelo DONO (`dados.atraso_horas_uteis`) - nunca recalculado aqui.
 *
 * Recusa visivel: assinatura -> 401, JSON -> 400, envelope -> 422,
 * `sem_responsavel` -> 409, qualquer outro erro do banco -> 500. Nenhum
 * caminho devolve 2xx sem ter gravado.
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders, errorResponse } from "../_shared/security.ts";
import {
  buildValidationError,
  validateBody,
  validationErrorResponse,
} from "../_shared/validation.ts";
import { verifySignedWebhook } from "../_shared/webhookSecurity.ts";
import { TarefaEventoRequestSchema } from "../_shared/contracts/tarefa-eventos.ts";

export interface Deps {
  rpc: (
    fn: string,
    args: Record<string, unknown>,
  ) => Promise<{ data: unknown; error: { message: string; code?: string } | null }>;
  segredos: string[];
}

const JSON_HEADERS = { ...corsHeaders, "Content-Type": "application/json" };

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: JSON_HEADERS });
}

/**
 * Segredos aceitos. O kit publica em dois formatos:
 *
 *   * texto: um segredo, ou varios separados por virgula (rotacao);
 *   * mapa de chaves (o formato da malha): `{"ativa":"..."}`,
 *     `{"ativa":"...","proxima":"..."}` ou `{"promo-tarefas":{"ativa":"..."}}`.
 *
 * Sem entender o mapa, o JSON inteiro viraria um unico "segredo" e toda
 * entrega seria recusada. Mapa invalido/vazio devolve lista vazia: a edge
 * falha fechada (recusa tudo) em vez de aceitar qualquer coisa.
 */
export function lerSegredos(valor: string | null | undefined): string[] {
  const texto = (valor ?? "").trim();
  if (!texto) return [];
  if (texto.startsWith("{") || texto.startsWith("[")) {
    let cru: unknown;
    try {
      cru = JSON.parse(texto);
    } catch {
      return [];
    }
    if (!cru || typeof cru !== "object" || Array.isArray(cru)) return [];
    // Mapa do kit ({"ativa","proxima"}): so essas chaves contam. `proxima` sem
    // `ativa` e erro de configuracao e nao pode virar segredo valido. Mapa por
    // destino (`{"tarefa.concluida":{...}}`) segue lido por aninhamento.
    const mapa = cru as Record<string, unknown>;
    if ("ativa" in mapa || "proxima" in mapa) {
      return ["ativa", "proxima"]
        .map((k) => mapa[k])
        .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
        .map((v) => v.trim());
    }
    const chaves: string[] = [];
    for (const v of Object.values(cru as Record<string, unknown>)) {
      if (typeof v === "string" && v.trim()) chaves.push(v.trim());
      else if (v && typeof v === "object" && !Array.isArray(v)) {
        for (const sub of Object.values(v as Record<string, unknown>)) {
          if (typeof sub === "string" && sub.trim()) chaves.push(sub.trim());
        }
      }
    }
    return chaves;
  }
  return texto
    .split(",")
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

/**
 * Confere a assinatura do envelope com todos os segredos configurados.
 * Devolve o motivo estavel da recusa (nunca o detalhe para o chamador).
 */
export async function conferirAssinatura(
  req: Request,
  corpoCru: string,
  segredos: string[],
): Promise<{ ok: true } | { ok: false; motivo: string }> {
  const assinatura = req.headers.get("x-webhook-signature");
  const timestamp = req.headers.get("x-timestamp");

  if (segredos.length === 0) return { ok: false, motivo: "missing_secret" };
  if (!assinatura) return { ok: false, motivo: "missing_signature" };
  if (!timestamp) return { ok: false, motivo: "missing_timestamp" };

  const payload = `${timestamp}.${corpoCru}`;
  let ultimo = "bad_signature";
  for (const segredo of segredos) {
    const check = await verifySignedWebhook({
      signedPayload: payload,
      signature: assinatura,
      secret: segredo,
      timestamp,
    });
    if (check.ok) return { ok: true };
    ultimo = check.reason ?? ultimo;
    // Janela vencida/futura nao melhora com outro segredo.
    if (check.reason === "expired" || check.reason === "future") break;
  }
  return { ok: false, motivo: ultimo };
}

export function criarHandler(deps: Deps) {
  return async (req: Request): Promise<Response> => {
    if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
    if (req.method !== "POST") return json({ error: "use POST" }, 405);

    // O corpo cru e o que foi assinado: ler ANTES de qualquer parse.
    const corpoCru = await req.text();

    const assinatura = await conferirAssinatura(req, corpoCru, deps.segredos);
    if (!assinatura.ok) return json({ error: "assinatura invalida", motivo: assinatura.motivo }, 401);

    let bruto: unknown;
    try {
      bruto = JSON.parse(corpoCru);
    } catch {
      // Formato unico: corpo que nao e JSON e 422 INVALID_JSON, igual a todas as
      // outras funcoes (ver _shared/validation.ts). Devolver 400 com `{error}`
      // cru obrigava o kit a tratar esta funcao de um jeito proprio.
      return validationErrorResponse(
        buildValidationError({ code: "INVALID_JSON" }),
        JSON_HEADERS as Record<string, string>,
      );
    }

    const validado = validateBody(TarefaEventoRequestSchema, bruto, {
      headers: JSON_HEADERS as Record<string, string>,
    });
    if (!validado.ok) return validado.response;

    const envelope = validado.data;
    const { data, error } = await deps.rpc("aplicar_evento_tarefa", {
      p_evento_id: envelope.evento_id,
      p_tipo: envelope.tipo,
      p_origem: envelope.origem ?? null,
      p_ocorrido_em: envelope.ocorrido_em ?? null,
      p_ids: envelope.ids,
      p_dados: envelope.dados,
    });

    if (error) {
      // Envelope sem tarefa/responsavel e erro do chamador, nao do servidor.
      // 22023 e recusa de campo do envelope: sai no MESMO formato 422 das demais
      // validacoes (antes era `{error}` solto, que nao passa no ValidationErrorSchema).
      if (error.code === "22023") {
        return validationErrorResponse(
          buildValidationError({
            message: "envelope sem ids.tarefa_dono_id ou dados.versao_dono",
            fields: [
              { field: "ids.tarefa_dono_id", message: "obrigatorio", code: "custom" },
              { field: "dados.versao_dono", message: "obrigatorio", code: "custom" },
            ],
          }),
          JSON_HEADERS as Record<string, string>,
        );
      }
      if (error.code === "P0002" || error.message.includes("sem_responsavel")) {
        return json({ error: "sem_responsavel", detalhe: error.message }, 409);
      }
      return errorResponse(new Error(error.message), undefined, req);
    }

    // `sem_responsavel` chega como retorno (linha gravada, sem credito): nao e
    // sucesso, e 409 para o alerta aparecer e o vinculo ser feito.
    const resultado = data as Record<string, unknown> | null;
    if (resultado && resultado.motivo === "sem_responsavel") {
      return json(
        { ok: false, ...resultado, tipo: envelope.tipo },
        409,
      );
    }

    return json({ ok: true, ...(data as Record<string, unknown>), tipo: envelope.tipo });
  };
}

if (import.meta.main) {
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );
  const handler = criarHandler({
    rpc: async (fn, args) => await supabase.rpc(fn, args),
    segredos: lerSegredos(
      Deno.env.get("TAREFA_EVENTOS_WEBHOOK_SECRETS") ??
        Deno.env.get("PROMO_EVENTOS_WEBHOOK_SECRETS"),
    ),
  });
  serve(handler);
}