import { describe, it, expect, vi, afterEach } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import { escutarMudancas, publicarMudanca, CANAL_SYNC_ABAS } from "@/lib/syncEntreAbas";

/**
 * Etapa 167 — abas do mesmo navegador recebem o aviso de "saldo/estoque mudou"
 * e refazem o fetch so das chaves que mudaram.
 */
const abertos: CanalFalso[] = [];

class CanalFalso {
  static listeners = new Map<string, Set<CanalFalso>>();
  onmessage: ((evento: MessageEvent) => void) | null = null;
  readonly nome: string;

  constructor(nome: string) {
    this.nome = nome;
    if (!CanalFalso.listeners.has(nome)) CanalFalso.listeners.set(nome, new Set());
    CanalFalso.listeners.get(nome)!.add(this);
    abertos.push(this);
  }

  postMessage(dado: unknown) {
    CanalFalso.listeners.get(this.nome)?.forEach((outro) => {
      // BroadcastChannel nao entrega para quem enviou.
      if (outro === this) return;
      outro.onmessage?.({ data: dado } as MessageEvent);
    });
  }

  close() {
    CanalFalso.listeners.get(this.nome)?.delete(this);
  }
}

afterEach(() => {
  vi.unstubAllGlobals();
  CanalFalso.listeners.clear();
  abertos.length = 0;
});

describe("etapa 167 — sincronizar saldo e estoque entre abas", () => {
  it("invalida o perfil da outra aba quando uma aba publica a mudanca", () => {
    vi.stubGlobal("BroadcastChannel", CanalFalso);
    const abaB = new QueryClient();
    const invalidar = vi.spyOn(abaB, "invalidateQueries");

    const cancelar = escutarMudancas((chaves) => {
      chaves.forEach((chave) => abaB.invalidateQueries({ queryKey: chave }));
    });

    publicarMudanca([["profiles", "detail", "u1"]]);

    expect(invalidar).toHaveBeenCalledTimes(1);
    expect(invalidar.mock.calls[0][0]).toEqual({
      queryKey: ["profiles", "detail", "u1"],
    });
    cancelar();
  });

  it("nao invalida notificacoes nem kudos (ja sao cross-aba por Realtime)", () => {
    vi.stubGlobal("BroadcastChannel", CanalFalso);
    const invalidar = vi.fn();
    const cancelar = escutarMudancas((chaves) =>
      chaves.forEach((chave) => {
        if (chave[0] === "notifications" || chave[0] === "kudos") return;
        invalidar(chave);
      }),
    );

    publicarMudanca([["notifications"]]);
    publicarMudanca([["shop", "rewards"]]);

    expect(invalidar).toHaveBeenCalledTimes(1);
    expect(invalidar).toHaveBeenCalledWith(["shop", "rewards"]);
    cancelar();
  });

  it("usa o mesmo nome de canal nos dois lados", () => {
    vi.stubGlobal("BroadcastChannel", CanalFalso);
    const cancelar = escutarMudancas(() => {});
    expect(abertos[0].nome).toBe(CANAL_SYNC_ABAS);
    cancelar();
  });

  it("cancelar para de escutar", () => {
    vi.stubGlobal("BroadcastChannel", CanalFalso);
    const escuta = vi.fn();
    const cancelar = escutarMudancas(escuta);
    cancelar();

    publicarMudanca([["profiles", "current"]]);

    expect(escuta).not.toHaveBeenCalled();
  });
});
