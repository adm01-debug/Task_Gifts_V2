/**
 * Aplicação da blocklist de IPs (`public.blocked_ips`) no gate de acesso.
 *
 * `blocked_ips` é alimentada pelo painel administrativo e por `auto_block_ip`
 * (força bruta). Até esta versão nenhuma camada consultava a tabela: bloquear
 * um IP na tela não impedia nenhum acesso, e `is_ip_blocked` era uma função
 * órfã. A consulta passa pela RPC `is_ip_blocked` para não repetir no
 * TypeScript a regra de expiração/permanência.
 */
import { isValidIp } from "./clientIp.ts";

export interface ConsultaBlocklist {
  /** O IP está bloqueado (permanente ou ainda não expirado). */
  bloqueado: boolean;
  /** A consulta falhou; `bloqueado` não reflete a blocklist real. */
  falhou: boolean;
  erro: string | null;
}

/** Cliente mínimo aceito: só a RPC é usada, o que também facilita o teste. */
export interface ClienteRpc {
  rpc(
    fn: string,
    args: Record<string, unknown>,
  ): PromiseLike<{ data: unknown; error: { message: string } | null }>;
}

/**
 * IP inválido ou não resolvido nunca vai ao Postgres: `inet` rejeitaria o valor
 * com 22P02 e derrubaria a checagem por inteiro.
 */
export function ipConsultavel(ip: string | null | undefined): string | null {
  if (!isValidIp(ip)) return null;
  return ip.trim();
}

export async function consultarIpBloqueado(
  cliente: ClienteRpc,
  ip: string | null | undefined,
): Promise<ConsultaBlocklist> {
  const alvo = ipConsultavel(ip);
  if (!alvo) return { bloqueado: false, falhou: false, erro: null };

  try {
    const { data, error } = await cliente.rpc("is_ip_blocked", {
      p_ip_address: alvo,
    });
    if (error) return { bloqueado: false, falhou: true, erro: error.message };
    return { bloqueado: data === true, falhou: false, erro: null };
  } catch (err) {
    const erro = err instanceof Error ? err.message : String(err);
    return { bloqueado: false, falhou: true, erro };
  }
}