import { describe, expect, it } from "vitest";
import { perksDaDivisao, proximaDivisao } from "@/lib/ligaPerks";
import type { League } from "@/services/leaguesService";

function liga(over: Partial<League>): League {
  return {
    id: over.id ?? "id",
    name: over.name ?? "Bronze",
    tier: over.tier ?? 1,
    icon: "shield",
    color: "primary",
    min_xp_weekly: over.min_xp_weekly ?? 0,
    promotion_slots: over.promotion_slots ?? 3,
    demotion_slots: over.demotion_slots ?? 0,
    xp_bonus_percent: over.xp_bonus_percent ?? 0,
    created_at: "2026-12-01T00:00:00Z",
  };
}

const prata = liga({ id: "prata", name: "Prata", tier: 2, min_xp_weekly: 500, xp_bonus_percent: 5 });
const ouro = liga({ id: "ouro", name: "Ouro", tier: 3, min_xp_weekly: 1200, xp_bonus_percent: 10 });

describe("perks das ligas", () => {
  it("mostra o bônus e as vagas da liga real, não percentual fixo", () => {
    const bronze = liga({ name: "Bronze", tier: 1, xp_bonus_percent: 2, promotion_slots: 5 });
    const [bonus, vagas] = perksDaDivisao(bronze, [bronze, prata, ouro]);

    expect(bonus.valor).toBe("+2%");
    expect(vagas.valor).toBe("5");
    expect(bonus.descricao).toContain("Bronze");
  });

  it("sem divisão não inventa número", () => {
    const perks = perksDaDivisao(null, [prata, ouro]);

    expect(perks.map((p) => p.valor)).toEqual(["—", "—", "—"]);
    expect(perks.map((p) => p.descricao).join(" ")).not.toMatch(/\d/);
  });

  it("acha a próxima divisão por tier, independente da ordem do array", () => {
    const bronze = liga({ name: "Bronze", tier: 1 });

    expect(proximaDivisao(bronze, [ouro, prata, bronze])?.name).toBe("Prata");
    expect(perksDaDivisao(bronze, [ouro, prata, bronze])[2].descricao).toContain("500 XP");
  });

  it("no topo da escada avisa que não há divisão acima", () => {
    const perks = perksDaDivisao(ouro, [prata, ouro]);

    expect(perks[2].valor).toBe("Divisão máxima");
    expect(proximaDivisao(ouro, [prata, ouro])).toBeNull();
  });
});
