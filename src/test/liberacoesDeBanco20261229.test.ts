import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * A trilha de liberações de banco só tem valor se for alcançável e auditável.
 * Se alguém remover a rota, o link do painel, o chunk ou o serviço, o registro
 * continua existindo no banco mas ninguém mais consegue consultar — este teste
 * segura essa ligação.
 */
const raiz = join(__dirname, "..", "..");
const ler = (relativo: string) => readFileSync(join(raiz, relativo), "utf8");

const rota = "/admin/liberacoes-de-banco";

describe("registro permanente de liberações de banco", () => {
  it("está registrada nas quatro camadas de navegação", () => {
    expect(ler("src/App.tsx")).toContain(`path="${rota}"`);
    expect(ler("src/lib/routes.ts")).toContain(`"${rota}"`);
    expect(ler("src/lib/routeChunks.ts")).toContain(`"${rota}"`);
    expect(ler("src/components/search/destinosDaBusca.ts")).toContain(`"${rota}"`);
  });

  it("aparece no painel de administração", () => {
    expect(ler("src/pages/AdminPanel.tsx")).toContain(`href: "${rota}"`);
  });

  it("lê a tabela certa e passa as quatro provas ao registrar", () => {
    const servico = ler("src/services/liberacoesDeBancoService.ts");
    expect(servico).toContain('from("liberacoes_de_banco")');
    expect(servico).toContain("registrar_liberacao_de_banco");
    for (const campo of ["p_pr_numero", "p_commit_sha", "p_motivo", "p_evidencia"]) {
      expect(servico).toContain(campo);
    }
  });

  it("a migration exige prova, autoria e imutabilidade", () => {
    const migration = ler("supabase/migrations/20261302100000_registro_liberacoes_de_banco.sql");
    expect(migration).toContain("ENABLE ROW LEVEL SECURITY");
    expect(migration).toContain("GRANT SELECT, INSERT");
    expect(migration).toContain("evidencia obrigatoria");
    expect(migration).toContain("autor_id = auth.uid()");
    // Sem policy de UPDATE nem de DELETE: linha registrada não se altera.
    expect(migration).not.toMatch(/FOR (UPDATE|DELETE)/);
  });
});