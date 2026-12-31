import { describe, it, expect } from "vitest";
import {
  BOSS_HISTORY_TABLE_HEADERS,
  buildBossHistoryTable,
} from "@/lib/bossHistoryTabela";
import { summarizeBossHistory, type BossHistoryInput } from "@/lib/bossHistory";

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
  return Array.from({ length: count }, (_, i) => {
    const total = Math.trunc(rand() * 5000);
    return {
      id: `b-${seed}-${i}`,
      title: rand() < 0.15 ? '=SOMA(A1),"perigoso"\nquebra' : `Chefão ${i}`,
      status: STATUSES[Math.trunc(rand() * STATUSES.length)],
      total_hp: total,
      current_hp: rand() < 0.1 ? -50 : Math.trunc(rand() * total * 1.2),
      starts_at: new Date(1700000000000 + i * 3600_000).toISOString(),
      ends_at: new Date(1700000000000 + i * 7200_000).toISOString(),
      defeated_at: rand() < 0.5 ? new Date(1700000000000 + i * 5400_000).toISOString() : null,
      settled_at: null,
      coins_pool: Math.trunc(rand() * 900),
      xp_pool: Math.trunc(rand() * 900),
      department_id: rand() < 0.5 ? "dep-a" : "dep-b",
    };
  });
}

describe("buildBossHistoryTable — simulação massiva", () => {
  it("mantém invariantes em 600 cenários", () => {
    for (let seed = 1; seed <= 600; seed++) {
      const battles = makeBattles(seed, 12);
      const dep = seed % 3 === 0 ? "dep-a" : null;
      const rows = buildBossHistoryTable(battles, { departmentId: dep });
      const expected = summarizeBossHistory(battles, { departmentId: dep, limit: 0 });

      // 1 linha por batalha concluída, com todas as colunas
      expect(rows).toHaveLength(expected.rows.length);
      for (const [i, row] of expected.rows.entries()) {
        expect(rows[i][0]).toBe(row.id);
        expect(rows[i]).toHaveLength(BOSS_HISTORY_TABLE_HEADERS.length);
      }
      // nenhuma célula sai pronta para virar fórmula na tela
      for (const linha of rows) {
        for (const c of linha) expect(c.startsWith("=")).toBe(false);
      }
    }
  });

  it("ignora rascunhos e batalhas em andamento", () => {
    const rows = buildBossHistoryTable([
      { id: "d", status: "draft", total_hp: 10, current_hp: 10 },
      { id: "r", status: "running", total_hp: 10, current_hp: 5 },
      { id: "s", status: "settled", total_hp: 10, current_hp: 0 },
    ]);
    expect(rows.map((r) => r[0])).toEqual(["s"]);
  });

  it("mantém o título como está na tela e barra fórmula no texto", () => {
    const rows = buildBossHistoryTable([
      { id: "x", title: 'Boss "Alfa"', status: "defeated", total_hp: 10, current_hp: 0 },
      { id: "y", title: "=HYPERLINK(1)", status: "defeated", total_hp: 10, current_hp: 0 },
    ]);
    const porId = new Map(rows.map((r) => [r[0], r[1]]));
    expect(porId.get("x")).toBe('Boss "Alfa"');
    expect(porId.get("y")).toBe("'=HYPERLINK(1)");
  });
});
