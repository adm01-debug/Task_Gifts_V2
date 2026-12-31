import { describe, expect, it } from "vitest";
import { buildBossReport } from "@/lib/bossReport";
import { BOSS_REPORT_TABLE_HEADERS, buildBossReportTables } from "@/lib/bossReportTabela";
import type { BossHistoryInput } from "@/lib/bossHistory";

const NOW = new Date("2026-12-31T12:00:00.000Z");
const names = new Map([
  ["d1", "Comercial"],
  ["d2", "Produção"],
]);

function battle(over: Partial<BossHistoryInput> = {}): BossHistoryInput {
  return {
    id: `b${Math.random()}`,
    title: "Chefao",
    status: "defeated",
    total_hp: 1000,
    current_hp: 0,
    defeated_at: "2026-12-20T10:00:00.000Z",
    starts_at: "2026-12-20T09:50:00.000Z",
    settled_at: "2026-12-20T11:00:00.000Z",
    coins_pool: 100,
    xp_pool: 200,
    department_id: "d1",
    ...over,
  };
}

describe("tabelas do relatorio consolidado", () => {
  it("tem uma coluna por cabecalho em todas as linhas", () => {
    const report = buildBossReport(
      [
        battle({ id: "a" }),
        battle({ id: "c", status: "expired", department_id: "d2", current_hp: 600, defeated_at: "2026-11-01T10:00:00.000Z" }),
      ],
      { departmentId: null, days: 90, target: 0.6, now: NOW },
      names,
    );
    const tables = buildBossReportTables(report, names);

    for (const key of Object.keys(BOSS_REPORT_TABLE_HEADERS) as (keyof typeof BOSS_REPORT_TABLE_HEADERS)[]) {
      for (const row of tables[key]) {
        expect(row).toHaveLength(BOSS_REPORT_TABLE_HEADERS[key].length);
      }
    }
    expect(tables.trend.length).toBeGreaterThan(0);
    expect(tables.comparison.length).toBeGreaterThan(0);
    expect(tables.battles).toHaveLength(2);
  });

  it("resolve o nome do departamento e formata percentual em 2 casas", () => {
    const report = buildBossReport([battle()], { days: 90, target: 0.6, now: NOW }, names);
    const [linha] = buildBossReportTables(report, names).comparison;
    expect(linha[0]).toBe("Comercial");
    expect(linha[4]).toMatch(/^\d+(\.\d{1,2})?$/);
  });

  it("nao deixa titulo virar formula e respeita a janela", () => {
    const report = buildBossReport(
      [
        battle({ title: "=SOMA(A1)" }),
        battle({ id: "z", defeated_at: "2020-01-01T10:00:00.000Z", settled_at: "2020-01-01T11:00:00.000Z" }),
      ],
      { days: 90, target: 0.6, now: NOW },
      names,
    );
    const tables = buildBossReportTables(report, names);
    expect(tables.battles).toHaveLength(1);
    expect(tables.battles[0][0]).toBe("'=SOMA(A1)");
  });
});