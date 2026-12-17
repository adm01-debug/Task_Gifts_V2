import { describe, it, expect, vi } from "vitest";
import { render, act } from "@testing-library/react";
import { createElement } from "react";
import {
  BreadcrumbLabelProvider,
  useBreadcrumbLabels,
} from "@/contexts/BreadcrumbLabelContext";

/**
 * Etapa 135: o titulo registrado por uma tela vale so para ela. Sem a limpeza,
 * o nome de uma campanha visitada ficava no mapa e a lista de campanhas abria
 * com o titulo da campanha (aba, historico e leitor de tela errados).
 */
describe("titulos registrados por tela", () => {
  it("registrar em /campanhas/123 e depois visitar /campanhas nao herda o nome", () => {
    let ctx: ReturnType<typeof useBreadcrumbLabels> = null;
    function Sonda() {
      ctx = useBreadcrumbLabels();
      return null;
    }
    render(createElement(BreadcrumbLabelProvider, null, createElement(Sonda)));

    window.history.replaceState({}, "", "/campanhas/123");
    act(() => ctx!.registrar("/campanhas/123", "Campanha de Julho"));
    expect(ctx!.registrados).toEqual({ "/campanhas/123": "Campanha de Julho" });

    act(() => ctx!.limparOutros("/campanhas"));
    expect(ctx!.registrados).toEqual({});

    // Voltando para a tela, o hook dela registra o nome de novo.
    act(() => ctx!.registrar("/campanhas/123", "Campanha de Julho"));
    act(() => ctx!.limparOutros("/campanhas/123"));
    expect(ctx!.registrados).toEqual({ "/campanhas/123": "Campanha de Julho" });
  });
});
