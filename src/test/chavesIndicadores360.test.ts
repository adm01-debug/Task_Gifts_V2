import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  chaveRevogada,
  chaveVencida,
  gerarChaveIndicadores360,
} from "@/services/chavesIndicadores360Service";

// E338: a chave que o Promo 360 usa para ler os números precisa de tela
// (criar, desligar, revogar) e não pode vazar o segredo nem na cópia de exclusão.
const SQL = readFileSync(
  "supabase/migrations/20261230140000_gestao_chaves_indicadores_360.sql",
  "utf8",
);

function baseChave() {
  return {
    id: "1",
    nome: "Promo 360",
    empresa_id: null,
    ativo: true,
    criado_em: new Date("2026-12-01T00:00:00Z").toISOString(),
    expira_em: null,
    ultimo_acesso_em: null,
    revogada_em: null,
  };
}

const manifesto = readFileSync("src/lib/routes.ts", "utf8");
const app = readFileSync("src/App.tsx", "utf8");
const painel = readFileSync("src/pages/AdminPanel.tsx", "utf8");

describe("gestão da chave da porta 360 (E338)", () => {
  it("a tela administra a chave de ponta a ponta", () => {
    expect(manifesto).toContain('"/admin/chaves-360"');
    expect(app).toContain('<Route path="/admin/chaves-360"');
    expect(app).toContain('role="admin"');
    expect(painel).toContain('href: "/admin/chaves-360"');
  });

  it("só o administrador lê, desliga e revoga", () => {
    const funcoes = ["indicadores_360_listar_chaves", "indicadores_360_definir_chave_ativa", "indicadores_360_revogar_chave"];
    for (const funcao of funcoes) {
      expect(SQL).toContain(`FUNCTION public.${funcao}`);
    }
    const checagens = SQL.match(/has_role\(auth\.uid\(\), 'admin'\)/g) ?? [];
    expect(checagens.length).toBeGreaterThanOrEqual(3);
  });

  it("a listagem não devolve o hash", () => {
    const inicio = SQL.indexOf("CREATE OR REPLACE FUNCTION public.indicadores_360_listar_chaves");
    const corpo = SQL.slice(inicio, SQL.indexOf("END $f$;", inicio));
    expect(corpo).not.toContain("chave_hash");
  });

  it("a cópia de exclusão sai sem o conteúdo da chave", () => {
    expect(SQL).toContain("EXECUTE FUNCTION public.arquivar_registro_excluido(%L)'");
    expect(SQL).toContain("t.relname, 'sem_conteudo');");
    expect(SQL).toMatch(/c_segredos\s+CONSTANT text\[\] := ARRAY\['indicadores_360_chaves'/);
  });

  it("revogar encerra a chave sem apagar o cadastro", () => {
    const inicio = SQL.indexOf("CREATE OR REPLACE FUNCTION public.indicadores_360_revogar_chave");
    const corpo = SQL.slice(inicio, SQL.indexOf("END $f$;", inicio));
    expect(corpo).not.toMatch(/DELETE\s+FROM/i);
    expect(corpo).toContain("revogada_em = now()");
    expect(SQL).toContain("ADD COLUMN IF NOT EXISTS revogada_em timestamptz");
    expect(chaveRevogada({ ...baseChave(), revogada_em: new Date().toISOString() })).toBe(true);
  });

  it("a porta passa a registrar quando a chave foi usada", () => {
    expect(SQL).toContain("ADD COLUMN IF NOT EXISTS ultimo_acesso_em timestamptz");
    expect(SQL).toContain("FUNCTION public.indicadores_360_registrar_uso(p_chave text)");
    expect(SQL).toContain("AND (expira_em IS NULL OR expira_em > now())");
  });

  it("a porta chama a marca de uso e perde o STABLE", () => {
    const inicio = SQL.indexOf("CREATE OR REPLACE FUNCTION public.indicadores_360_gifts(p_chave text)");
    expect(inicio).toBeGreaterThan(-1);
    const fim = SQL.indexOf("TO anon, authenticated;", inicio);
    const corpo = SQL.slice(inicio, fim + "TO anon, authenticated;".length);
    expect(corpo).toContain("PERFORM public.indicadores_360_registrar_uso(p_chave);");
    expect(corpo.indexOf("PERFORM public.indicadores_360_registrar_uso")).toBeGreaterThan(
      corpo.indexOf("RAISE EXCEPTION 'chave invalida para indicadores-360'"),
    );
    expect(corpo).not.toMatch(/\bSTABLE\b/);
    expect(corpo).toContain("GRANT EXECUTE ON FUNCTION public.indicadores_360_gifts(text) TO anon, authenticated;");
  });
});

describe("chave gerada no navegador", () => {
  it("tem 64 caracteres em hexadecimal e não repete", () => {
    const a = gerarChaveIndicadores360();
    const b = gerarChaveIndicadores360();
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(a).not.toBe(b);
  });

  it("chave ativa sem revogação não é revogada", () => {
    expect(chaveRevogada(baseChave())).toBe(false);
  });

  it("chave com prazo vencido é sinalizada", () => {
    const base = baseChave();
    expect(chaveVencida({ ...base, expira_em: null })).toBe(false);
    expect(chaveVencida({ ...base, expira_em: new Date(Date.now() - 60_000).toISOString() })).toBe(true);
    expect(chaveVencida({ ...base, expira_em: new Date(Date.now() + 86_400_000).toISOString() })).toBe(false);
  });
});
