import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import {
  getRecentSearches,
  saveRecentSearch,
  removeRecentSearch,
  clearRecentSearches,
  getSearchTerms,
  saveSearchTerm,
  limparHistoricoDeBusca,
} from "@/components/search/searchUtils";

/**
 * Etapa 168 — o historico de busca e por pessoa. Num PC compartilhado de
 * loja/recepcao, o que o gestor buscou (nome de colaborador) nao pode aparecer
 * para quem entrar depois no mesmo navegador.
 */
const item = (id: string) => ({
  id,
  type: "user" as const,
  label: `Pessoa ${id}`,
  icon: "👤",
});

beforeEach(() => localStorage.clear());
afterEach(() => vi.unstubAllGlobals());

describe("etapa 168 — historico de busca por usuario", () => {
  it("dois usuarios no mesmo navegador nao veem o historico um do outro", () => {
    saveRecentSearch(item("marcos"), "user-a");

    expect(getRecentSearches("user-a")).toHaveLength(1);
    expect(getRecentSearches("user-b")).toEqual([]);
  });

  it("logout limpa a chave da pessoa e a chave global antiga", () => {
    saveRecentSearch(item("marcos"), "user-a");
    saveSearchTerm("marcos lima", "user-a");
    localStorage.setItem("global-search-history", JSON.stringify([item("legado")]));

    limparHistoricoDeBusca("user-a");

    expect(getRecentSearches("user-a")).toEqual([]);
    expect(getSearchTerms("user-a")).toEqual([]);
    expect(localStorage.getItem("global-search-history")).toBeNull();
  });

  it("nao lanca quando o localStorage esta bloqueado", () => {
    const bloqueado = {
      getItem: () => {
        throw new Error("SecurityError");
      },
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
      removeItem: () => {
        throw new Error("SecurityError");
      },
    };
    vi.stubGlobal("localStorage", bloqueado);

    expect(() => saveRecentSearch(item("x"), "u1")).not.toThrow();
    expect(() => removeRecentSearch("x", "user", "u1")).not.toThrow();
    expect(() => clearRecentSearches("u1")).not.toThrow();
    expect(() => saveSearchTerm("abc", "u1")).not.toThrow();
    expect(getRecentSearches("u1")).toEqual([]);
  });

  it("guarda o termo digitado que levou a resultado, mais recente primeiro", () => {
    saveSearchTerm("marcos", "u1");
    saveSearchTerm("trilha de vendas", "u1");

    expect(getSearchTerms("u1").map((t) => t.termo)).toEqual(["trilha de vendas", "marcos"]);
    expect(getSearchTerms("u2")).toEqual([]);
  });

  it("nao repete o mesmo termo (case-insensitive) e ignora termo curto", () => {
    saveSearchTerm("Marcos", "u1");
    saveSearchTerm("Vendas", "u1");
    saveSearchTerm("marcos", "u1");
    saveSearchTerm("a", "u1");

    expect(getSearchTerms("u1").map((t) => t.termo)).toEqual(["marcos", "Vendas"]);
  });

  it("limita a 8 itens recentes", () => {
    for (let i = 0; i < 12; i++) saveRecentSearch(item(String(i)), "u1");

    expect(getRecentSearches("u1")).toHaveLength(8);
  });
});
