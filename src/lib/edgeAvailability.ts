/**
 * Edge function availability system (Fase 28 + allowlist).
 *
 * Problem: when an Edge Function is not deployed yet, every component call
 * fires a network request that returns 404 + CORS preflight errors in the
 * console. This floods the dev console with noise on every page load.
 *
 * Solution — two layers:
 *
 *  1. COMPILED ALLOWLIST (VITE_DEPLOYED_EDGE_FUNCTIONS env var):
 *     Set to a comma-separated list of deployed function names before running.
 *     Any function NOT in the list is short-circuited instantly — zero network
 *     traffic.  No localStorage/sessionStorage needed.
 *
 *  2. SESSION CACHE (sessionStorage) — only consulted when a function IS in
 *     the allowlist. Used to remember probe results (available / unavailable)
 *     within the same session so we don't re-probe on every render.
 *
 * Manual override: localStorage "edge-skills:disabled" disables every edge
 * call site until cleared. Useful while functions are still being rolled out.
 *
 * Usage:
 *   # .env — list every function you have actually deployed
 *   VITE_DEPLOYED_EDGE_FUNCTIONS=verify-ip,verify-geo,ai-coach,...
 */

const SESSION_KEY = "edge-availability";
const GLOBAL_DISABLE_KEY = "edge-skills:disabled";

type AvailabilityMap = Record<string, boolean>;

// ── Layer 1: compiled allowlist ─────────────────────────────────────────────

// Piso de funções com deploy confirmado em produção: a `passkey-auth` responde
// 405 (GET) e 422 de validação (POST) desde 2026-11-24, nunca 404. A env do Vercel
// não a lista, e sem este piso o cadastro (`PasskeysPanel`) e o login por passkey
// ficam invisíveis no site publicado. Lista vazia continua bloqueando tudo.
//
// `ai-coach` entrou em 2026-12-08 pelo mesmo motivo: está ACTIVE no projeto desde
// sempre, mas a env do Vercel lista 14 funções e esqueceu esta — o bundle publicado
// (`requestId-*.js`, `new Set("verify-ip,admin-alerts,...")`) não a reconhece, e
// `useAICoach` nunca chega a chamar. Se um dia ela sair do ar, o 404 já é tratado
// por `markEdgeUnavailable` — o piso não cria botão morto permanente.
const VERIFIED_DEPLOYED = ["passkey-auth", "ai-coach"] as const;

// Lista gerada no build a partir das pastas de `supabase/functions` (ver
// `vite.config.ts`). E a fonte de verdade: o deploy publica todas elas, entao
// uma funcao nova no repositorio passa a ser chamavel sem editar a env da
// Vercel. `VITE_DEPLOYED_EDGE_FUNCTIONS` continua valendo para funcoes
// publicadas fora deste repositorio (ex.: `verify-geo`).
const EDGES_DO_REPOSITORIO: readonly string[] =
  typeof __EDGES_DEPLOYADAS__ === "undefined" ? [] : __EDGES_DEPLOYADAS__;

function getDeployedAllowlist(): Set<string> {
  const allowlist = new Set<string>(
    EDGES_DO_REPOSITORIO.map((fn) => fn.toLowerCase()),
  );
  const raw = import.meta.env.VITE_DEPLOYED_EDGE_FUNCTIONS as string | undefined;
  if (raw) {
    for (const fn of raw.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean)) {
      allowlist.add(fn);
    }
  }
  for (const fn of VERIFIED_DEPLOYED) allowlist.add(fn);
  return allowlist;
}

/** Returns true if fnName is in the compiled allowlist (i.e. explicitly deployed). */
export function isFunctionDeployed(fnName: string): boolean {
  const allowlist = getDeployedAllowlist();
  // allowlist vazia = block all (nenhuma função foi deployada ainda).
  if (allowlist.size === 0) return false;
  return allowlist.has(fnName.toLowerCase());
}

// ── Layer 2: session cache ───────────────────────────────────────────────────

function loadCache(): AvailabilityMap {
  try {
    if (typeof sessionStorage === "undefined") return {};
    const raw = sessionStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as AvailabilityMap) : {};
  } catch {
    return {};
  }
}

function persist(map: AvailabilityMap): void {
  try {
    if (typeof sessionStorage === "undefined") return;
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(map));
  } catch {
    /* storage may be full or disabled */
  }
}

export function markEdgeAvailable(fnName: string): void {
  const map = loadCache();
  map[fnName] = true;
  persist(map);
}

export function markEdgeUnavailable(fnName: string): void {
  const map = loadCache();
  map[fnName] = false;
  persist(map);
}

export function isEdgeAvailable(fnName: string): boolean | null {
  const map = loadCache();
  const v = map[fnName];
  return v === undefined ? null : v;
}

// ── Global kill switch ────────────────────────────────────────────────────────

// Acesso ao localStorage sempre em try/catch: com storage bloqueado (modo
// privado, cookies de terceiros desativados, iframe restrito) o simples
// `localStorage.getItem` lança SecurityError e derrubaria a checagem de
// disponibilidade das edges junto com o resto da tela.
export function isEdgeSkillsDisabled(): boolean {
  try {
    if (typeof localStorage === "undefined") return false;
    return localStorage.getItem(GLOBAL_DISABLE_KEY) === "true";
  } catch {
    return false;
  }
}

export function setEdgeSkillsDisabled(disabled: boolean): void {
  try {
    if (typeof localStorage === "undefined") return;
    if (disabled) localStorage.setItem(GLOBAL_DISABLE_KEY, "true");
    else localStorage.removeItem(GLOBAL_DISABLE_KEY);
  } catch {
    /* storage may be disabled by the browser */
  }
}

export function clearEdgeAvailabilityCache(): void {
  try {
    if (typeof sessionStorage === "undefined") return;
    sessionStorage.removeItem(SESSION_KEY);
  } catch {
    /* storage may be disabled by the browser */
  }
}
