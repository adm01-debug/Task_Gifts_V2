import { describe, expect, it } from "vitest";
import { fimDaSemanaDaLiga, tempoAteFimDaSemana } from "@/lib/semanaLiga";
import { metaDoCiclo, percentoDoCiclo } from "@/lib/ligaBarra";
import type { League, LeagueHistory } from "@/services/leaguesService";

const liga = (tier: number, min: number): League => ({
  id: `l${tier}`, name: `L${tier}`, tier, icon: "", color: "", min_xp_weekly: min,
  promotion_slots: 3, demotion_slots: 3, xp_bonus_percent: 0, created_at: "",
});

const ciclo = (tier: number, xp: number): LeagueHistory => ({
  id: `h${tier}`, user_id: "u1", from_league_id: null, to_league_id: `l${tier}`,
  change_type: "initial", weekly_xp: xp, week_date: "2026-11-30", created_at: "",
  to_league: liga(tier, tier === 1 ? 0 : tier * 500),
});

describe("semanaLiga", () => {
  it("o ciclo fecha 7 dias depois de week_start (segunda 00:00 em SP)", () => {
    expect(fimDaSemanaDaLiga("2026-11-30")?.toISOString()).toBe("2026-12-07T03:00:00.000Z");
  });

  it("esconde o prazo quando week_start vem nulo ou inválido", () => {
    expect(fimDaSemanaDaLiga(null)).toBeNull();
    expect(fimDaSemanaDaLiga("")).toBeNull();
    expect(tempoAteFimDaSemana(undefined)).toBeNull();
  });

  it("formata dias, horas e minutos e zera no fim", () => {
    const agora = new Date("2026-12-03T17:00:00-03:00");
    expect(tempoAteFimDaSemana("2026-11-30", agora)).toBe("3D 7H");
    expect(tempoAteFimDaSemana("2026-11-30", new Date("2026-12-06T23:23:00-03:00"))).toBe("37M");
    expect(tempoAteFimDaSemana("2026-11-30", new Date("2026-12-08T00:00:00-03:00"))).toBe("0M");
  });
});

describe("barra do histórico da liga", () => {
  const ligas = [liga(1, 0), liga(2, 500), liga(3, 1000)];

  it("usa a meta da liga de cima", () => {
    expect(metaDoCiclo(ciclo(1, 250), ligas, [ciclo(1, 250)])).toBe(500);
    expect(percentoDoCiclo(250, 500)).toBe(50);
  });

  it("Bronze com 0 XP rende barra vazia, nunca NaN", () => {
    expect(metaDoCiclo(ciclo(3, 0), ligas, [ciclo(3, 0)])).toBe(0);
    expect(percentoDoCiclo(0, 0)).toBe(0);
    expect(percentoDoCiclo(0, Number.NaN)).toBe(0);
  });

  it("tier mais alto compara com o melhor ciclo do histórico", () => {
    expect(metaDoCiclo(ciclo(3, 900), ligas, [ciclo(3, 900), ciclo(3, 1200)])).toBe(1200);
    expect(percentoDoCiclo(1200, 1200)).toBe(100);
  });
});
