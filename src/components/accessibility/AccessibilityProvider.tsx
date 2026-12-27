import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode, forwardRef, useMemo } from "react";
import { armazenamentoSeguro } from "@/lib/armazenamentoSeguro";

interface AccessibilitySettings {
  reducedMotion: boolean;
  highContrast: boolean;
  fontSize: "normal" | "large" | "larger";
  focusVisible: boolean;
  screenReaderMode: boolean;
  hapticsEnabled: boolean;
}

interface AccessibilityContextType {
  settings: AccessibilitySettings;
  updateSetting: <K extends keyof AccessibilitySettings>(
    key: K,
    value: AccessibilitySettings[K]
  ) => void;
  toggleSetting: (key: keyof Omit<AccessibilitySettings, "fontSize">) => void;
  resetSettings: () => void;
  announceToScreenReader: (message: string, priority?: "polite" | "assertive") => void;
}

const defaultSettings: AccessibilitySettings = {
  reducedMotion: false,
  highContrast: false,
  fontSize: "normal",
  focusVisible: true,
  screenReaderMode: false,
  hapticsEnabled: true,
};

const STORAGE_KEY = "accessibility-settings";
// Chaves que o usuario escolheu na mao: a preferencia do sistema nao as
// sobrescreve quando ela muda (antes a configuracao evaporava ao mudar o SO).
const MANUAL_KEY = "accessibility-settings-manual";

function lerEscolhasManuais(): string[] {
  try {
    const bruto = localStorage.getItem(MANUAL_KEY);
    const lista: unknown = bruto ? JSON.parse(bruto) : [];
    return Array.isArray(lista) ? lista.map(String) : [];
  } catch {
    return [];
  }
}

function foiEscolhidoNaMao(key: string): boolean {
  return lerEscolhasManuais().includes(key);
}

function marcarManual(key: string) {
  try {
    const atuais = lerEscolhasManuais();
    if (atuais.includes(key)) return;
    localStorage.setItem(MANUAL_KEY, JSON.stringify([...atuais, key]));
  } catch {
    // Ignore storage errors
  }
}

const AccessibilityContext = createContext<AccessibilityContextType | null>(null);

/**
 * Valor do contexto acessivel por quem esta ACIMA do AccessibilityProvider
 * (o MotionProvider, que envolve a arvore inteira). Fora dele devolve null.
 */
export function useAccessibilityOpcoes(): AccessibilityContextType | null {
  return useContext(AccessibilityContext);
}

export const AccessibilityProvider = forwardRef<HTMLDivElement, { children: ReactNode }>(
  function AccessibilityProvider({ children }, _ref) {
    const [settings, setSettings] = useState<AccessibilitySettings>(() => {
      try {
        const stored = localStorage.getItem(STORAGE_KEY);
        return stored ? { ...defaultSettings, ...JSON.parse(stored) } : defaultSettings;
      } catch {
        return defaultSettings;
      }
    });

    // Detect system preferences
    useEffect(() => {
      const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
      const prefersHighContrast = window.matchMedia("(prefers-contrast: more)");

      const handleMotionChange = (e: MediaQueryListEvent) => {
        if (foiEscolhidoNaMao("reducedMotion")) return;
        setSettings((prev) => ({ ...prev, reducedMotion: e.matches }));
      };

      const handleContrastChange = (e: MediaQueryListEvent) => {
        if (foiEscolhidoNaMao("highContrast")) return;
        setSettings((prev) => ({ ...prev, highContrast: e.matches }));
      };

      // Set initial values from system preferences if no stored settings
      const stored = armazenamentoSeguro.getItem(STORAGE_KEY);
      if (!stored) {
        setSettings((prev) => ({
          ...prev,
          reducedMotion: prefersReducedMotion.matches,
          highContrast: prefersHighContrast.matches,
        }));
      }

      prefersReducedMotion.addEventListener("change", handleMotionChange);
      prefersHighContrast.addEventListener("change", handleContrastChange);

      return () => {
        prefersReducedMotion.removeEventListener("change", handleMotionChange);
        prefersHighContrast.removeEventListener("change", handleContrastChange);
      };
    }, []);

    // Persist settings
    useEffect(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
      } catch {
        // Ignore storage errors
      }
    }, [settings]);

    // Apply settings to document
    useEffect(() => {
      const root = document.documentElement;

      // Reduced motion
      if (settings.reducedMotion) {
        root.classList.add("reduce-motion");
      } else {
        root.classList.remove("reduce-motion");
      }

      // High contrast
      if (settings.highContrast) {
        root.classList.add("high-contrast");
      } else {
        root.classList.remove("high-contrast");
      }

      // Font size
      root.classList.remove("font-large", "font-larger");
      if (settings.fontSize === "large") {
        root.classList.add("font-large");
      } else if (settings.fontSize === "larger") {
        root.classList.add("font-larger");
      }

      // Focus visible
      if (settings.focusVisible) {
        root.classList.add("focus-visible-enabled");
      } else {
        root.classList.remove("focus-visible-enabled");
      }

      // Screen reader mode — ativa classe que expande labels e remove efeitos decorativos.
      // `hapticsEnabled` é respeitado diretamente pelo hook useHapticFeedback,
      // não precisa de classe no document.
      if (settings.screenReaderMode) {
        root.classList.add("screen-reader-mode");
      } else {
        root.classList.remove("screen-reader-mode");
      }
    }, [settings]);

    const updateSetting = useCallback(<K extends keyof AccessibilitySettings>(
      key: K,
      value: AccessibilitySettings[K]
    ) => {
      setSettings((prev) => ({ ...prev, [key]: value }));
    }, []);

    const toggleSetting = useCallback((key: keyof Omit<AccessibilitySettings, "fontSize">) => {
      marcarManual(key);
      setSettings((prev) => ({ ...prev, [key]: !prev[key] }));
    }, []);

    const resetSettings = useCallback(() => {
      armazenamentoSeguro.removeItem(STORAGE_KEY);
      armazenamentoSeguro.removeItem(MANUAL_KEY);
      // Volta a seguir o sistema apos o restaurar.
      const semMovimento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const maisContraste = window.matchMedia("(prefers-contrast: more)").matches;
      setSettings({ ...defaultSettings, reducedMotion: semMovimento, highContrast: maisContraste });
    }, []);

    const announceToScreenReader = useCallback((message: string, priority: "polite" | "assertive" = "polite") => {
      const announcement = document.createElement("div");
      announcement.setAttribute("role", "status");
      announcement.setAttribute("aria-live", priority);
      announcement.setAttribute("aria-atomic", "true");
      announcement.className = "sr-only";
      announcement.textContent = message;
      
      document.body.appendChild(announcement);
      
      setTimeout(() => {
        document.body.removeChild(announcement);
      }, 1000);
    }, []);

    const valorDoContexto = useMemo(
      () => ({ settings, updateSetting, toggleSetting, resetSettings, announceToScreenReader }),
      [settings, updateSetting, toggleSetting, resetSettings, announceToScreenReader]
    );

    return (
      <AccessibilityContext.Provider value={valorDoContexto}>
        {children}
      </AccessibilityContext.Provider>
    );
  }
);

export function useAccessibility() {
  const context = useContext(AccessibilityContext);
  if (!context) {
    throw new Error("useAccessibility must be used within AccessibilityProvider");
  }
  return context;
}
