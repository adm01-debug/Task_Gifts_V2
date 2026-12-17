/**
 * Etapa 194: MutationCache global mede erro de mutation por rota.
 *
 * Aceite do plano: (i) 1 evento por rejeicao, (ii) o onError local (toast)
 * continua rodando, (iii) a rota sai de `window.location.pathname` — o cache
 * vive em escopo de modulo e nao tem acesso a `useLocation`.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const capturas: { mensagem: string; tags: Record<string, unknown> }[] = [];
const tagsCorrentes: Record<string, unknown> = {};

vi.mock("@sentry/react", () => ({
  withScope: (callback: (escopo: unknown) => void) => {
    for (const chave of Object.keys(tagsCorrentes)) delete tagsCorrentes[chave];
    callback({ setTag: (chave: string, valor: unknown) => void (tagsCorrentes[chave] = valor) });
  },
  captureMessage: (mensagem: string) =>
    void capturas.push({ mensagem, tags: { ...tagsCorrentes } }),
}));

import { MutationCache, QueryClient } from "@tanstack/react-query";
import { descreverErroDeMutation, registrarErroDeMutation } from "@/lib/erroDeMutation";

function clienteComInstrumentacao() {
  return new QueryClient({
    mutationCache: new MutationCache({ onError: registrarErroDeMutation }),
    defaultOptions: { mutations: { retry: false } },
  });
}

describe("etapa 194 - erro de mutation por rota", () => {
  beforeEach(() => {
    capturas.length = 0;
    window.history.replaceState({}, "", "/loja");
  });

  afterEach(() => {
    window.history.replaceState({}, "", "/");
  });

  it("mutation que rejeita gera exatamente um evento, com a rota de window.location", async () => {
    const cliente = clienteComInstrumentacao();
    const mutation = cliente.getMutationCache().build(cliente, {
      mutationKey: ["resgatar_recompensa"],
      mutationFn: () => Promise.reject(Object.assign(new Error("saldo"), { code: "P0001" })),
    });

    await expect(mutation.execute(undefined)).rejects.toThrow();

    expect(capturas).toHaveLength(1);
    expect(capturas[0].mensagem).toBe("mutation:resgatar_recompensa:bug");
    expect(capturas[0].tags["mutation.route"]).toBe("/loja");
    expect(capturas[0].tags["mutation.key"]).toBe("resgatar_recompensa");
    expect(capturas[0].tags["mutation.code"]).toBe("P0001");
  });

  it("o onError local continua rodando junto do global (toast preservado)", async () => {
    const toast = vi.fn();
    const cliente = clienteComInstrumentacao();
    const mutation = cliente.getMutationCache().build(cliente, {
      mutationKey: ["criar_pesquisa"],
      mutationFn: () => Promise.reject(new Error("falhou")),
      onError: () => toast("Erro ao criar pesquisa"),
    });

    await expect(mutation.execute(undefined)).rejects.toThrow();

    expect(toast).toHaveBeenCalledWith("Erro ao criar pesquisa");
    expect(capturas).toHaveLength(1);
  });

  it("mutation sem chave vira 'anon' e registra a pendencia", async () => {
    const cliente = clienteComInstrumentacao();
    const mutation = cliente.getMutationCache().build(cliente, {
      mutationFn: () => Promise.reject(new Error("sem chave")),
    });

    await expect(mutation.execute(undefined)).rejects.toThrow();

    expect(capturas[0].tags["mutation.key"]).toBe("anon");
    expect(capturas[0].mensagem).toBe("mutation:anon:bug");
  });

  it("401 vira auth_expired, nao bug", async () => {
    const cliente = clienteComInstrumentacao();
    const mutation = cliente.getMutationCache().build(cliente, {
      mutationKey: ["sessao"],
      mutationFn: () => Promise.reject(Object.assign(new Error("expirado"), { status: 401 })),
    });

    await expect(mutation.execute(undefined)).rejects.toThrow();

    expect(capturas[0].tags["mutation.category"]).toBe("auth_expired");
  });

  it("codigo 42501 (RLS negando) vira forbidden", () => {
    const registro = descreverErroDeMutation(
      Object.assign(new Error("rls"), { code: "42501" }),
      { options: { mutationKey: ["editar"] } } as never,
      "/admin/usuarios/abc123",
    );
    expect(registro.categoria).toBe("forbidden");
    expect(registro.rota).toBe("/admin/usuarios/:id");
    expect(registro.status).toBeNull();
  });

  it("falha de rede sem status vira network", () => {
    const registro = descreverErroDeMutation(
      Object.assign(new TypeError("Failed to fetch"), { name: "TypeError" }),
      { options: {} } as never,
      "/",
    );
    expect(registro.categoria).toBe("network");
    expect(registro.chave).toBe("anon");
  });

  it("nunca manda mensagem crua nem dado pessoal", () => {
    const registro = descreverErroDeMutation(
      Object.assign(new Error("duplicate key joao@empresa.com"), { code: "23505" }),
      { options: { mutationKey: ["kudos"] } } as never,
      "/kudos",
    );
    expect(JSON.stringify(registro)).not.toContain("joao@empresa.com");
    expect(registro.codigo).toBe("23505");
  });
});
