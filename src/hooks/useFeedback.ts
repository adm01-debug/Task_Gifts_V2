import { useCallback } from "react";
import { useSoundSettings } from "@/contexts/SoundSettingsContext";

/** `sound_settings` do perfil (ligado/desligado + volume). Fora do provider, vale ligado. */
const useAjusteDeSom = (): { enabled: boolean; volume: number } => {
  try {
    return useSoundSettings().settings;
  } catch {
    // Telas isoladas (toasts, testes, erro fora dos Providers) não têm o contexto.
    return { enabled: true, volume: 0.7 };
  }
};

export const useSoundFeedback = () => {
  const { enabled, volume } = useAjusteDeSom();
  const playSound = useCallback((type: "success" | "click" | "error" | "achievement") => {
    // In a real app, these would be small encoded audio files or URL references
    // For now, we use the Web Audio API to synthesize feedback sounds
    type WebkitWindow = Window & { webkitAudioContext?: typeof AudioContext };
    const w = window as WebkitWindow;
    // Respeita "Sons" desligado no perfil (WCAG 1.4.2: quem desligou não ouve nada).
    if (!enabled || volume <= 0) return;
    if (typeof window !== "undefined" && (window.AudioContext || w.webkitAudioContext)) {
      try {
        const AudioContextClass = window.AudioContext || w.webkitAudioContext!;
        const ctx = new AudioContextClass();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.connect(gain);
        gain.connect(ctx.destination);

        const now = ctx.currentTime;

        switch (type) {
          case "click":
            osc.type = "sine";
            osc.frequency.setValueAtTime(800, now);
            osc.frequency.exponentialRampToValueAtTime(100, now + 0.1);
            gain.gain.setValueAtTime(0.1 * volume, now);
            gain.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
            osc.start(now);
            osc.stop(now + 0.1);
            break;
          case "success":
            osc.type = "sine";
            osc.frequency.setValueAtTime(400, now);
            osc.frequency.exponentialRampToValueAtTime(800, now + 0.2);
            gain.gain.setValueAtTime(0.1 * volume, now);
            gain.gain.exponentialRampToValueAtTime(0.01, now + 0.2);
            osc.start(now);
            osc.stop(now + 0.2);
            break;
          case "error":
            osc.type = "square";
            osc.frequency.setValueAtTime(150, now);
            osc.frequency.setValueAtTime(100, now + 0.1);
            gain.gain.setValueAtTime(0.1 * volume, now);
            gain.gain.exponentialRampToValueAtTime(0.01, now + 0.2);
            osc.start(now);
            osc.stop(now + 0.2);
            break;
          case "achievement":
            // Complex sound for achievements
            [600, 800, 1000].forEach((freq, i) => {
              const o = ctx.createOscillator();
              const g = ctx.createGain();
              o.connect(g);
              g.connect(ctx.destination);
              o.frequency.setValueAtTime(freq, now + i * 0.1);
              g.gain.setValueAtTime(0.05 * volume, now + i * 0.1);
              g.gain.exponentialRampToValueAtTime(0.01, now + i * 0.1 + 0.2);
              o.start(now + i * 0.1);
              o.stop(now + i * 0.1 + 0.2);
            });
            break;
        }
      } catch (e) {
        // Silent fail if AudioContext is blocked
      }
    }
  }, [enabled, volume]);

  return { playSound };
};
