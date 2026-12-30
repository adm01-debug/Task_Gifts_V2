/**
 * Identidade pública do certificado: link de validação.
 *
 * O certificado não é gerado nem baixado como arquivo (E183) — quem precisa
 * conferir abre o link de verificação e confere o código.
 */

/** URL pública de verificação de um certificado. */
export function buildVerificationUrl(code: string, baseUrl?: string): string {
  const base = (baseUrl ?? (typeof window !== "undefined" ? window.location.origin : "")).replace(/\/+$/, "");
  return `${base}/verificar/${encodeURIComponent(code)}`;
}
