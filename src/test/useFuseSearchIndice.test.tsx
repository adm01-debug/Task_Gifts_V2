import { describe, expect, it, vi } from "vitest";
import { renderHook } from "@testing-library/react";

/**
 * Os chamadores passam `keys` e `fuseOptions` como literais novos a cada render
 * ({ ...SEARCH_PRESETS.loose, limit: 20 }). Com eles nas deps do useMemo, o
 * índice do Fuse era reconstruído a cada tecla digitada.
 */
const construcoes = vi.hoisted(() => ({ total: 0 }));
vi.mock("fuse.js", () => {
  class FuseFalso {
    constructor() { construcoes.total += 1; }
    search() { return []; }
  }
  return { default: FuseFalso };
});

const { useFuseSearch } = await import("@/hooks/useFuseSearch");

describe("índice do Fuse", () => {
  it("não é reconstruído quando o chamador recria keys/options iguais", () => {
    const itens = [{ nome: "Ana" }, { nome: "Bruno" }];
    construcoes.total = 0;

    const { rerender } = renderHook(
      ({ q }: { q: string }) => useFuseSearch(itens, ["nome"], q, { threshold: 0.3, limit: 20 }),
      { initialProps: { q: "a" } },
    );
    const depoisDoPrimeiro = construcoes.total;

    // Simula o usuário digitando: cada render recria os literais.
    rerender({ q: "an" });
    rerender({ q: "ana" });
    rerender({ q: "anas" });

    expect(depoisDoPrimeiro).toBe(1);
    expect(construcoes.total).toBe(1);
  });

  it("reconstrói quando as chaves de busca mudam de verdade", () => {
    const itens = [{ nome: "Ana", email: "a@b.c" }];
    construcoes.total = 0;
    const { rerender } = renderHook(
      ({ campos }: { campos: string[] }) => useFuseSearch(itens, campos, "a", { threshold: 0.3 }),
      { initialProps: { campos: ["nome"] } },
    );
    rerender({ campos: ["nome", "email"] });
    expect(construcoes.total).toBe(2);
  });
});
