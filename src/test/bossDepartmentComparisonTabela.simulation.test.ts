import { describe, it, expect } from "vitest";
import {
  buildBossComparisonTable,
  BOSS_COMPARISON_TABLE_HEADERS,
} from "@/lib/bossDepartmentComparisonTabela";
import { compareDepartments } from "@/lib/bossDepartmentComparison";
import type { BossHistoryInput } from "@/lib/bossHistory";

const STATUSES = ["draft", "running", "defeated", "expired", "settled"] as const;

function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

function makeBattles(seed: number, count: number): BossHistoryInput[] {
  const rand = rng(seed);
  const deps = ["dep-a", "dep-b", "dep-c", null];
  return Array.from({ length: count }, (_, i) => {
    const total = Math.trunc(rand() * 3000) + 1;
    const end = Date.UTC(2025, Math.trunc(rand() * 12), 1 + Math.trunc(rand() * 27));
    const dated = rand() > 0.12;
    return {
      id: `b-${seed}-${i}`,
      status: STATUSES[Math.trunc(rand() * STATUSES.length)],
      total_hp: total,
      current_hp: Math.trunc(rand() * total),
      starts_at: new Date(end - 3600_000).toISOString(),
      ends_at: dated ? new Date(end).toISOString() : null,
      defeated_at: rand() < 0.5 && dated ? new Date(end).toISOString() : null,
      coins_pool: Math.trunc(rand() * 400),
      xp_pool: Math.trunc(rand() * 400),
      department_id: deps[Math.trunc(rand() * deps.length)],
    };
  });
}

describe("buildBossComparisonTable — simulação massiva", () => {
  it("mantém integridade em 600 cenários", () => {
    for (let seed = 1; seed <= 600; seed++) {
      const battles = makeBattles(seed, 14);
      const window = seed % 3 === 0
        ? { from: "2025-03-01T00:00:00Z", to: "2025-10-31T23:59:59Z" }
        : {};
      const names = new Map([["dep-a", 'Vendas, "Sul"'], ["dep-b", "=CMD()"]]);
      const rows = buildBossComparisonTable(battles, { ...window, departmentNames: names });
      const expected = compareDepartments(battles, window);

      expect(rows.length).toBe(expected.rows.length);

      rows.forEach((cols, idx) => {
        const src = expected.rows[idx];
        expect(cols.length).toBe(BOSS_COMPARISON_TABLE_HEADERS.length);
        expect(Number(cols[0])).toBe(src.rank);
        expect(cols[1]).toBe(src.departmentId);
        expect(Number(cols[3])).toBe(src.battles);
        expect(Number(cols[4])).toBe(src.victories);
        expect(Number(cols[5])).toBe(src.defeats);
        expect(Number(cols[8])).toBe(src.hpDestroyed);
        // nenhuma célula sai pronta para virar fórmula na tela
        expect(cols[2].startsWith("=")).toBe(false);
      });
    }
  });

  it("mantém aspas e vírgulas nos rótulos e barra fórmula", () => {
    const battles: BossHistoryInput[] = [
      { id: "1", status: "settled", total_hp: 100, current_hp: 0, starts_at: "2025-01-01T00:00:00Z", ends_at: "2025-01-02T00:00:00Z", defeated_at: "2025-01-02T00:00:00Z", coins_pool: 10, xp_pool: 10, department_id: "d1" },
      { id: "2", status: "expired", total_hp: 100, current_hp: 50, starts_at: "2025-01-01T00:00:00Z", ends_at: "2025-01-03T00:00:00Z", defeated_at: null, coins_pool: 0, xp_pool: 0, department_id: "d2" },
    ];
    const rows = buildBossComparisonTable(battles, {
      departmentNames: { d1: "=SUM(A1)", d2: 'Ops, "Norte"' },
    });
    const nomes = rows.map((r) => r[2]);
    expect(nomes).toContain("'=SUM(A1)");
    expect(nomes).toContain('Ops, "Norte"');
  });

  it("sem batalhas concluídas a tabela fica vazia", () => {
    expect(buildBossComparisonTable([])).toEqual([]);
  });
});
