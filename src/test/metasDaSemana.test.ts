import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

/**
 * O `WeeklyGoalsTracker` ficou mais de um ano no repositorio sem nenhum
 * importador e sem fonte de dados: as 297 linhas existiam e ninguem as via.
 * Esta guarda impede que o widget volte a ficar sem tela e sem servidor.
 */

function arquivosDe(dir: string, acc: string[] = []): string[] {
  for (const entrada of readdirSync(dir)) {
    const completo = join(dir, entrada);
    if (statSync(completo).isDirectory()) arquivosDe(completo, acc);
    else if (/\.(ts|tsx)$/.test(entrada)) acc.push(completo);
  }
  return acc;
}

const RAIZ = join(process.cwd(), "src");

describe("metas da semana", () => {
  const fontes = arquivosDe(RAIZ).filter((f) => !f.includes("/test/"));

  it("o rastreador de metas semanais esta montado numa tela", () => {
    // Nao basta existir quem importe o rastreador: o envoltorio precisa estar
    // renderizado em alguma pagina. Era exatamente o que faltava antes.
    const paginas = fontes.filter((f) => f.includes("/pages/") || f.includes("/dashboard/"));
    const montado = paginas.some((f) =>
      readFileSync(f, "utf8").includes("<WeeklyGoalsWidget"),
    );
    expect(montado).toBe(true);
  });

  it("o progresso vem do servidor, nunca de valor enviado pela tela", () => {
    const hook = readFileSync(join(RAIZ, "hooks/useWeeklyGoals.ts"), "utf8");
    expect(hook).toContain("get_weekly_goals");
    expect(hook).not.toMatch(/p_(current|xp|progress)/);
  });

  it("a RPC calcula o progresso a partir de creditos do servidor", () => {
    const migracoes = readdirSync(join(process.cwd(), "supabase/migrations"));
    const arquivo = migracoes.find((n) => n.includes("metas_da_semana_no_servidor"));
    expect(arquivo).toBeDefined();

    const sql = readFileSync(join(process.cwd(), "supabase/migrations", arquivo!), "utf8");
    expect(sql).toContain("SECURITY DEFINER");
    expect(sql).toContain("SET search_path TO 'public'");
    expect(sql).toContain("economy_grants");
    expect(sql).toMatch(/REVOKE ALL ON FUNCTION public\.get_weekly_goals\(\) FROM PUBLIC, anon/);
  });
});