/**
 * Aplicação do geobloqueio (`public.geo_settings` + `public.geo_allowed_countries`).
 *
 * O banco tem a regra pronta desde 2026-08 (`geo_settings`, 10 países na
 * allowlist, `is_country_allowed` e `log_geo_access`), mas nenhuma camada de
 * aplicação consultava nada disso: `geo_access_logs` nunca teve uma linha e
 * `is_country_allowed` era órfã. Na prática, ligar `is_enabled` não mudava o
 * comportamento de ninguém.
 *
 * A consulta passa pela RPC `is_country_allowed` para não repetir no TypeScript
 * a regra de `block_unknown_countries` e de "recurso desligado".
 */
import type { ClienteRpc } from "./blocklist.ts";

export interface ConsultaGeo {
  /** O país do cliente está fora da allowlist (e o recurso está ligado). */
  bloqueado: boolean;
  /** A consulta falhou; `bloqueado` não reflete a configuração real. */
  falhou: boolean;
  erro: string | null;
  /** País ISO 3166-1 alfa-2, ou null quando o proxy não informou. */
  pais: string | null;
}

/**
 * Só `cf-ipcountry` é sobrescrito pelo proxy — mesma regra de `clientIp.ts`.
 * `XX` (origem desconhecida) e `T1` (Tor) não são países e viram `null` para
 * que a decisão de `block_unknown_countries` seja aplicada.
 */
export function paisDoCliente(req: Request): string | null {
  const bruto = req.headers.get("cf-ipcountry")?.trim().toUpperCase() ?? "";
  if (bruto === "XX" || bruto === "T1") return null;
  if (!/^[A-Z]{2}$/.test(bruto)) return null;
  return bruto;
}

export async function consultarPaisBloqueado(
  cliente: ClienteRpc,
  pais: string | null,
): Promise<ConsultaGeo> {
  try {
    const { data, error } = await cliente.rpc("is_country_allowed", {
      p_country_code: pais,
    });
    if (error) return { bloqueado: false, falhou: true, erro: error.message, pais };
    return { bloqueado: data === false, falhou: false, erro: null, pais };
  } catch (err) {
    const erro = err instanceof Error ? err.message : String(err);
    return { bloqueado: false, falhou: true, erro, pais };
  }
}
