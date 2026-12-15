/**
 * Regras puras das mensagens aos colaboradores pelo Zapp Web V2.
 *
 * Ficam fora da edge para poderem ser testadas sem rede: o formato do destino
 * decide se a mensagem chega ao colaborador certo (`@g.us` e grupo, digitos e
 * contato), e telefone gravado como o RH digita ("(11) 91234-5678", "+55 11...")
 * precisa virar o formato que a Evolution aceita (so digitos, com DDI).
 */

/** JID de grupo do WhatsApp: `<digitos>@g.us` - entregar como esta. */
export const JID_GRUPO = /^[0-9]{10,25}(-[0-9]{1,25})?@g\.us$/;

export type CanalZapp = "contato" | "grupo";

export interface DestinoResolvido {
  canal: CanalZapp;
  destino: string;
}

export function somenteDigitos(valor: string): string {
  return valor.replace(/\D/g, "");
}

/**
 * Telefone do colaborador no formato da Evolution: DDI + DDD + numero.
 * Aceita o que o RH digita com mascara, aceita DDI ja presente e devolve null
 * quando o numero nao tem tamanho de telefone brasileiro (o chamador registra
 * `sem_destino` em vez de mandar para um numero invalido).
 */
export function normalizarTelefone(bruto: unknown): string | null {
  if (typeof bruto !== "string") return null;
  // JID (contato ou grupo) nao e telefone: mandar `5511...@c.us` como numero
  // faria a Evolution procurar um contato com os digitos colados do JID.
  if (bruto.includes("@")) return null;
  const digitos = somenteDigitos(bruto);
  if (!digitos) return null;
  // 10/11 digitos = DDD + numero local, falta o DDI.
  const comDdi = digitos.length === 10 || digitos.length === 11
    ? `55${digitos}`
    : digitos;
  if (comDdi.length < 12 || comDdi.length > 15) return null;
  // DDI brasileiro: 55 + DDD (11..99) => 13 digitos no celular, 12 no fixo.
  if (comDdi.startsWith("55") && comDdi.length < 12) return null;
  return comDdi;
}

/**
 * Valida o destino que veio do formulario. Grupo carrega o JID; contato carrega
 * telefone e passa pela normalizacao. Devolve null para o chamador responder
 * 400 sem tocar no Zapp.
 */
export function resolverDestino(
  canal: unknown,
  destino: unknown,
): DestinoResolvido | null {
  if (canal === "grupo") {
    if (typeof destino !== "string") return null;
    const jid = destino.trim();
    return JID_GRUPO.test(jid) ? { canal: "grupo", destino: jid } : null;
  }
  if (canal === "contato") {
    const telefone = normalizarTelefone(destino);
    return telefone ? { canal: "contato", destino: telefone } : null;
  }
  return null;
}

/**
 * Texto enviado ao colaborador a partir da notificacao interna.
 * O WhatsApp nao renderiza HTML, entao o titulo vira negrito e a mensagem
 * segue em texto; corta em 4096 (limite da Evolution) sem quebrar multibyte.
 */
export function textoDaNotificacao(
  titulo: string | null | undefined,
  mensagem: string | null | undefined,
): string {
  const tituloLimpo = (titulo ?? "").trim();
  const mensagemLimpa = (mensagem ?? "").trim();
  const texto = [tituloLimpo ? `*${tituloLimpo}*` : "", mensagemLimpa]
    .filter(Boolean)
    .join("\n\n");
  const pontos = Array.from(texto);
  return pontos.length > 4096 ? pontos.slice(0, 4093).join("") + "..." : texto;
}

