import { createContext, useCallback, useContext, useEffect, useMemo, useState, ReactNode, forwardRef } from "react";
import { armazenamentoSeguro } from "@/lib/armazenamentoSeguro";

type Theme = "light" | "dark";

interface ThemeContextType {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextType | null>(null);

const THEME_STORAGE_KEY = "task-gifts-theme";

export const ThemeProvider = forwardRef<HTMLDivElement, { children: ReactNode }>(
  function ThemeProvider({ children }, _ref) {
    const [theme, setThemeState] = useState<Theme>(() => {
      // Check localStorage first
      if (typeof window !== "undefined") {
        const stored = armazenamentoSeguro.getItem(THEME_STORAGE_KEY);
        if (stored === "light" || stored === "dark") {
          return stored;
        }
        // Check system preference
        if (window.matchMedia("(prefers-color-scheme: dark)").matches) {
          return "dark";
        }
      }
      return "dark"; // Default to dark for gaming theme
    });

    useEffect(() => {
      const root = window.document.documentElement;
      
      root.classList.remove("light", "dark");
      root.classList.add(theme);
      
      armazenamentoSeguro.setItem(THEME_STORAGE_KEY, theme);
    }, [theme]);

    // Listen for system theme changes
    useEffect(() => {
      const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
      
      const handleChange = (e: MediaQueryListEvent) => {
        const stored = armazenamentoSeguro.getItem(THEME_STORAGE_KEY);
        // Only auto-switch if user hasn't set a preference
        if (!stored) {
          setThemeState(e.matches ? "dark" : "light");
        }
      };

      mediaQuery.addEventListener("change", handleChange);
      return () => mediaQuery.removeEventListener("change", handleChange);
    }, []);

    const toggleTheme = useCallback(() => {
      setThemeState((prev) => (prev === "dark" ? "light" : "dark"));
    }, []);

    // Value estavel: sem o useMemo todo consumidor re-renderizava a cada render
    // do provider (etapa 117). `setThemeState` ja e estavel.
    const value = useMemo(
      () => ({ theme, setTheme: setThemeState, toggleTheme }),
      [theme, toggleTheme],
    );

    return (
      <ThemeContext.Provider value={value}>
        {children}
      </ThemeContext.Provider>
    );
  }
);

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
}
