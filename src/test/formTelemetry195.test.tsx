import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useFormTelemetry } from "@/hooks/useFormTelemetry";
import { eventosNaFila, limparEventos } from "@/lib/trackEventos";

const eventos = (nome: string) => eventosNaFila().filter((e) => e.evento === nome);

describe("useFormTelemetry (etapa 195)", () => {
  beforeEach(() => limparEventos());
  afterEach(() => limparEventos());

  it("digitar sem enviar e desmontar gera um form_abandon com o ultimo campo", () => {
    const { result, unmount } = renderHook(() =>
      useFormTelemetry("pulse_survey", { dirty: true, etapa: 4 }),
    );

    act(() => result.current.marcarCampo("pergunta_5"));
    // StrictMode/remontagem nao podem duplicar o abandono.
    act(() => result.current.marcarCampo("pergunta_5"));
    unmount();

    expect(eventos("form_start")).toHaveLength(1);
    const abandonos = eventos("form_abandon");
    expect(abandonos).toHaveLength(1);
    expect(abandonos[0].dados).toMatchObject({
      form: "pulse_survey",
      ultimo_campo: "pergunta_5",
      etapa: 4,
    });
  });

  it("submit ok gera form_submit_ok e nenhum abandon", () => {
    const { result, unmount } = renderHook(() =>
      useFormTelemetry("enps_survey", { dirty: true }),
    );

    act(() => result.current.iniciar("score"));
    act(() => result.current.enviado());
    unmount();

    expect(eventos("form_submit_ok")).toHaveLength(1);
    expect(eventos("form_abandon")).toHaveLength(0);
  });

  it("erro de validacao registra o nome do campo, nunca o valor", () => {
    const { result } = renderHook(() =>
      useFormTelemetry("survey_creator", { dirty: true }),
    );

    act(() => result.current.iniciar("title"));
    act(() => result.current.falhou("ends_at"));

    const erro = eventos("form_submit_error");
    expect(erro).toHaveLength(1);
    expect(erro[0].dados).toMatchObject({ campo: "ends_at" });
  });

  it("desmontar sem sujeira nao gera evento algum", () => {
    const { unmount } = renderHook(() =>
      useFormTelemetry("limpo", { dirty: false }),
    );
    unmount();

    expect(eventosNaFila()).toHaveLength(0);
  });

  it("sem form_start nao ha abandono inventado", () => {
    const { unmount } = renderHook(() =>
      useFormTelemetry("intocado", { dirty: true }),
    );
    unmount();

    expect(eventos("form_abandon")).toHaveLength(0);
  });

  it("payload nunca contem valor digitado", () => {
    const { result } = renderHook(() =>
      useFormTelemetry("pulse_survey", { dirty: true }),
    );

    act(() => result.current.marcarCampo("pergunta_texto_livre"));
    act(() => result.current.falhou("pergunta_texto_livre"));

    const texto = JSON.stringify(eventosNaFila());
    expect(texto).not.toContain("joao@empresa.com");
    expect(texto).not.toContain("\"resposta\"");
    expect(texto).toContain("pergunta_texto_livre");
  });

  it("ativo=false desliga a medicao", () => {
    const { result, unmount } = renderHook(() =>
      useFormTelemetry("fechado", { dirty: true, ativo: false }),
    );

    act(() => result.current.iniciar("campo"));
    unmount();

    expect(eventosNaFila()).toHaveLength(0);
  });
});
