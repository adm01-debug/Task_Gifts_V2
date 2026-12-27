import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

/**
 * E092 do PLANO-150: "numero com rotulo" existia em 16 copias, cada uma com
 * valor em 18, 20, 24 ou 30 px. `ui/stat-card` e' o unico desenho; as telas
 * podem ter um envoltorio fino (que repassa props para `StatCard`), mas nao
 * um desenho proprio.
 *
 * A guarda falha se qualquer um dos nomes historicos voltar a desenhar a
 * moldura sozinho — foi assim que a ultima copia sobreviveu a primeira
 * varredura: importava `StatCard` e nao usava.
 */
const RAIZ = path.resolve(__dirname, "..");
const NOMES_HISTORICOS = /^(KPICard|StatCard|MetricCard|Metric|Stat|Kpi|MiniStat|StatBox)$/;

/** Marcas de desenho proprio: sem elas o bloco e' so' um repasse de props. */
const DESENHO_PROPRIO = [
  /text-(2xl|3xl)\s+font-semibold\s+tabular-nums/,
  /rounded-lg border p-3/,
  /text-\[2[04]px\]/,
];

function listarTsx(dir: string, saida: string[] = []): string[] {
  for (const entrada of fs.readdirSync(dir, { withFileTypes: true })) {
    const completo = path.join(dir, entrada.name);
    if (entrada.isDirectory()) {
      if (entrada.name === "ui" || entrada.name === "node_modules") continue;
      listarTsx(completo, saida);
    } else if (/\.tsx$/.test(entrada.name) && !/\.(test|stories)\.tsx$/.test(entrada.name)) {
      saida.push(completo);
    }
  }
  return saida;
}

/**
 * Corpo de cada declaracao historica: da linha da declaracao ate' a linha
 * fechada de "}". So' esse trecho entra na varredura — o resto do arquivo tem
 * textos de 24 px que nao sao indicador.
 */
function corposDasCopias(texto: string): string[] {
  const linhas = texto.split("\n");
  const corpos: string[] = [];
  for (let i = 0; i < linhas.length; i += 1) {
    const m = linhas[i].match(/^(?:export )?(?:const|function)\s+([A-Za-z0-9_]+)\s*[(=<]/);
    if (!m || !NOMES_HISTORICOS.test(m[1])) continue;
    const corpo: string[] = [linhas[i]];
    for (let j = i + 1; j < linhas.length; j += 1) {
      corpo.push(linhas[j]);
      if (linhas[j].startsWith("}")) break;
    }
    corpos.push(corpo.join("\n"));
  }
  return corpos;
}

describe("E092 — cartao de indicador unico", () => {
  it("nenhuma tela desenha o proprio numero com rotulo", () => {
    const infratores: string[] = [];
    const arquivos = listarTsx(path.join(RAIZ, "components")).concat(
      listarTsx(path.join(RAIZ, "pages")),
    );
    for (const arquivo of arquivos) {
      const texto = fs.readFileSync(arquivo, "utf8");
      for (const corpo of corposDasCopias(texto)) {
        if (DESENHO_PROPRIO.some((re) => re.test(corpo))) {
          infratores.push(`${path.relative(RAIZ, arquivo)} — ${corpo.split("\n")[0].trim()}`);
        }
      }
    }
    expect(infratores).toEqual([]);
  });

  it("o componente unico existe e exporta StatCard", () => {
    const fonte = fs.readFileSync(path.join(RAIZ, "components", "ui", "stat-card.tsx"), "utf8");
    expect(fonte).toContain("export { StatCard }");
    expect(fonte).toContain("text-metrica");
  });

  it("o relatorio executivo mensal usa o StatCard em vez de desenhar o numero", () => {
    const fonte = fs.readFileSync(path.join(RAIZ, "pages", "ExecutiveMonthlyReport.tsx"), "utf8");
    expect(fonte).toContain('from "@/components/ui/stat-card"');
    expect(fonte).not.toContain("text-2xl font-semibold tabular-nums");
  });
});
