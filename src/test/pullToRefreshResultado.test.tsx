import { describe, it, expect, vi } from "vitest";
import { renderHook, act as actDom } from "@testing-library/react";
import { act } from "react";
import { useAtualizacao } from "@/components/mobile/useAtualizacao";

const haptico = vi.hoisted(() => ({ trigger: vi.fn() }));
vi.mock("@/hooks/useHaptics", () => ({
  useHapticFeedback: () => haptico,
  triggerHaptic: haptico.trigger,
}));
vi.mock("@/components/accessibility", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/components/accessibility")>();
  return { ...real, useAccessibility: () => ({ settings: { reducedMotion: false } }) };
});


/**
 * Etapa 57: puxar para atualizar e falhar mostrava nada. Agora a falha fica
 * visível com "Tentar de novo" e o sucesso confirma "Atualizado agora".
 */
// jsdom não implementa TouchEvent (o React descarta os montados à mão), então o
// gesto é coberto pela regra em si: o hook de atualização que ele aciona.
const montarHook = (onRefresh: () => Promise<void> | void) => {
  const setPullDistance = vi.fn();
  const { result } = renderHook(() =>
    useAtualizacao({ onRefresh, setPullDistance, haptic: haptico, threshold: 60 }),
  );
  return { result, setPullDistance };
};

describe("PullToRefresh mostra o resultado (etapa 57)", () => {
  it("falha na atualização aparece com opção de tentar de novo", async () => {
    const onRefresh = vi.fn().mockRejectedValue(new Error("Sem conexão"));
    const { result } = montarHook(onRefresh);

    await act(async () => {
      await result.current.atualizar();
    });

    expect(onRefresh).toHaveBeenCalled();
    expect(result.current.estado).toBe("falha");
    expect(haptico.trigger).toHaveBeenCalledWith("error");
    expect(haptico.trigger).toHaveBeenCalledWith("light");
  });

  it("sucesso confirma que a página foi atualizada", async () => {
    const onRefresh = vi.fn().mockResolvedValue(undefined);
    const { result } = montarHook(onRefresh);

    await act(async () => {
      await result.current.atualizar();
    });

    expect(result.current.estado).toBe("sucesso");
    expect(haptico.trigger).toHaveBeenCalledWith("success");
  });

  it("o indicador de confirmação some sozinho depois de um instante", async () => {
    vi.useFakeTimers();
    const onRefresh = vi.fn().mockResolvedValue(undefined);
    const { result } = montarHook(onRefresh);

    await act(async () => {
      await result.current.atualizar();
    });
    expect(result.current.estado).toBe("sucesso");

    await act(async () => {
      vi.advanceTimersByTime(900);
    });
    expect(result.current.estado).toBe("idle");
    vi.useRealTimers();
  });

  it("tentar de novo depois da falha volta a chamar a atualização", async () => {
    const onRefresh = vi.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(undefined);
    const { result } = montarHook(onRefresh);

    await act(async () => {
      await result.current.atualizar();
    });
    expect(result.current.estado).toBe("falha");

    await act(async () => {
      await result.current.atualizar();
    });
    expect(onRefresh).toHaveBeenCalledTimes(2);
    expect(result.current.estado).toBe("sucesso");
  });
});

describe("PullToRefresh gira o indicador enquanto busca (regressao)", () => {
  it("fica atualizando durante a busca e para quando ela termina", async () => {
    let resolver: () => void = () => {};
    const onRefresh = vi.fn(() => new Promise<void>((r) => { resolver = r; }));
    const { result } = montarHook(onRefresh);

    expect(result.current.atualizando).toBe(false);

    let pendente: Promise<void>;
    await act(async () => {
      pendente = result.current.atualizar();
      await Promise.resolve();
    });
    expect(result.current.atualizando).toBe(true);

    await act(async () => {
      resolver();
      await pendente;
    });
    expect(result.current.atualizando).toBe(false);
    expect(result.current.estado).toBe("sucesso");
  });

  it("para o indicador tambem quando a busca falha", async () => {
    let rejeitar: (e: Error) => void = () => {};
    const onRefresh = vi.fn(() => new Promise<void>((_, rej) => { rejeitar = rej; }));
    const { result } = montarHook(onRefresh);

    let pendente: Promise<void>;
    await act(async () => {
      pendente = result.current.atualizar();
      await Promise.resolve();
    });
    expect(result.current.atualizando).toBe(true);

    await act(async () => {
      rejeitar(new Error("offline"));
      await pendente;
    });
    expect(result.current.atualizando).toBe(false);
    expect(result.current.estado).toBe("falha");
  });
});
