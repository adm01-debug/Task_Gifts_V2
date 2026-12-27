import { describe, expect, it, vi } from "vitest";
import { oneOnOnePreparationService } from "@/services/oneOnOnePreparationService";

// Etapa 128: a preparacao do 1:1 lia `profiles` uma vez por kudos.
const banco = vi.hoisted(() => ({ idsPedidos: [] as string[][], leiturasDePerfil: 0 }));

vi.mock("@/lib/authSessao", () => ({ usuarioDaSessao: async () => ({ id: "gestor" }) }));
vi.mock("@/integrations/supabase/client", () => {
  const kudos = ["a", "b", "a", "c"].map((de) => ({ from_user_id: de, message: "m", created_at: "2026-12-01" }));
  const consulta = (tabela: string) => {
    if (tabela === "profiles") banco.leiturasDePerfil += 1;
    let ids: string[] | null = null;
    const b: Record<string, unknown> = {};
    for (const op of ["select", "eq", "order", "limit"]) b[op] = () => b;
    b.in = (_coluna: string, valores: string[]) => {
      ids = valores;
      banco.idsPedidos.push(valores);
      return b;
    };
    b.maybeSingle = async () => ({ data: null, error: null });
    b.then = (ok: (v: unknown) => unknown) => {
      const data =
        tabela === "kudos" ? kudos
        : tabela === "profiles" ? (ids ?? []).filter((i) => i !== "c").map((i) => ({ id: i, display_name: `Nome ${i}` }))
        : [];
      return Promise.resolve({ data, error: null }).then(ok);
    };
    return b;
  };
  return { supabase: { from: consulta } };
});

describe("etapa 128: nomes dos remetentes dos kudos", () => {
  it("busca todos numa consulta so', sem repetir id", async () => {
    const contexto = await oneOnOnePreparationService.getEmployeeContext("e1");

    expect(banco.idsPedidos).toEqual([["a", "b", "c"]]);
    expect(banco.leiturasDePerfil).toBe(2); // o colaborador e o lote
    expect(contexto.recentKudos.map((k) => k.from)).toEqual(["Nome a", "Nome b", "Nome a", "Alguém"]);
  });
});
