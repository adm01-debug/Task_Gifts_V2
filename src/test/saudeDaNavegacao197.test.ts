import { describe, it, expect } from "vitest";
import { MINIMO_PARA_KPI, resumirNavegacao } from "@/services/saudeDaNavegacaoService";

const linhas = (rota: string, evento: string, vezes: number) =>
  Array.from({ length: vezes }, () => ({ event: evento, route_pattern: rota }));

describe("resumirNavegacao (etapa 197)", () => {
  it("conta views, 404 e voltas rapidas por rota", () => {
    const resumo = resumirNavegacao([
      ...linhas("/campanhas/:id", "page_view", 10),
      ...linhas("/campanhas/:id", "nav_back", 3),
      ...linhas("/campanhas/:id", "route_404", 1),
      ...linhas("/trilhas/:id", "page_view", 4),
    ]);

    expect(resumo.totalViews).toBe(14);
    expect(resumo.total404).toBe(1);
    expect(resumo.totalVoltasRapidas).toBe(3);
    const campanha = resumo.rotas.find((r) => r.rota === "/campanhas/:id");
    expect(campanha).toMatchObject({ views: 10, voltasRapidas: 3, naoEncontradas: 1 });
  });

  it("abandono de formulario aparece por rota com o denominador de inicio", () => {
    const resumo = resumirNavegacao([
      ...linhas("/ponto", "form_start", 8),
      ...linhas("/ponto", "form_abandon", 2),
    ]);
    const ponto = resumo.rotas.find((r) => r.rota === "/ponto");
    expect(ponto).toMatchObject({ iniciouFormulario: 8, abandonoDeFormulario: 2 });
  });

  it("rankeia as problematicas com peso maior para 404 e limita em 10", () => {
    const entrada = [];
    for (let i = 0; i < 12; i += 1) {
      entrada.push(...linhas(`/rota${i}`, "page_view", 10));
    }
    entrada.push(...linhas("/rota11", "route_404", 4));
    entrada.push(...linhas("/rota0", "nav_back", 1));

    const resumo = resumirNavegacao(entrada);
    expect(resumo.problematicas).toHaveLength(10);
    expect(resumo.problematicas[0].rota).toBe("/rota11");
  });

  it("rota nula cai em '/' e nao quebra", () => {
    const resumo = resumirNavegacao([{ event: "page_view", route_pattern: null }]);
    expect(resumo.rotas[0].rota).toBe("/");
    expect(resumo.totalViews).toBe(1);
  });

  it("MINIMO_PARA_KPI protege metrica com amostra pequena", () => {
    expect(MINIMO_PARA_KPI).toBe(5);
  });
});
