import { describe, expect, it, vi, beforeEach } from "vitest";

// A RPC add_xp/add_coins recusa kind fora da lista de economy_reward_source.
// O fallback de profilesService precisa usar um kind valido.
const VALID_KINDS = [
  "seasonal", "quest", "mission", "campaign", "weekly",
  "challenge", "checkin", "kudos", "onboard", "mentoring", "trail", "achiev",
];

const calls: Array<{ fn: string; args: Record<string, unknown> }> = [];

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: (fn: string, args: Record<string, unknown>) => {
      // addWeeklyXP/duelos usam outras RPCs no mesmo caminho; aqui so as de economia contam.
      if (fn === "add_xp" || fn === "add_coins") calls.push({ fn, args });
      const row = fn === "add_coins" ? { id: "u1", coins: 10 } : { id: "u1", xp: 10, level: 1 };
      return Promise.resolve({ data: [row], error: null });
    },
  },
}));

import { profilesService } from "@/services/profilesService";

describe("profilesService — kind das RPCs de economia", () => {
  beforeEach(() => {
    calls.length = 0;
  });

  it("addXp sem evento usa kind aceito pela RPC", async () => {
    await profilesService.addXp("u1", 50, "origem_teste");
    expect(calls).toHaveLength(1);
    const kind = calls[0].args.p_kind as string;
    expect(VALID_KINDS).toContain(kind);
    expect(kind).not.toBe("legacy");
  });

  it("addCoins sem evento usa kind aceito pela RPC", async () => {
    await profilesService.addCoins("u1", 10);
    expect(calls).toHaveLength(1);
    const kind = calls[0].args.p_kind as string;
    expect(VALID_KINDS).toContain(kind);
    expect(kind).not.toBe("legacy");
  });

  it("addXp com evento respeita o kind informado", async () => {
    await profilesService.addXp("u1", 50, "src", { kind: "checkin", sourceId: "abc" });
    expect(calls[0].args.p_kind).toBe("checkin");
    expect(calls[0].args.p_source_id).toBe("abc");
  });
});
