import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// E338: a porta de números do Promo 360 precisa manter as garantias do contrato.
const SQL = readFileSync(
  "supabase/migrations/20261302110000_porta_indicadores_360_gifts.sql",
  "utf8",
);

// A porta de banco so e util se houver uma entrada HTTP que a chame com a
// chave. Sem esta funcao o consumidor tinha de chamar /rest/v1/rpc com a
// chave anon, que esta no mesmo lugar para todos.
const EDGE = readFileSync("supabase/functions/indicadores-360/index.ts", "utf8");

describe("entrada HTTP da porta (E338)", () => {
  it("chama a porta do banco com a chave recebida", () => {
    expect(EDGE).toContain('deps.rpc("indicadores_360_gifts", { p_chave: chave })');
    expect(EDGE).toContain("return json(data, 200, req);");
  });
});

describe("porta indicadores-360 (E338)", () => {
  it("autentica pela chave e recusa quando não encontra", () => {
    expect(SQL).toContain("public.indicadores_360_chaves");
    expect(SQL).toContain("encode(extensions.digest(p_chave, 'sha256'), 'hex')");
    expect(SQL).toContain("RAISE EXCEPTION 'chave invalida para indicadores-360'");
  });

  it("guarda só o hash e fecha a tabela para leitura por API", () => {
    expect(SQL).toContain("chave_hash text NOT NULL UNIQUE");
    expect(SQL).toContain("ENABLE ROW LEVEL SECURITY");
    expect(SQL).toContain("REVOKE ALL ON public.indicadores_360_chaves FROM PUBLIC, anon, authenticated");
  });

  it("respeita a data de estreia em todo indicador com janela", () => {
    const janelas = SQL.match(/GREATEST\(v_inicio_mes, c_estreia\)/g) ?? [];
    expect(janelas.length).toBeGreaterThanOrEqual(4);
    expect(SQL).toContain("c_estreia    constant date := DATE '2027-01-05'");
  });

  it("devolve o envelope do contrato versão 1 com fonte gifts", () => {
    expect(SQL).toContain("'contrato_versao', '1'");
    expect(SQL).toContain("'fonte', 'gifts'");
    expect(SQL).toContain("'data_de_estreia'");
    expect(SQL).toContain("'sinal_de_vida'");
  });

  it("só administrador cadastra chave, e chave curta é recusada", () => {
    expect(SQL).toContain("has_role(auth.uid(), 'admin')");
    expect(SQL).toContain("length(p_chave) < 32");
    expect(SQL).toContain("REVOKE ALL ON FUNCTION public.indicadores_360_cadastrar_chave");
  });
});