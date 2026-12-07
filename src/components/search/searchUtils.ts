export interface RecentSearch {
  id: string;
  type: "trail" | "quest" | "user" | "action";
  label: string;
  icon: string;
  timestamp: number;
}

/** Etapa 168: termo digitado que levou a um resultado (nao so o item escolhido). */
export interface TermoBuscado {
  termo: string;
  timestamp: number;
}

const CHAVE_HISTORICO_LEGADA = "global-search-history";
const CHAVE_HISTORICO = "global-search-history";
const CHAVE_TERMOS = "global-search-terms";
// Anexo A20: o escopo (departamento e dificuldade) escolhido na busca sobrevive
// ao fechamento da paleta e vale para a proxima vez que a pessoa buscar.
const CHAVE_ESCOPO = "global-search-scope";
const MAX_RECENT_SEARCHES = 8;
const MAX_TERMOS = 5;

/**
 * Etapa 168 — o historico e por pessoa. Num PC compartilhado de loja/recepcao,
 * o que o gestor buscou (nome de colaborador e dado de RH) nao pode aparecer
 * para quem entrar depois no mesmo navegador.
 */
export function chaveDoUsuario(userId: string | null | undefined): string {
  return userId ? `hist-usuario:${userId}` : "hist-anonimo";
}

function ler<T>(chave: string): T[] {
  try {
    const stored = localStorage.getItem(chave);
    if (!stored) return [];
    const dado = JSON.parse(stored);
    return Array.isArray(dado) ? (dado as T[]) : [];
  } catch {
    // Navegador privado, quota cheia ou valor corrompido: lista vazia, sem erro.
    return [];
  }
}

function gravar(chave: string, valor: unknown) {
  try {
    localStorage.setItem(chave, JSON.stringify(valor));
  } catch {
    // Escrita bloqueada: o historico simplesmente nao persiste. Nunca lançar.
  }
}

export function getRecentSearches(userId?: string | null): RecentSearch[] {
  return ler<RecentSearch>(`${CHAVE_HISTORICO}:${chaveDoUsuario(userId)}`);
}

export function saveRecentSearch(
  search: Omit<RecentSearch, "timestamp">,
  userId?: string | null,
): RecentSearch[] {
  const chave = `${CHAVE_HISTORICO}:${chaveDoUsuario(userId)}`;
  const searches = ler<RecentSearch>(chave);
  const filtered = searches.filter(s => !(s.id === search.id && s.type === search.type));
  const updated = [{ ...search, timestamp: Date.now() }, ...filtered].slice(0, MAX_RECENT_SEARCHES);
  gravar(chave, updated);
  return updated;
}

export function removeRecentSearch(id: string, type: string, userId?: string | null): RecentSearch[] {
  const chave = `${CHAVE_HISTORICO}:${chaveDoUsuario(userId)}`;
  const updated = ler<RecentSearch>(chave).filter(s => !(s.id === id && s.type === type));
  gravar(chave, updated);
  return updated;
}

export interface EscopoDaBusca {
  selectedDepartments: string[];
  difficultyFilter: string;
}

const ESCOPO_VAZIO: EscopoDaBusca = { selectedDepartments: [], difficultyFilter: "all" };

export function getSearchScope(userId?: string | null): EscopoDaBusca {
  try {
    const stored = localStorage.getItem(`${CHAVE_ESCOPO}:${chaveDoUsuario(userId)}`);
    if (!stored) return { ...ESCOPO_VAZIO };
    const dado = JSON.parse(stored) as Partial<EscopoDaBusca> | null;
    if (!dado || typeof dado !== "object") return { ...ESCOPO_VAZIO };
    return {
      selectedDepartments: Array.isArray(dado.selectedDepartments)
        ? dado.selectedDepartments.filter((id): id is string => typeof id === "string")
        : [],
      difficultyFilter: typeof dado.difficultyFilter === "string" ? dado.difficultyFilter : "all",
    };
  } catch {
    return { ...ESCOPO_VAZIO };
  }
}

export function saveSearchScope(escopo: EscopoDaBusca, userId?: string | null) {
  gravar(`${CHAVE_ESCOPO}:${chaveDoUsuario(userId)}`, escopo);
}

/** Um departamento so' cabe na URL de destino (o `dep` de /trails). */
export function departamentoParaUrl(selectedDepartments: string[]): string | null {
  return selectedDepartments.length === 1 ? selectedDepartments[0] : null;
}

export function clearRecentSearches(userId?: string | null): RecentSearch[] {
  try {
    localStorage.removeItem(`${CHAVE_HISTORICO}:${chaveDoUsuario(userId)}`);
  } catch {
    // idem
  }
  return [];
}

/** Termos digitados que deram resultado — por pessoa, mais recente primeiro. */
export function getSearchTerms(userId?: string | null): TermoBuscado[] {
  return ler<TermoBuscado>(`${CHAVE_TERMOS}:${chaveDoUsuario(userId)}`);
}

export function saveSearchTerm(
  termo: string,
  userId?: string | null,
): TermoBuscado[] {
  const limpo = termo.trim();
  if (limpo.length < 2) return getSearchTerms(userId);
  const chave = `${CHAVE_TERMOS}:${chaveDoUsuario(userId)}`;
  const normalizado = limpo.toLocaleLowerCase("pt-BR");
  const outros = ler<TermoBuscado>(chave).filter(
    t => t.termo.toLocaleLowerCase("pt-BR") !== normalizado,
  );
  const updated = [{ termo: limpo, timestamp: Date.now() }, ...outros].slice(0, MAX_TERMOS);
  gravar(chave, updated);
  return updated;
}

export function removeSearchTerm(termo: string, userId?: string | null): TermoBuscado[] {
  const chave = `${CHAVE_TERMOS}:${chaveDoUsuario(userId)}`;
  const alvo = termo.toLocaleLowerCase("pt-BR");
  const updated = ler<TermoBuscado>(chave).filter(
    t => t.termo.toLocaleLowerCase("pt-BR") !== alvo,
  );
  gravar(chave, updated);
  return updated;
}

/**
 * Chamado no logout: apaga o historico da pessoa que saiu e a chave antiga
 * (global, de antes da etapa 168), que vazava entre usuarios.
 */
export function limparHistoricoDeBusca(userId?: string | null) {
  clearRecentSearches(userId);
  try {
    localStorage.removeItem(`${CHAVE_TERMOS}:${chaveDoUsuario(userId)}`);
    localStorage.removeItem(CHAVE_HISTORICO_LEGADA);
  } catch {
    // idem
  }
}
