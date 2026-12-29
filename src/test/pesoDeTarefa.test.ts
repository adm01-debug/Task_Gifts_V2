import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const raiz = process.cwd();
const migration = readFileSync(
  join(raiz, "supabase/migrations/20261302120000_peso_de_tarefa_e_natureza_do_atraso.sql"),
  "utf8",
);

describe("peso por tarefa e natureza do atraso (E456)", () => {
  it("as tres tabelas nascem fechadas para escrita direta", () => {
    for (const tabela of ["pesos_tarefa", "atraso_pendente_do_gestor", "extrato_pontos"]) {
      expect(migration).toContain(`ALTER TABLE public.${tabela} ENABLE ROW LEVEL SECURITY`);
    }
    expect(migration).toContain("REVOKE ALL ON public.extrato_pontos FROM PUBLIC, anon");
  });

  it("o extrato nao se altera: so acrescimo com lancamento de correcao", () => {
    expect(migration).toContain("extrato_pontos_imutavel");
    expect(migration).toContain("registre um lancamento de correcao");
    expect(migration).toContain("estorna_id");
  });

  it("as cinco notas vao de 0 a 2 e somam ate 10 pontos", () => {
    for (const nota of ["data", "dinheiro", "cliente", "cascata", "irreversivel"]) {
      expect(migration).toContain(`nota_${nota}`);
    }
    expect(migration).toContain("CHECK (nota_data BETWEEN 0 AND 2)");
    expect(migration).toContain("CHECK (nota_irreversivel BETWEEN 0 AND 2)");
  });

  it("a faixa do peso segue a especificacao: 0-1=1, 2-3=2, 4-5=3, 6-7=4, 8-10=5", () => {
    expect(migration).toContain("WHEN COALESCE(p_soma, 0) BETWEEN 0 AND 1 THEN 1");
    expect(migration).toContain("WHEN p_soma BETWEEN 2 AND 3 THEN 2");
    expect(migration).toContain("WHEN p_soma BETWEEN 4 AND 5 THEN 3");
    expect(migration).toContain("WHEN p_soma BETWEEN 6 AND 7 THEN 4");
    expect(migration).toContain("WHEN p_soma >= 8 THEN 5");
  });

  it("G0 nao gera lancamento e o resto entra como simulacao", () => {
    expect(migration).toContain("IF p_grau <> 'G0'");
    expect(migration).toContain("vale_de_verdade");
    expect(migration).toContain("false,");
  });

  it("G3 e G4 exigem motivo escrito", () => {
    expect(migration).toContain("p_grau IN ('G3', 'G4')");
    expect(migration).toContain("exigem motivo escrito");
  });

  it("teto por tarefa e teto do mes estao implementados", () => {
    expect(migration).toContain("WHEN p_grau = 'G1' THEN 2 * v_valor");
    expect(migration).toContain("ELSE 5 * v_valor");
    expect(migration).toContain("GREATEST(100, ROUND(COALESCE(p_ganho_no_mes, 0) * 0.30))");
    expect(migration).toContain("perda_cortada_pelo_teto");
  });

  it("tipo sem peso cadastrado entra com peso 2 e avisa", () => {
    expect(migration).toContain("v_linha.id IS NULL THEN 2");
    expect(migration).toContain("tipo_sem_peso");
  });

  it("quem cadastra e quem classifica e admin ou gestor", () => {
    expect(migration).toContain("somente admin ou gestor cadastra peso de tarefa");
    expect(migration).toContain("somente admin ou gestor classifica atraso");
  });

  it("a migration fecha com a trilha de exclusao", () => {
    expect(migration.trimEnd().endsWith("SELECT public.aplicar_trilha_exclusao();")).toBe(true);
  });
});