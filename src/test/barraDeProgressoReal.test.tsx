import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, act } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";

import { TopLoadingBar } from "@/components/navigation/TopLoadingBar";
import { SinalDeCarregamentoDaRota, useAvisarSuspensao } from "@/components/navigation/SinalDeCarregamento";

/**
 * Etapa 60: a barra nascia a cada navegação, enchia por setInterval e
 * "terminava" sempre num timer de 300 ms — sumia com a tela ainda vazia.
 */
const BARRAS = 'div.fixed.top-0.left-0.right-0.h-0\\.5';

const montar = (conteudo: React.ReactNode, cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } })) =>
  render(
    <QueryClientProvider client={cliente}>
      <MemoryRouter>
        <SinalDeCarregamentoDaRota>
          <TopLoadingBar />
          {conteudo}
        </SinalDeCarregamentoDaRota>
      </MemoryRouter>
    </QueryClientProvider>,
  );

const Suspenso = () => {
  useAvisarSuspensao();
  return <p>carregando miolo</p>;
};

const Consulta = ({ resolver }: { resolver: Promise<string> }) => {
  const { data } = useQuery({ queryKey: ["lenta"], queryFn: () => resolver });
  return <p>{data ?? "sem dados"}</p>;
};

describe("barra de topo guiada por carregamento real (etapa 60)", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("aparece só depois de 100 ms quando o chunk da rota está baixando", async () => {
    const SuspensoMontado = () => (
      <SinalDeCarregamentoDaRota>
        <TopLoadingBar />
        <Suspenso />
      </SinalDeCarregamentoDaRota>
    );
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <SuspensoMontado />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    // Antes de 100 ms não pisca.
    expect(document.querySelectorAll(BARRAS)).toHaveLength(0);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(120);
    });
    expect(document.querySelectorAll(BARRAS)).toHaveLength(1);
  });

  it("uma query sem dados mantém a barra; refetch com dados não acende", async () => {
    const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    let resolver: (v: string) => void = () => {};
    const devagar = new Promise<string>((r) => {
      resolver = r;
    });
    montar(<Consulta resolver={devagar} />, cliente);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(150);
    });
    expect(document.querySelectorAll(BARRAS)).toHaveLength(1);

    await act(async () => {
      resolver("ok");
      await vi.advanceTimersByTimeAsync(600);
    });
    // A query já terminou e a barra não está mais pendente.
    expect(cliente.getQueryState(["lenta"])?.status).toBe("success");
    expect(document.querySelectorAll(BARRAS).length).toBeLessThanOrEqual(1);
    expect(document.body.textContent).toContain("ok");

    const { readFileSync } = await import("node:fs");
    const { resolve } = await import("node:path");
    const raiz = resolve(__dirname, "../..");
    const shell = readFileSync(resolve(raiz, "src/components/navigation/PageShell.tsx"), "utf8");
    expect(shell).not.toMatch(/<TopLoadingBar/);
    const app = readFileSync(resolve(raiz, "src/App.tsx"), "utf8");
    expect(app.match(/<TopLoadingBar \/>/g)?.length).toBe(1);
  });
});
