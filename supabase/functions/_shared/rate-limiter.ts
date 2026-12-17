/**
 * Hybrid Rate Limiter for Supabase Edge Functions
 * Uses Upstash Redis for global consistency, falls back to in-memory for performance/offline.
 *
 * ATENÇÃO: `checkRateLimit` é assíncrona. Chamar sem `await` faz
 * `result.allowed` ser `undefined`, o que bloqueia 100% do tráfego com 429.
 */
import { resolveClientIp, clientIpForLogging } from "./clientIp.ts";

interface RateLimitConfig {
  windowMs: number;
  maxRequests: number;
}

// In-memory store (fallback)
const rateLimitStore = new Map<string, { count: number; resetAt: number }>();

export async function checkRateLimit(
  identifier: string,
  config: RateLimitConfig = { windowMs: 60000, maxRequests: 10 }
): Promise<{ allowed: boolean; remaining: number; resetAt: number; retryAfter?: number }> {
  const url = Deno.env.get("UPSTASH_REDIS_REST_URL");
  const token = Deno.env.get("UPSTASH_REDIS_REST_TOKEN");

  if (url && token) {
    try {
      const key = `rate_limit:${identifier}`;
      const windowSeconds = Math.max(1, Math.floor(config.windowMs / 1000));
      const res = await fetch(`${url}/incr/${key}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      const count = parseInt(data.result);

      if (count === 1) {
        await fetch(`${url}/expire/${key}/${windowSeconds}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
      } else if (count > config.maxRequests) {
        // Rede de segurança: se o EXPIRE inicial falhou, a chave ficaria sem
        // TTL e o identificador seria bloqueado para sempre. Reaplica o TTL
        // quando detectamos uma chave persistente (-1 = sem expiração).
        try {
          const ttlRes = await fetch(`${url}/ttl/${key}`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          const ttl = parseInt((await ttlRes.json()).result);
          if (ttl === -1) {
            await fetch(`${url}/expire/${key}/${windowSeconds}`, {
              headers: { Authorization: `Bearer ${token}` },
            });
          }
        } catch (ttlError) {
          console.error("Upstash TTL guard failed:", ttlError);
        }
      }

      if (count > config.maxRequests) {
        return { allowed: false, remaining: 0, resetAt: Date.now() + config.windowMs, retryAfter: Math.floor(config.windowMs / 1000) };
      }

      return { allowed: true, remaining: config.maxRequests - count, resetAt: Date.now() + config.windowMs };
    } catch (error) {
      console.error("Upstash rate limit failed, falling back to memory:", error);
    }
  }

  // In-memory fallback
  const now = Date.now();
  let entry = rateLimitStore.get(identifier);
  
  if (!entry || entry.resetAt < now) {
    entry = { count: 1, resetAt: now + config.windowMs };
    rateLimitStore.set(identifier, entry);
  } else {
    entry.count++;
  }
  
  if (entry.count > config.maxRequests) {
    return { allowed: false, remaining: 0, resetAt: entry.resetAt, retryAfter: Math.ceil((entry.resetAt - now) / 1000) };
  }
  
  return { allowed: true, remaining: config.maxRequests - entry.count, resetAt: entry.resetAt };
}

export function getRateLimitIdentifier(req: Request, functionName: string): string {
  const authHeader = req.headers.get("authorization");
  if (authHeader) {
    try {
      const token = authHeader.replace("Bearer ", "");
      const payload = JSON.parse(atob(token.split(".")[1]));
      if (payload.sub) return `${functionName}:user:${payload.sub}`;
    } catch {}
  }
  // Fallback anônimo: usa o IP inforjável do proxy. Um `x-forwarded-for`
  // controlado pelo cliente permitiria burlar o limite trocando o header.
  const ip = resolveClientIp(req).ip ?? "unknown";
  return `${functionName}:ip:${ip}`;
}

export function createRateLimitResponse(retryAfter: number, corsHeaders: Record<string, string>): Response {
  return new Response(
    JSON.stringify({ error: "Rate limit exceeded", retryAfter }),
    { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json", "Retry-After": String(retryAfter) } }
  );
}

export const RATE_LIMITS = {
  ai: { windowMs: 60000, maxRequests: 10 },
  standard: { windowMs: 60000, maxRequests: 30 },
  webhook: { windowMs: 60000, maxRequests: 100 }
} as const;


// ---------------------------------------------------------------------------
// Guarda de rate limit das Edge Functions: regras do banco + produtor de logs
//
// Antes desta guarda o limite vinha so do RATE_LIMITS codificado aqui e nenhuma
// camada gravava em rate_limit_logs - o painel de logs do administrador mostrava
// zero para sempre e ligar/desligar uma regra em rate_limit_rules nao mudava
// comportamento nenhum.
// ---------------------------------------------------------------------------

export interface RegraRateLimit {
  regra_id: string;
  nome: string;
  endpoint_pattern: string;
  requests_per_minute: number;
  requests_per_hour: number;
  block_duration_minutes: number;
  is_active: boolean;
  applies_to_authenticated: boolean;
  applies_to_anonymous: boolean;
}

const CACHE_REGRA_MS = 60_000;
const cacheRegras = new Map<string, { regra: RegraRateLimit | null; expiraEm: number }>();

/** Descarta o cache de regras. Usado pelos testes. */
export function limparCacheDeRegras(): void {
  cacheRegras.clear();
}

/** Chama uma RPC com a service role. Falha de rede/HTTP nunca derruba a request. */
async function rpcServiceRole<T>(nome: string, corpo: Record<string, unknown>): Promise<T | null> {
  const url = Deno.env.get("SUPABASE_URL");
  const chave = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !chave) return null;
  try {
    const resposta = await fetch(`${url}/rest/v1/rpc/${nome}`, {
      method: "POST",
      headers: {
        apikey: chave,
        Authorization: `Bearer ${chave}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(corpo),
    });
    if (!resposta.ok) {
      console.error(`rate limit: rpc ${nome} respondeu ${resposta.status}`);
      return null;
    }
    return (await resposta.json()) as T;
  } catch (erro) {
    console.error(`rate limit: rpc ${nome} indisponivel`, erro);
    return null;
  }
}

/** Regra que vale para o endpoint, com cache curto para nao consultar o banco a cada request. */
export async function regraDoEndpoint(endpoint: string): Promise<RegraRateLimit | null> {
  const agora = Date.now();
  const emCache = cacheRegras.get(endpoint);
  if (emCache && emCache.expiraEm > agora) return emCache.regra;

  const linhas = await rpcServiceRole<RegraRateLimit[]>("rate_limit_regra_efetiva", { p_endpoint: endpoint });
  const regra = Array.isArray(linhas) && linhas.length > 0 ? linhas[0] : null;
  cacheRegras.set(endpoint, { regra, expiraEm: agora + CACHE_REGRA_MS });
  return regra;
}

/** `sub` do JWT, quando houver. Usado para gravar user_id e decidir a regra por tipo de chamador. */
function usuarioDoToken(req: Request): string | null {
  const cabecalho = req.headers.get("authorization");
  if (!cabecalho) return null;
  try {
    const payload = JSON.parse(atob(cabecalho.replace("Bearer ", "").split(".")[1]));
    return typeof payload?.sub === "string" ? payload.sub : null;
  } catch {
    return null;
  }
}

async function registrarBloqueio(
  req: Request,
  endpoint: string,
  requisicoes: number,
  janelaSegundos: number,
): Promise<void> {
  await rpcServiceRole<string>("rate_limit_registrar", {
    p_ip: clientIpForLogging(req),
    p_user_id: usuarioDoToken(req),
    p_endpoint: endpoint,
    p_method: req.method,
    p_request_count: requisicoes,
    p_window_seconds: janelaSegundos,
    p_user_agent: req.headers.get("user-agent")?.slice(0, 500) ?? null,
  });
}

/**
 * Aplica o limite de taxa do endpoint `/functions/<nome>` seguindo a regra
 * cadastrada em `rate_limit_rules` e, quando bloqueia, grava o evento em
 * `rate_limit_logs`. Devolve a resposta 429 pronta ou `null` para seguir o fluxo.
 *
 * Sem regra no banco (ou sem service role configurada) cai no `configPadrao`,
 * que e o mesmo limite de antes desta guarda existir.
 */
export async function aplicarLimiteDeTaxa(
  req: Request,
  nomeDaFuncao: string,
  corsHeaders: Record<string, string>,
  configPadrao: RateLimitConfig = RATE_LIMITS.standard,
): Promise<Response | null> {
  const endpoint = `/functions/${nomeDaFuncao}`;
  const regra = await regraDoEndpoint(endpoint);
  const temToken = usuarioDoToken(req) !== null;

  // A regra existe para ser obedecida: desligada, o endpoint nao e limitado;
  // restrita a autenticados, o anonimo passa direto (ou vice-versa).
  if (regra && !regra.is_active) return null;
  if (regra && (temToken ? !regra.applies_to_authenticated : !regra.applies_to_anonymous)) return null;

  const porMinuto = Math.max(1, regra?.requests_per_minute ?? configPadrao.maxRequests);
  const porHora = Math.max(1, regra?.requests_per_hour ?? configPadrao.maxRequests * 60);
  const identificador = getRateLimitIdentifier(req, nomeDaFuncao);

  const [janelaMinuto, janelaHora] = await Promise.all([
    checkRateLimit(`${identificador}:min`, { windowMs: 60_000, maxRequests: porMinuto }),
    checkRateLimit(`${identificador}:hora`, { windowMs: 3_600_000, maxRequests: porHora }),
  ]);

  if (janelaMinuto.allowed && janelaHora.allowed) return null;

  const janelaSegundos = janelaMinuto.allowed ? 3600 : 60;
  const espera = janelaMinuto.allowed
    ? (janelaHora.retryAfter ?? 3600)
    : (janelaMinuto.retryAfter ?? 60);
  const requisicoes = janelaMinuto.allowed ? porHora : porMinuto;

  await registrarBloqueio(req, endpoint, requisicoes, janelaSegundos);
  return createRateLimitResponse(espera, corsHeaders);
}