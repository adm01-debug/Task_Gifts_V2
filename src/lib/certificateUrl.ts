/** URL pública de verificação de um certificado. */
export function buildVerificationUrl(code: string, baseUrl?: string): string {
  const base = (baseUrl ?? (typeof window !== "undefined" ? window.location.origin : "")).replace(/\/+$/, "");
  return `${base}/verificar/${encodeURIComponent(code)}`;
}
