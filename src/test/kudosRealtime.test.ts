import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * useRecentKudos é montado em mais de um componente (feed e ranking). Com uma
 * assinatura de realtime por montagem, o mesmo INSERT chegava N vezes e o
 * usuário via N toasts "você recebeu um reconhecimento".
 */
const canais: Array<{ topico: string; handlers: Array<{ cfg: Record<string, unknown>; cb: (p: unknown) => void }> }> = [];
const removidos: string[] = [];

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    channel: (topico: string) => {
      const registro = { topico, handlers: [] as Array<{ cfg: Record<string, unknown>; cb: (p: unknown) => void }> };
      canais.push(registro);
      const api = {
        on: (_evento: string, cfg: Record<string, unknown>, cb: (p: unknown) => void) => {
          registro.handlers.push({ cfg, cb });
          return api;
        },
        subscribe: () => api,
        topic: topico,
      };
      return api;
    },
    removeChannel: (c: { topic: string }) => removidos.push(c.topic),
  },
}));

const { __testing } = await import("@/hooks/useKudos");

describe("assinatura de kudos compartilhada", () => {
  beforeEach(() => {
    canais.length = 0;
    removidos.length = 0;
  });

  it("duas montagens usam UM canal só e o toast dispara uma vez", () => {
    const avisos: string[] = [];
    const invalidacoes: string[] = [];
    const sair1 = __testing.assinaturaDeKudos("u1", () => invalidacoes.push("a"), () => avisos.push("a"));
    const sair2 = __testing.assinaturaDeKudos("u1", () => invalidacoes.push("b"), () => avisos.push("b"));

    expect(canais).toHaveLength(1);
    expect(canais[0].topico).toBe("kudos:u1");

    const [semFiltro, comFiltro] = canais[0].handlers;
    expect(semFiltro.cfg.filter).toBeUndefined();
    expect(comFiltro.cfg.filter).toBe("to_user_id=eq.u1");

    semFiltro.cb({});
    comFiltro.cb({});
    expect(invalidacoes).toEqual(["a", "b"]); // o feed de cada montagem atualiza
    expect(avisos).toHaveLength(1); // o aviso sai uma vez só

    sair1();
    expect(removidos).toHaveLength(0); // ainda tem alguém ouvindo
    sair2();
    expect(removidos).toEqual(["kudos:u1"]); // último saiu, canal cai
  });

  it("usuários diferentes têm canais diferentes", () => {
    __testing.assinaturaDeKudos("u1", () => {}, () => {});
    __testing.assinaturaDeKudos("u2", () => {}, () => {});
    expect(canais.map((c) => c.topico)).toEqual(["kudos:u1", "kudos:u2"]);
  });
});
