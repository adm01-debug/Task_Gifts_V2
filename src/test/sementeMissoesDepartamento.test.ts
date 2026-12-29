import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const RAIZ = resolve(process.cwd());
const MIGRATIONS = resolve(RAIZ, "supabase/migrations");

function conteudoDosArquivos(dir: string, filtro: RegExp): string {
  return readdirSync(dir)
    .filter((nome) => filtro.test(nome))
    .map((nome) => readFileSync(resolve(dir, nome), "utf8"))
    .join("\n");
}

/** Chaves que o front realmente dispara em `advance_mission`. */
const CHAVES_CONHECIDAS = [
  "daily_checkin",
  "punctual_checkin",
  "kudos_given",
  "kudos_received",
  "module_completed",
  "trail_completed",
  "training_completed",
  "quest_completed",
];

function chavesDisparadasPeloFront(): Set<string> {
  const fontes = readdirSync(resolve(RAIZ, "src"), { recursive: true } as never) as string[];
  const chaves = new Set<string>();
  for (const relativo of fontes) {
    if (!relativo.endsWith(".ts") || relativo.includes("test")) continue;
    const texto = readFileSync(resolve(RAIZ, "src", relativo), "utf8");
    for (const achado of texto.matchAll(/incrementByMetricKey\(\s*[^,]+,\s*['"]([a-z_]+)['"]/g)) {
      chaves.add(achado[1]);
    }
  }
  return chaves;
}

describe("semente das missões de departamento", () => {
  const semente = conteudoDosArquivos(MIGRATIONS, /semente_das_missoes/);

  it("existe a migration da semente", () => {
    expect(semente).toContain("department_missions");
  });

  it("só usa metric_key que o front dispara de verdade", () => {
    const disparadas = chavesDisparadasPeloFront();
    expect(disparadas.size).toBeGreaterThanOrEqual(8);

    const usadas = [...semente.matchAll(/'([a-z_]+)'/g)]
      .map((m) => m[1])
      .filter((chave) => disparadas.has(chave) || CHAVES_CONHECIDAS.includes(chave));
    expect(usadas.length).toBeGreaterThanOrEqual(9);

    for (const chave of usadas) {
      expect(disparadas, `missão com chave sem disparo: ${chave}`).toContain(chave);
    }
  });

  it("é idempotente (não duplica o conteúdo ao rodar de novo)", () => {
    expect(semente).toContain("WHERE NOT EXISTS");
  });

  it("não cria missão sem recompensa nem sem alvo", () => {
    expect(semente).not.toMatch(/,\s*0,\s*0,\s*0,\s*'/);
    expect(semente).toContain("target_value");
  });
});
