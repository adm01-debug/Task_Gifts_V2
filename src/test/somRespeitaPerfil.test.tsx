import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook } from "@testing-library/react";
import { SoundSettingsProvider } from "@/contexts/SoundSettingsContext";
import { useSoundFeedback } from "@/hooks/useFeedback";

/**
 * Etapa 74: som com significado real e respeitando o perfil.
 * Quem desligou "Sons" em perfil > Sons não ouve nada, nem com volume zerado.
 */
const audio = { criados: 0 };

class AudioContextFalso {
  currentTime = 0;
  destination = {};
  constructor() {
    audio.criados += 1;
  }
  createOscillator() {
    return {
      type: "sine",
      frequency: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
      connect: vi.fn(),
      start: vi.fn(),
      stop: vi.fn(),
    };
  }
  createGain() {
    return {
      gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
      connect: vi.fn(),
    };
  }
}

describe("sons do app respeitam a configuração do perfil (etapa 74)", () => {
  beforeEach(() => {
    audio.criados = 0;
    localStorage.clear();
    Object.defineProperty(window, "AudioContext", { writable: true, configurable: true, value: AudioContextFalso });
  });

  it("com sons desligados no perfil, nenhum áudio é criado", () => {
    localStorage.setItem("sound_settings", JSON.stringify({ enabled: false, volume: 0.7 }));
    const { result } = renderHook(() => useSoundFeedback(), { wrapper: SoundSettingsProvider });
    result.current.playSound("success");
    expect(audio.criados).toBe(0);
  });

  it("com volume zerado, também não toca", () => {
    localStorage.setItem("sound_settings", JSON.stringify({ enabled: true, volume: 0 }));
    const { result } = renderHook(() => useSoundFeedback(), { wrapper: SoundSettingsProvider });
    result.current.playSound("click");
    expect(audio.criados).toBe(0);
  });

  it("com sons ligados, toca normalmente", () => {
    const { result } = renderHook(() => useSoundFeedback(), { wrapper: SoundSettingsProvider });
    result.current.playSound("click");
    expect(audio.criados).toBe(1);
  });

  it("fora do provedor (toast, erro de boot) não quebra: assume ligado", () => {
    const { result } = renderHook(() => useSoundFeedback());
    expect(() => result.current.playSound("click")).not.toThrow();
    expect(audio.criados).toBe(1);
  });
});
