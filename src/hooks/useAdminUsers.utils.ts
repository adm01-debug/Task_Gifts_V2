// Etapa 152/153: resumo das ações em lote, mantido fora do hook para ser testável.
export interface BulkActionResult {
  successful: number;
  failed: number;
  /** Etapa 153: usuários já no estado desejado — não contam como sucesso nem falha. */
  skipped: number;
  total: number;
  /** Ids que falharam, com motivo, para reenviar só eles. */
  failedIds: { id: string; reason: string }[];
}

/** Consolida o allSettled das ações em lote sem perder quem falhou. */
export function resumirLote(
  userIds: string[],
  results: PromiseSettledResult<{ userId: string; skipped?: boolean }>[],
): BulkActionResult {
  const failedIds = results.flatMap((r, i) =>
    r.status === "rejected"
      ? [{ id: userIds[i], reason: r.reason instanceof Error ? r.reason.message : String(r.reason) }]
      : [],
  );
  const skipped = results.filter(
    (r) => r.status === "fulfilled" && r.value?.skipped,
  ).length;
  return {
    successful: results.filter((r) => r.status === "fulfilled" && !r.value?.skipped).length,
    failed: failedIds.length,
    skipped,
    total: userIds.length,
    failedIds,
  };
}
