/** Nome de arquivo estável e seguro para o sistema de arquivos. */
export function boardChallengeFileName(
  trailLabel?: string | null,
  now: Date = new Date(),
): string {
  const stamp = Number.isFinite(now.getTime()) ? now.toISOString().slice(0, 10) : "sem-data";
  const slug = (trailLabel ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return `tabuleiro-calibracao-${slug || "geral"}-${stamp}.csv`;
}
