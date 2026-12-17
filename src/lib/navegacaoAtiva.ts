/// Regra unica de "onde estou" da navegacao (menu lateral e barra inferior).
///
/// Casa por segmento: "/leagues" nao marca "/leaguesX" e "/" nao marca tudo.
/// Quando dois itens do mesmo menu casam (ex.: "/engajamento" e
/// "/engajamento/opinioes"), so o caminho MAIS LONGO aparece como ativo, para o
/// usuario nao ver dois itens "selecionados".

export type EstadoItemNav = "page" | "location" | null;

/** Normaliza para comparar: sem barra final, exceto a raiz. */
function normalizar(caminho: string): string {
  const semQuery = caminho.split(/[?#]/)[0] || "/";
  if (semQuery.length > 1 && semQuery.endsWith("/")) return semQuery.slice(0, -1);
  return semQuery === "" ? "/" : semQuery;
}

/** O item `caminho` casaria com a rota atual (item ou ancestral dela)? */
export function itemCobreCaminho(caminhoAtual: string, caminho: string): boolean {
  const atual = normalizar(caminhoAtual);
  const alvo = normalizar(caminho);
  if (alvo === "/") return atual === "/";
  return atual === alvo || atual.startsWith(`${alvo}/`);
}

/**
 * Item ativo de um menu: entre os itens que casam com o caminho, o de caminho
 * mais longo. Devolve `null` quando nenhum casa.
 */
export function itemAtivo<T extends { path: string }>(
  caminhoAtual: string,
  itens: readonly T[],
): T | null {
  let melhor: T | null = null;
  for (const item of itens) {
    if (!itemCobreCaminho(caminhoAtual, item.path)) continue;
    if (!melhor || normalizar(item.path).length > normalizar(melhor.path).length) {
      melhor = item;
    }
  }
  return melhor;
}

/**
 * Estado ARIA do item: `page` quando a rota atual E o item (link atual),
 * `location` quando o item so e ancestral da rota atual (ex.: o grupo do modulo
 * aberto). `null` para item fora do caminho ativo.
 */
export function ariaCurrentDoItem(
  caminhoAtual: string,
  caminhoItem: string,
  itemAtivoDoMenu?: { path: string } | null,
): EstadoItemNav {
  if (!itemCobreCaminho(caminhoAtual, caminhoItem)) return null;
  const ativo = itemAtivoDoMenu ?? { path: caminhoItem };
  if (normalizar(ativo.path) !== normalizar(caminhoItem)) return null;
  return normalizar(caminhoAtual) === normalizar(caminhoItem) ? "page" : "location";
}
