import { render, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import NotFound from "@/pages/NotFound";
import { eventosNaFila, limparEventos, limparQuatroCentoEQuatro, referrerDeOrigem } from "@/lib/trackEventos";

/**
 * Etapa 184: rota morta em producao precisa chegar ao painel.
 * Aceite: /rota-xyz grava route_404 com o caminho; /trails/<id> grava
 * '/trails/:id'; StrictMode/remontagem nao duplica o mesmo 404.
 */

vi.mock("@/hooks/useHaptics", () => ({
  useHapticFeedback: () => ({ trigger: vi.fn(), triggerHaptic: vi.fn() }),
  trigger: vi.fn(),
}));
vi.mock("@/components/navigation/BackLink", () => ({ BackLink: () => null }));

const eventos = () => eventosNaFila().filter((e) => e.evento === "route_404");

function abrir(caminho: string) {
  return render(
    <MemoryRouter initialEntries={[caminho]}>
      <NotFound />
    </MemoryRouter>,
  );
}

describe("route_404 (etapa 184)", () => {
  beforeEach(() => {
    limparEventos();
    limparQuatroCentoEQuatro();
    vi.unstubAllEnvs();
  });

  it("rota inexistente grava um unico route_404 com o caminho", async () => {
    abrir("/rota-xyz");
    await waitFor(() => expect(eventos()).toHaveLength(1));
    expect(eventos()[0].dados).toMatchObject({ path: "/rota-xyz" });
    expect(eventos()[0].dados.referrer).toBeTruthy();
  });

  it("id na URL vira :id e a query nao vaza", async () => {
    abrir("/trails/550e8400-e29b-41d4-a716-446655440000?token=segredo");
    await waitFor(() => expect(eventos()).toHaveLength(1));
    expect(eventos()[0].dados.path).toBe("/trails/:id");
    expect(JSON.stringify(eventos()[0].dados)).not.toContain("segredo");
  });

  it("remontar a mesma rota nao duplica o evento", async () => {
    const { unmount } = abrir("/rota-xyz");
    await waitFor(() => expect(eventos()).toHaveLength(1));
    unmount();
    abrir("/rota-xyz");
    await new Promise((r) => setTimeout(r, 30));
    expect(eventos()).toHaveLength(1);
  });

  it("kill-switch desliga o evento", async () => {
    vi.stubEnv("VITE_ENABLE_ANALYTICS", "false");
    abrir("/rota-xyz");
    await new Promise((r) => setTimeout(r, 30));
    expect(eventos()).toEqual([]);
  });

  it("referrer da mesma origem vira o padrao; externo fica 'externo'", () => {
    const origem = window.location.origin;
    expect(referrerDeOrigem(`${origem}/loja`)).toBe("/loja");
    expect(referrerDeOrigem("https://google.com/busca")).toBe("externo");
    expect(referrerDeOrigem("")).toBe("nenhum");
  });
});
