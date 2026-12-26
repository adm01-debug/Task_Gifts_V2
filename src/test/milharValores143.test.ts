import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const ler = (p: string) => readFileSync(resolve(process.cwd(), p), "utf-8");

const casos: Array<[string, string[]]> = [
  ["src/components/duels/DuelCard.tsx", ["formatNumber(duel.xp_reward)", "formatNumber(duel.coin_reward)"]],
  ["src/components/trails/TrailCard.tsx", ["formatNumber(trail.xp_reward)", "formatNumber(trail.coin_reward)"]],
  ["src/pages/TrailDetail.tsx", ["formatNumber(module.xp_reward)", "formatNumber(trail.xp_reward)", "formatNumber(trail.coin_reward)"]],
  ["src/pages/Leagues.tsx", ["formatNumber(myLeague.weekly_xp)", "formatNumber(entrada.weekly_xp)"]],
  ["src/components/shop-admin/PurchasesManager.tsx", ["formatNumber(purchase.total_coins)"]],
  ["src/components/shop-admin/PurchaseGovernanceDialog.tsx", ["formatNumber(purchase.total_coins)"]],
  ["src/components/board/BoardLeaderboard.tsx", ["formatNumber(entry.coins)"]],
  ["src/components/search/SearchResultsList.tsx", ["formatNumber(recompensa.price_coins)", "formatNumber(trail.xp_reward)", "formatNumber(quest.xp_reward)", "formatNumber(profile.xp)"]],
  ["src/components/prediction/PredictionMarketCard.tsx", ["formatNumber(option.pool)", "formatNumber(myTotal)"]],
];

describe("E143 — XP e moedas com separador de milhar", () => {
  for (const [arquivo, esperados] of casos) {
    it(`${arquivo} formata os valores`, () => {
      const texto = ler(arquivo);
      expect(texto).toContain('from "@/lib/format"');
      for (const esperado of esperados) {
        expect(texto).toContain(esperado);
      }
    });
  }

  it("nenhum valor bruto escapou nos arquivos da etapa", () => {
    const bruto = /\{(duel\.(xp|coin)_reward|trail\.(xp|coin)_reward|module\.xp_reward|myLeague\.weekly_xp|entrada\.weekly_xp|purchase\.total_coins|entry\.coins|recompensa\.price_coins|quest\.xp_reward|profile\.xp|option\.pool|myTotal|balance)\}/;
    for (const [arquivo] of casos) {
      expect(ler(arquivo)).not.toMatch(bruto);
    }
  });
});
