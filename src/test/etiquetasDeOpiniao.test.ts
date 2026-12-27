import { beforeEach, describe, expect, it, vi } from "vitest";
import { normalizarEtiqueta, opinionsService } from "@/services/opinionsService";

const db = vi.hoisted(() => {
  const state: any = { porTabela: new Map<string, any>(), calls: [] as any[] };
  const resposta = (t: string) => state.porTabela.get(t) ?? { data: [], error: null };

  const novoBuilder = () => {
    const b: any = {};
    for (const op of ["select", "eq", "order", "insert", "delete", "maybeSingle"]) {
      b[op] = (...a: any[]) => {
        state.calls.push({ op, args: a, tabela: b._tabela });
        return op === "maybeSingle"
          ? Promise.resolve(resposta(b._tabela))
          : b;
      };
    }
    b.then = (ok: any, err: any) => Promise.resolve(resposta(b._tabela)).then(ok, err);
    return b;
  };

  return {
    state,
    from: (t: string) => {
      const b = novoBuilder();
      b._tabela = t;
      return b;
    },
    rpc: () => Promise.resolve({ data: null, error: null }),
  };
});

const espiao = vi.hoisted(() => ({ apiError: vi.fn() }));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: db.from, rpc: db.rpc, auth: { getUser: vi.fn() } },
}));
vi.mock("@/services/loggingService", () => ({ logger: { apiError: espiao.apiError } }));

beforeEach(() => {
  db.state.porTabela.clear();
  db.state.calls.length = 0;
  espiao.apiError.mockClear();
});

describe("normalização de etiqueta", () => {
  it("tira acento, baixa a caixa e troca pontuação por espaço", () => {
    expect(normalizarEtiqueta("  Sobrecarga/Excesso  ")).toBe("sobrecarga excesso");
    expect(normalizarEtiqueta("Remuneração")).toBe("remuneracao");
  });

  it("só espaço ou só símbolo vira vazio", () => {
    expect(normalizarEtiqueta("   ")).toBe("");
    expect(normalizarEtiqueta("!!!")).toBe("");
  });

  it("limita a 40 caracteres", () => {
    expect(normalizarEtiqueta("a".repeat(80))).toHaveLength(40);
  });
});

describe("etiquetas gravadas em opinion_tags", () => {
  it("lê as etiquetas da manifestação em ordem de criação", async () => {
    db.state.porTabela.set("opinion_tags", {
      data: [{ id: "t1", opinion_id: "o1", tag: "clima", created_at: "2026-01-01T00:00:00Z" }],
      error: null,
    });

    const tags = await opinionsService.listTags("o1");

    expect(tags).toEqual([
      { id: "t1", opinionId: "o1", tag: "clima", createdAt: "2026-01-01T00:00:00Z" },
    ]);
    expect(db.state.calls).toContainEqual(
      expect.objectContaining({ op: "eq", args: ["opinion_id", "o1"], tabela: "opinion_tags" }),
    );
  });

  it("grava a etiqueta já normalizada", async () => {
    db.state.porTabela.set("opinion_tags", {
      data: { id: "t2", opinion_id: "o1", tag: "sobrecarga excesso", created_at: "2026-01-02T00:00:00Z" },
      error: null,
    });

    const entry = await opinionsService.addTag("o1", "  Sobrecarga/Excesso ");

    expect(entry?.tag).toBe("sobrecarga excesso");
    expect(db.state.calls).toContainEqual(
      expect.objectContaining({
        op: "insert",
        args: [{ opinion_id: "o1", tag: "sobrecarga excesso" }],
      }),
    );
  });

  it("etiqueta repetida não estoura erro na tela", async () => {
    db.state.porTabela.set("opinion_tags", {
      data: null,
      error: { code: "23505", message: "duplicate key value" },
    });

    await expect(opinionsService.addTag("o1", "clima")).resolves.toBeNull();
    expect(espiao.apiError).not.toHaveBeenCalled();
  });

  it("texto vazio não chega ao banco", async () => {
    await expect(opinionsService.addTag("o1", "   ")).resolves.toBeNull();
    expect(db.state.calls).toHaveLength(0);
  });

  it("falha real vira mensagem para o usuário", async () => {
    db.state.porTabela.set("opinion_tags", { data: null, error: { code: "42501", message: "negado" } });

    await expect(opinionsService.addTag("o1", "clima")).rejects.toThrow(
      "Não foi possível salvar a etiqueta",
    );
    expect(espiao.apiError).toHaveBeenCalled();
  });

  it("remove pelo id da etiqueta", async () => {
    await opinionsService.removeTag("t1");

    expect(db.state.calls).toContainEqual(
      expect.objectContaining({ op: "delete", tabela: "opinion_tags" }),
    );
    expect(db.state.calls).toContainEqual(
      expect.objectContaining({ op: "eq", args: ["id", "t1"] }),
    );
  });
});
