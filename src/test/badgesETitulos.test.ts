import { describe, expect, it, vi } from "vitest";
import { gamificationAppearanceService, tituloCompleto } from "@/services/gamificationAppearanceService";

const db = vi.hoisted(() => {
  const state: any = { filas: new Map<string, any[]>(), calls: [] as any[] };
  const proxima = (chave: string) => {
    const f = state.filas.get(chave);
    if (f && f.length > 0) return f.shift();
    return { data: null, error: null };
  };
  const builder = (tabela: string) => {
    const b: any = {};
    for (const op of ["select", "insert", "update", "delete", "eq", "order", "limit"]) {
      b[op] = (...a: any[]) => { state.calls.push({ op, args: a, tabela }); return b; };
    }
    b.single = () => Promise.resolve(proxima(tabela));
    b.then = (ok: any, err: any) => Promise.resolve(proxima(tabela)).then(ok, err);
    return b;
  };
  return {
    state,
    from: (t: string) => builder(t),
    rpc: (nome: string) => {
      state.calls.push({ op: "rpc", args: [nome], tabela: "rpc" });
      return Promise.resolve(proxima(`rpc:${nome}`));
    },
    ler: (chave: string, ...rs: any[]) => state.filas.set(chave, rs),
    ops: (t: string, op: string) => state.calls.filter((c: any) => c.tabela === t && c.op === op),
  };
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: db.from, rpc: db.rpc } }));

/**
 * Guarda da ligacao de `custom_badges`, `custom_titles` e `user_titles`.
 *
 * As tres tabelas existiam no banco sem nenhuma camada de codigo — o admin nao
 * cadastrava nada e o colaborador nao via nada. Este teste falha se alguem
 * remover a leitura, a gravacao ou a concessao de titulo.
 */
describe("aparencia de jogo (selos, titulos e temas)", () => {
  it("le selos e titulos ordenados por ordem de exibicao", async () => {
    db.ler("custom_badges", { data: [{ id: "b1", name: "Primeiro brinde", theme_id: null }], error: null });
    db.ler("custom_titles", { data: [{ id: "t1", name: "Mestre", prefix: null, suffix: null, theme_id: null }], error: null });

    const selos = await gamificationAppearanceService.listBadges();
    const titulos = await gamificationAppearanceService.listTitles();

    expect(selos).toHaveLength(1);
    expect(selos[0].name).toBe("Primeiro brinde");
    expect(titulos[0].name).toBe("Mestre");
    expect(db.ops("custom_badges", "order")[0].args).toEqual(["order_index", { ascending: true }]);
  });

  it("grava um selo novo sem id e um existente com id", async () => {
    db.ler("custom_badges", { data: { id: "b2", name: "Novo" }, error: null }, { data: { id: "b1", name: "Editado" }, error: null });

    await gamificationAppearanceService.saveBadge({ name: "Novo", xp_reward: 10 });
    await gamificationAppearanceService.saveBadge({ id: "b1", name: "Editado" });

    expect(db.ops("custom_badges", "insert")).toHaveLength(1);
    expect(db.ops("custom_badges", "update")).toHaveLength(1);
    expect(db.ops("custom_badges", "update")[0].args[0]).toEqual({ name: "Editado" });
    expect(db.ops("custom_badges", "eq")[0].args).toEqual(["id", "b1"]);
  });

  it("concede e revoga titulo de uma pessoa", async () => {
    db.ler("user_titles");
    db.ler("user_titles");

    await gamificationAppearanceService.grantTitle("u1", "t1");
    await gamificationAppearanceService.revokeTitle("ut1");

    expect(db.ops("user_titles", "insert")[0].args[0]).toEqual({ user_id: "u1", title_id: "t1" });
    expect(db.ops("user_titles", "delete")).toHaveLength(1);
  });

  it("monta o nome do titulo com prefixo e sufixo", () => {
    expect(tituloCompleto({ name: "Duelos", prefix: "Mestre dos", suffix: null })).toBe("Mestre dos Duelos");
    expect(tituloCompleto({ name: "Lenda", prefix: null, suffix: "do Trimestre" })).toBe("Lenda do Trimestre");
    expect(tituloCompleto({ name: "Só nome", prefix: "", suffix: "" })).toBe("Só nome");
  });

  it("busca a lista de pessoas pela RPC de gestao, em ordem alfabetica", async () => {
    db.ler("rpc:admin_profile_directory", {
      data: [
        { id: "u1", display_name: "Bruno", email: "b@x.com" },
        { id: "u2", display_name: "Ana", email: null },
      ],
      error: null,
    });

    const pessoas = await gamificationAppearanceService.listPessoas();

    expect(pessoas.map((p) => p.display_name)).toEqual(["Ana", "Bruno"]);
    expect(pessoas[0].email).toBeNull();
  });
});