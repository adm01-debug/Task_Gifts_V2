import { describe, it, expect, afterEach } from "vitest";
import { QueryClient, QueryObserver, type QueryKey } from "@tanstack/react-query";
import { sincronizarEntreAbas } from "@/lib/syncEntreAbas";

/**
 * Duas "abas" (dois QueryClients) ligadas pelo BroadcastChannel REAL, que
 * entrega tambem a outra instancia do mesmo contexto — inclusive a da propria
 * aba. Era esse o laco infinito de refetch.
 */
const PERFIL = ["profiles", "detail", "u1"] as const;
const LOJA = ["shop", "rewards"] as const;

const esperar = (ms = 150) => new Promise((r) => setTimeout(r, ms));
const limpar: (() => void)[] = [];

afterEach(() => {
  limpar.splice(0).forEach((fn) => fn());
});

function criarServidor() {
  return { moedas: 100, estoque: 5 };
}

function abrirAba(servidor: ReturnType<typeof criarServidor>, latencia = 5) {
  const cliente = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } });
  const buscas = { perfil: 0, loja: 0 };
  limpar.push(sincronizarEntreAbas(cliente), () => cliente.clear());

  const observar = (queryKey: QueryKey, campo: "perfil" | "loja", ler: () => number) => {
    const observador = new QueryObserver(cliente, {
      queryKey,
      queryFn: async () => {
        buscas[campo] += 1;
        const lido = ler();
        await esperar(latencia);
        return lido;
      },
    });
    limpar.push(observador.subscribe(() => {}));
  };
  observar(PERFIL, "perfil", () => servidor.moedas);
  observar(LOJA, "loja", () => servidor.estoque);

  return {
    cliente,
    buscas,
    moedas: () => cliente.getQueryData<number>(PERFIL),
    estoque: () => cliente.getQueryData<number>(LOJA),
  };
}

/** O que o resgate faz no `useShop`: grava, ajusta o saldo local e invalida. */
function resgatar(servidor: ReturnType<typeof criarServidor>, cliente: QueryClient) {
  servidor.moedas -= 20;
  servidor.estoque -= 1;
  cliente.setQueryData(PERFIL, servidor.moedas);
  void cliente.invalidateQueries({ queryKey: ["shop"] });
  void cliente.invalidateQueries({ queryKey: ["profiles"] });
}

describe("sincronizacao entre abas sem laco de refetch", () => {
  it("uma aba sozinha nao refaz o proprio fetch nem atende o proprio aviso", async () => {
    const servidor = criarServidor();
    const a = abrirAba(servidor);
    await esperar();
    expect(a.buscas).toEqual({ perfil: 1, loja: 1 });

    void a.cliente.invalidateQueries({ queryKey: ["shop"] });
    a.cliente.setQueryData(PERFIL, 80);
    await esperar();

    // Um unico refetch (o da invalidacao local); o setQueryData nao busca nada.
    expect(a.buscas).toEqual({ perfil: 1, loja: 2 });
  });

  it("abrir duas abas e recarregar dados nao gera ping-pong", async () => {
    const servidor = criarServidor();
    const a = abrirAba(servidor);
    const b = abrirAba(servidor);
    await esperar();
    await a.cliente.refetchQueries(); // polling / voltar online
    await esperar();

    expect(a.buscas).toEqual({ perfil: 2, loja: 2 });
    expect(b.buscas).toEqual({ perfil: 1, loja: 1 });
  });

  it("resgate na aba A atualiza saldo e estoque da aba B e as chamadas param", async () => {
    const servidor = criarServidor();
    const a = abrirAba(servidor);
    const b = abrirAba(servidor);
    await esperar();

    resgatar(servidor, a.cliente);
    await esperar();

    expect([b.moedas(), b.estoque()]).toEqual([80, 4]);
    expect([a.moedas(), a.estoque()]).toEqual([80, 4]);
    const depois = JSON.stringify([a.buscas, b.buscas]);
    await esperar(300);
    expect(JSON.stringify([a.buscas, b.buscas])).toBe(depois);
    // 1 carga inicial + no maximo 2 por aviso: nada cresce sem limite.
    for (const total of [a.buscas.perfil, a.buscas.loja, b.buscas.perfil, b.buscas.loja]) {
      expect(total).toBeLessThanOrEqual(4);
    }
  });

  it("segundo resgate com o refetch ainda no ar tambem chega na aba B", async () => {
    const servidor = criarServidor();
    const a = abrirAba(servidor, 60);
    const b = abrirAba(servidor, 5);
    await esperar();

    resgatar(servidor, a.cliente);
    await esperar(20);
    // Mudanca sem setQueryData: so a invalidacao, ja pendente na aba A.
    servidor.estoque -= 1;
    void a.cliente.invalidateQueries({ queryKey: ["shop"] });
    await esperar(300);

    expect([b.moedas(), b.estoque()]).toEqual([80, 3]);
  });

  it("as duas abas invalidando juntas (Realtime) tambem estabilizam", async () => {
    const servidor = criarServidor();
    const a = abrirAba(servidor);
    const b = abrirAba(servidor);
    await esperar();

    servidor.estoque = 2;
    void a.cliente.invalidateQueries({ queryKey: ["shop"] });
    void b.cliente.invalidateQueries({ queryKey: ["shop"] });
    await esperar();
    const depois = a.buscas.loja + b.buscas.loja;
    await esperar(300);

    expect(a.buscas.loja + b.buscas.loja).toBe(depois);
    expect(depois).toBeLessThanOrEqual(10);
    expect([a.estoque(), b.estoque()]).toEqual([2, 2]);
  });
});
