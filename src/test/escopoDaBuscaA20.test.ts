import { describe, it, expect, beforeEach } from "vitest";
import {
  getSearchScope,
  saveSearchScope,
  departamentoParaUrl,
} from "@/components/search/searchUtils";

/**
 * Anexo A20: o escopo da busca (departamento e dificuldade) antes vivia so' no
 * estado do componente e sumia a cada fechamento da paleta; ao abrir a lista de
 * trilhas, o filtro escolhido nao ia junto.
 */
describe("escopo da busca (A20)", () => {
  beforeEach(() => localStorage.clear());

  it("sem escopo salvo, devolve o padrao", () => {
    expect(getSearchScope("u1")).toEqual({ selectedDepartments: [], difficultyFilter: "all" });
  });

  it("guarda o escopo por pessoa", () => {
    saveSearchScope({ selectedDepartments: ["dep-1"], difficultyFilter: "hard" }, "u1");

    expect(getSearchScope("u1")).toEqual({ selectedDepartments: ["dep-1"], difficultyFilter: "hard" });
    expect(getSearchScope("u2").selectedDepartments).toEqual([]);
    expect(getSearchScope().difficultyFilter).toBe("all");
  });

  it("valor corrompido ou com tipo errado nao quebra a busca", () => {
    localStorage.setItem("global-search-scope:hist-usuario:u1", "{isso nao e' json");
    expect(getSearchScope("u1")).toEqual({ selectedDepartments: [], difficultyFilter: "all" });

    localStorage.setItem("global-search-scope:hist-usuario:u1", JSON.stringify({ selectedDepartments: [1, "dep-2"], difficultyFilter: 7 }));
    expect(getSearchScope("u1")).toEqual({ selectedDepartments: ["dep-2"], difficultyFilter: "all" });
  });

  it("so' leva o departamento para a URL quando ha exatamente um escolhido", () => {
    expect(departamentoParaUrl([])).toBeNull();
    expect(departamentoParaUrl(["dep-1", "dep-2"])).toBeNull();
    expect(departamentoParaUrl(["dep-1"])).toBe("dep-1");
  });
});
