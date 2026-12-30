/**
 * indicadores-360 - porta HTTP que o Promo 360 (e qualquer consumidor
 * autorizado) usa para ler os numeros deste sistema.
 *
 * Antes desta funcao a porta existia so como RPC `indicadores_360_gifts`.
 * Chamar RPC publica exige a chave anon no navegador/curl, e a `anon` esta no
 * mesmo lugar para todos: a fronteira de credencial era fraca (E338).
 *
 * Contrato:
 *   GET  /indicadores-360            Authorization: Bearer <chave do consumidor>
 *   POST /indicadores-360            { "chave": "<chave do consumidor>" }
 *   GET  /indicadores-360?chave=...  (para cliente que nao manda cabecalho)
 *
 * A chave e' a que o administrador cria em /admin/chaves-360 (so o hash mora
 * no banco). Esta funcao nao confere o hash: repassa para
 * `indicadores_360_gifts`, que autentica, marca `ultimo_acesso_em` e devolve
 * a conta. Recusa igual para chave vazia, inexistente, desligada, revogada ou
 * vencida - 401 sem dizer qual.
 *
 * Respostas: 200 (corpo do contrato), 401 (chave recusada), 405 (metodo),
 * 429 (limite por IP), 500 (erro do banco, com requestId).
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { aplicarLimiteDeTaxa, RATE_LIMITS } from "../_shared/rate-limiter.ts";
import { errorResponse, getCorsHeaders } from "../_shared/security.ts";

export interface Deps {
  rpc: (
    fn: string,
    args: Record<string, unknown>,
  ) => Promise<{ data: unknown; error: { message: string; code?: string } | null }>;
}

/** Resposta JSON com o CORS da origem da chamada (ALLOWED_ORIGINS). */
export function json(body: unknown, status = 200, req?: Request): Response {
  const base = req ? getCorsHeaders(req) : {};
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...base, "Content-Type": "application/json" },
  });
}

function recusaChave(req?: Request): Response {
  return json({ error: "chave invalida para indicadores-360" }, 401, req);
}

/** Le a chave do cabecalho, do querystring ou do corpo JSON (nessa ordem). */
export async function lerChave(req: Request): Promise<string | null> {
  const autorizacao = req.headers.get("authorization") ?? "";
  const doCabecalho = autorizacao.replace(/^Bearer\s+/i, "").trim();
  if (doCabecalho) return doCabecalho;

  const daUrl = new URL(req.url).searchParams.get("chave")?.trim();
  if (daUrl) return daUrl;

  if (req.method === "POST") {
    const texto = await req.text();
    if (!texto.trim()) return null;
    try {
      const corpo = JSON.parse(texto) as { chave?: unknown };
      return typeof corpo.chave === "string" && corpo.chave.trim() ? corpo.chave.trim() : null;
    } catch {
      return null;
    }
  }
  return null;
}

const RECUSA_DO_BANCO = /chave invalida/i;

export function criarHandler(deps: Deps) {
  return async (req: Request): Promise<Response> => {
    if (req.method === "OPTIONS") return new Response(null, { headers: getCorsHeaders(req) });
    if (req.method !== "GET" && req.method !== "POST") {
      return json({ error: "metodo nao permitido" }, 405, req);
    }

    const respostaLimite = await aplicarLimiteDeTaxa(req, "indicadores-360", getCorsHeaders(req), RATE_LIMITS.standard);
    if (respostaLimite) return respostaLimite;

    const chave = await lerChave(req);
    if (!chave) return recusaChave(req);

    const { data, error } = await deps.rpc("indicadores_360_gifts", { p_chave: chave });
    if (error) {
      // Sem `requestId` de proposito em chave recusada: o chamador nao precisa
      // de rastro para tentar de novo com outra chave.
      if (RECUSA_DO_BANCO.test(error.message) || error.code === "42501") return recusaChave(req);
      return errorResponse(new Error(error.message), undefined, req);
    }
    return json(data, 200, req);
  };
}

if (import.meta.main) {
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );
  serve(criarHandler({ rpc: async (fn, args) => await supabase.rpc(fn, args) }));
}
