/**
 * Etapa 193: page_view first-party e destino em ux_events.
 *
 * Cobre o aceite do plano: "/ -> /loja -> voltar" gera PUSH,PUSH,POP; o id
 * real vira :id; e VITE_ENABLE_ANALYTICS fora de "true" nao gera insert.
 */

import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import { MemoryRouter, useNavigate } from "react-router-dom";

const inserir = vi.fn((_linhas: unknown[]) => Promise.resolve({ error: null }));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({ insert: (linhas: unknown[]) => inserir(linhas) }),
  },
}));

import { useRouteTelemetry } from "@/hooks/useRouteTelemetry";
import {
  iniciarColetaDeEventos,
  linhaDeEvento,
  pendentesDeEnvio,
  reiniciarColetaDeEventos,
  segmentoDeViewport,
} from "@/lib/coletaDeEventos";
import { eventosNaFila, limparEventos, padraoDaRota } from "@/lib/trackEventos";

/** Expõe as acoes de navegacao do MemoryRouter para o teste. */
const navegacao = { ir: null as null | ReturnType<typeof useNavigate> };

function Sonda({ papel }: { papel: string | null }) {
  navegacao.ir = useNavigate();
  useRouteTelemetry({ papel, release: "1.2.3" });
  return null;
}

function montar(rotaInicial: string, papel: string | null) {
  return render(
    <MemoryRouter initialEntries={[rotaInicial]}>
      <Sonda papel={papel} />
    </MemoryRouter>,
  );
}

const pageViews = () => eventosNaFila().filter((e) => e.evento === "page_view");

describe("etapa 193 - page_view por rota", () => {
  beforeEach(() => {
    vi.stubEnv("VITE_ENABLE_ANALYTICS", "true");
    limparEventos();
    reiniciarColetaDeEventos();
    inserir.mockClear();
  });

  it("padraoDaRota troca id por :id e descarta query e hash", () => {
    expect(padraoDaRota("/trails/abc123")).toBe("/trails/:id");
    expect(padraoDaRota("/trails/3f7c1b9e-1111-2222-3333-444455556666")).toBe("/trails/:id");
    expect(padraoDaRota("/loja?redirect=/admin#topo")).toBe("/loja");
    expect(padraoDaRota("/")).toBe("/");
  });

  it("sem sessao nao enfileira page_view", () => {
    montar("/loja", null);
    expect(pageViews()).toHaveLength(0);
  });

  it("com sessao registra page_view com rota em padrao, papel e release", () => {
    montar("/loja", "user");
    const vistos = pageViews();
    expect(vistos).toHaveLength(1);
    expect(vistos[0].dados.rota).toBe("/loja");
    expect(vistos[0].dados.papel).toBe("user");
    expect(vistos[0].dados.release).toBe("1.2.3");
  });

  it("ir para /loja e voltar gera PUSH, POP e o id vira :id", () => {
    montar("/", "user");
    expect(pageViews().map((e) => e.dados.nav)).toEqual(["POP"]);

    act(() => navegacao.ir?.("/loja"));
    act(() => navegacao.ir?.("/trails/abc123"));
    act(() => navegacao.ir?.(-1));

    const tipos = pageViews().map((e) => e.dados.nav);
    expect(tipos).toEqual(["POP", "PUSH", "PUSH", "POP"]);
    const rotas = pageViews().map((e) => e.dados.rota);
    expect(rotas).toContain("/trails/:id");
    expect(rotas.some((r) => String(r).includes("abc123"))).toBe(false);
    expect(screen).toBeDefined();
  });

  it("VITE_ENABLE_ANALYTICS diferente de true nao gera evento nem insert", async () => {
    vi.stubEnv("VITE_ENABLE_ANALYTICS", "false");
    const desligar = iniciarColetaDeEventos();
    montar("/loja", "user");
    await act(async () => {
      await Promise.resolve();
    });
    expect(pageViews()).toHaveLength(0);
    expect(pendentesDeEnvio()).toHaveLength(0);
    expect(inserir).not.toHaveBeenCalled();
    desligar();
  });

  it("com a flag ligada a fila vira linha de ux_events", () => {
    const desligar = iniciarColetaDeEventos();
    montar("/trails/abc123", "user");
    const pendentes = pendentesDeEnvio();
    expect(pendentes).toHaveLength(1);
    expect(pendentes[0].event).toBe("page_view");
    expect(pendentes[0].route_pattern).toBe("/trails/:id");
    expect(pendentes[0].release).toBe("1.2.3");
    desligar();
  });

  it("linhaDeEvento ignora eventos que nao sao page_view", () => {
    expect(linhaDeEvento("nav_back", { rota: "/x" }, 1)).toBeNull();
    expect(linhaDeEvento("vital", { rota: "/x" }, 1)).toBeNull();
  });

  it("segmentoDeViewport separa celular de desktop em 768 px", () => {
    expect(segmentoDeViewport(390)).toBe("m");
    expect(segmentoDeViewport(1440)).toBe("d");
  });
});
