import { describe, it, expect, vi, afterEach } from "vitest";
import { limparCachesDoUsuario, CACHES_POR_USUARIO } from "@/lib/logoutCleanup";

describe("limparCachesDoUsuario (anexo A25)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("apaga só os caches de dado do usuário", async () => {
    const apagados: string[] = [];
    vi.stubGlobal("caches", {
      delete: vi.fn(async (nome: string) => {
        apagados.push(nome);
        return true;
      }),
    });

    await limparCachesDoUsuario();

    expect(apagados).toEqual([...CACHES_POR_USUARIO]);
    expect(apagados).not.toContain("workbox-precache-v2");
  });

  it("não quebra quando caches.delete rejeita", async () => {
    vi.stubGlobal("caches", { delete: vi.fn(() => Promise.reject(new Error("boom"))) });
    await expect(limparCachesDoUsuario()).resolves.toBeUndefined();
  });

  it("não quebra em ambiente sem CacheStorage", async () => {
    vi.stubGlobal("caches", undefined);
    await expect(limparCachesDoUsuario()).resolves.toBeUndefined();
  });
});
