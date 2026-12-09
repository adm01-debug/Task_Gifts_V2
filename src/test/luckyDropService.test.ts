import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  openLuckyDrop,
  contarAberturasDoDia,
  LUCKY_DROP_ABERTURAS_POR_DIA,
} from "@/services/luckyDropService";

const db = vi.hoisted(() => {
  const state: any = {
    rpcResp: { data: null, error: null },
    countResp: { count: 0, error: null },
    rpcCalls: [] as any[],
    filtros: [] as any[],
  };

  const from = () => ({
    select: () => ({
      gte: (coluna: string, valor: string) => {
        state.filtros.push({ coluna, valor });
        return Promise.resolve(state.countResp);
      },
    }),
  });

  return {
    state,
    rpc: (nome: string, args?: any) => {
      state.rpcCalls.push({ nome, args });
      return Promise.resolve(state.rpcResp);
    },
    from,
  };
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: db.rpc, from: db.from } }));

beforeEach(() => {
  db.state.rpcCalls.length = 0;
  db.state.filtros.length = 0;
  db.state.rpcResp = { data: null, error: null };
  db.state.countResp = { count: 0, error: null };
});

describe("luckyDropService — abertura no servidor", () => {
  it("envia uma chave de operacao e mapeia o premio decidido pelo banco", async () => {
    db.state.rpcResp = {
      data: [{
        claim_id: "c1",
        reward_type: "xp",
        amount: 250,
        rarity: "epic",
        coins: 300,
        xp: 1250,
        level: 2,
        daily_limit_hit: false,
        already_processed: false,
      }],
      error: null,
    };

    const r = await openLuckyDrop();

    expect(db.state.rpcCalls[0].nome).toBe("open_lucky_drop");
    expect(db.state.rpcCalls[0].args.p_request_id).toMatch(/^[0-9a-f-]{36}$/);
    expect(r).toMatchObject({
      claimId: "c1",
      rewardType: "xp",
      amount: 250,
      rarity: "epic",
      coins: 300,
      xp: 1250,
      level: 2,
      dailyLimitHit: false,
    });
  });

  it("sinaliza limite diario sem premio", async () => {
    db.state.rpcResp = {
      data: [{
        claim_id: null,
        reward_type: null,
        amount: 0,
        rarity: null,
        coins: 10,
        xp: 20,
        level: 1,
        daily_limit_hit: true,
        already_processed: false,
      }],
      error: null,
    };

    const r = await openLuckyDrop();

    expect(r.dailyLimitHit).toBe(true);
    expect(r.rewardType).toBeNull();
    expect(r.amount).toBe(0);
  });

  it("rejeita quando o banco nao confirma a abertura", async () => {
    db.state.rpcResp = { data: null, error: { message: "sessao expirada" } };

    await expect(openLuckyDrop()).rejects.toThrow("sessao expirada");
  });

  it("rejeita quando a funcao nao devolve linha", async () => {
    db.state.rpcResp = { data: [], error: null };

    await expect(openLuckyDrop()).rejects.toThrow(/nao retornou resultado/);
  });
});

describe("luckyDropService — contagem do dia", () => {
  it("conta as aberturas desde o inicio do dia local", async () => {
    db.state.countResp = { count: 2, error: null };

    const total = await contarAberturasDoDia();

    expect(total).toBe(2);
    expect(db.state.filtros[0].coluna).toBe("created_at");
    const inicio = new Date();
    inicio.setHours(0, 0, 0, 0);
    expect(new Date(db.state.filtros[0].valor).getTime()).toBe(inicio.getTime());
  });

  it("zero aberturas quando o banco nao devolve contagem", async () => {
    db.state.countResp = { count: null, error: null };

    await expect(contarAberturasDoDia()).resolves.toBe(0);
  });

  it("mantem o limite diario alinhado com a funcao do banco", () => {
    expect(LUCKY_DROP_ABERTURAS_POR_DIA).toBe(3);
  });
});
