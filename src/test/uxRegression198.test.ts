import { describe, it, expect } from "vitest";
import { avaliarRegressaoDeUx, LIMIARES, type LinhaDeUx } from "../../supabase/functions/admin-alerts/uxRegression";

const linhas = (event: string, rota: string, vezes: number): LinhaDeUx[] =>
  Array.from({ length: vezes }, () => ({ event, route_pattern: rota, occurred_at: "2026-12-06T12:00:00Z" }));

describe("alerta de regressao de UX (etapa 198)", () => {
  it("silencia quando a amostra e pequena — evita alarme de madrugada", () => {
    const poucos = [...linhas("page_view", "/home", LIMIARES.minimoDeViews - 1), ...linhas("route_404", "/home", 50)];
    expect(avaliarRegressaoDeUx(poucos, [])).toEqual([]);
  });

  it("acusa rota quebrada e nomeia a pior rota", () => {
    const recentes = [...linhas("page_view", "/painel", 500), ...linhas("route_404", "/trilha/:id", 40)];
    const referencia = [...linhas("page_view", "/painel", 500)];

    const alertas = avaliarRegressaoDeUx(recentes, referencia);

    expect(alertas).toHaveLength(1);
    expect(alertas[0].type).toBe("ux_rota_nao_encontrada");
    expect(alertas[0].message).toContain("/trilha/:id");
    expect(alertas[0].data?.baselinePorMil).toBe(0);
  });

  it("nao alerta quando a taxa fica abaixo do limiar", () => {
    const recentes = [...linhas("page_view", "/painel", 5000), ...linhas("route_404", "/painel", 4)];
    expect(avaliarRegressaoDeUx(recentes, [])).toEqual([]);
  });

  it("acusa saida rapida em excesso como severidade baixa", () => {
    const recentes = [...linhas("page_view", "/loja", 300), ...linhas("nav_back", "/loja", 60)];
    const alertas = avaliarRegressaoDeUx(recentes, []);

    expect(alertas.map((a) => a.type)).toContain("ux_volta_rapida");
    expect(alertas.find((a) => a.type === "ux_volta_rapida")?.severity).toBe("low");
  });

  it("severidade sobe para high quando a 404 explode", () => {
    const recentes = [...linhas("page_view", "/x", 100), ...linhas("route_404", "/x", 100)];
    const alerta = avaliarRegressaoDeUx(recentes, []).find((a) => a.type === "ux_rota_nao_encontrada")!;
    expect(alerta.severity).toBe("high");
  });
});
