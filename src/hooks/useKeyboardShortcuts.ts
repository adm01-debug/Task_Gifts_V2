import { useEffect, useCallback, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSmartBack } from "@/hooks/useNavigationHelpers";
import {
  aoMudarPreferenciaDeApoio,
  lerPreferenciaDeApoio,
  salvarPreferenciaDeApoio,
} from "@/lib/gestosDoApp";

interface KeyboardShortcut {
  key: string;
  description: string;
  action: () => void;
  requiresModifier?: boolean;
}

interface ShortcutGroup {
  label: string;
  shortcuts: KeyboardShortcut[];
}

/** Quanto tempo o "G" fica armado esperando a segunda tecla. */
export const JANELA_DO_G_MS = 4000;

/**
 * Campo ou widget que ja usa as letras: digitar "g" ali e texto, nao atalho.
 * SELECT (lista nativa), editores ricos e o CommandInput entram aqui.
 */
const SELETOR_DE_DIGITACAO = [
  "input",
  "textarea",
  "select",
  "[contenteditable]:not([contenteditable='false'])",
  "[role='textbox']",
  "[role='combobox']",
  "[role='searchbox']",
  "[role='slider']",
].join(", ");

/** Overlays que nao se declaram dialog: sheet, popover, menu, dropdown. */
const OVERLAYS_NAO_ARIA = [
  "[data-radix-popper-content-wrapper]",
  "[role='menu']",
  "[role='menubar']",
  "[role='listbox']",
  "[role='tooltip']",
  "[data-state='open'][data-side]",
  "[cmdk-root]",
].join(", ");

/**
 * Hook for keyboard shortcuts
 * Power users can navigate quickly using keyboard combinations
 *
 * Atalhos de tecla unica exigem poder desligar (WCAG 2.1.4): quem usa ditado
 * por voz dispara letras soltas sem querer. O estado vive em localStorage via
 * `gestosDoApp` e o painel de Acessibilidade alterna.
 */
export function useKeyboardShortcuts() {
  const navigate = useNavigate();
  const { goBack } = useSmartBack();
  const [isEnabled, setIsEnabledState] = useState(() => lerPreferenciaDeApoio("atalhosDeTeclado"));
  const [showHelp, setShowHelp] = useState(false);

  const setIsEnabled = useCallback((valor: boolean) => {
    setIsEnabledState(valor);
    salvarPreferenciaDeApoio("atalhosDeTeclado", valor);
  }, []);

  useEffect(() => {
    setIsEnabledState(lerPreferenciaDeApoio("atalhosDeTeclado"));
    return aoMudarPreferenciaDeApoio("atalhosDeTeclado", setIsEnabledState);
  }, []);

  // Navigation shortcuts (G + key)
  const navigationShortcuts: KeyboardShortcut[] = [
    { key: "h", description: "Ir para home", action: () => navigate("/") },
    { key: "q", description: "Ir para quests", action: () => navigate("/quest-builder") },
    { key: "t", description: "Ir para trilhas", action: () => navigate("/trails") },
    { key: "p", description: "Ir para perfil", action: () => navigate("/profile") },
    { key: "l", description: "Ir para loja", action: () => navigate("/loja") },
    { key: "d", description: "Ir para duelos", action: () => navigate("/duelos") },
    { key: "f", description: "Ir para feed", action: () => navigate("/feed") },
    { key: "c", description: "Ir para conquistas", action: () => navigate("/conquistas") },
    { key: "m", description: "Ir para mentoria", action: () => navigate("/mentoria") },
    { key: "z", description: "Ir para quiz", action: () => navigate("/quiz") },
    { key: "e", description: "Ir para estatísticas", action: () => navigate("/estatisticas") },
    { key: "a", description: "Ir para ponto", action: () => navigate("/ponto") },
    { key: "b", description: "Voltar", action: goBack },
  ];

  // Action shortcuts (single key or with modifier)
  const actionShortcuts: KeyboardShortcut[] = [
    { 
      key: "?", 
      description: "Mostrar atalhos", 
      action: () => setShowHelp(prev => !prev) 
    },
    {
      key: "Escape",
      // Na pagina, sem painel aberto, o Esc nao navega: voltar de surpresa
      // poderia descartar formulario. Quem volta e o G + B ou Alt + Seta esquerda.
      description: "Fechar painel aberto",
      action: () => setShowHelp(false),
    },
  ];

  const shortcutGroups: ShortcutGroup[] = [
    { label: "Navegação (G + tecla)", shortcuts: navigationShortcuts },
    { label: "Ações", shortcuts: actionShortcuts },
  ];

  // Track if 'G' was pressed for navigation mode
  const [gPressed, setGPressed] = useState(false);
  const [gPressedTimeout, setGPressedTimeout] = useState<NodeJS.Timeout | null>(null);

  const handleKeyDown = useCallback((event: KeyboardEvent) => {
    // Ctrl+G e "buscar proximo" no navegador; Alt/Cmd + letra e atalho do
    // sistema. Nada disso e modo de navegacao do app.
    if (event.ctrlKey || event.metaKey || event.altKey) return;

    // Don't trigger shortcuts when typing in inputs
    const target = event.target as HTMLElement | null;
    if (!target || !isEnabled) return;
    if (target.closest(SELETOR_DE_DIGITACAO)) return;
    // Dialogo aberto (ajuda, resgate, sheet): as letras pertencem a ele.
    if (target.closest("[role='dialog'], [role='alertdialog']")) return;
    // Overlay fora do padrao ARIA (sheet, popover, menu, painel de comandos,
    // dropdown): as letras tambem pertencem a ele — sem isto, o "G" digitado
    // numa lista aberta trocava a tela por tras.
    if (target.closest(OVERLAYS_NAO_ARIA)) return;

    const key = event.key.toLowerCase();

    // Handle help shortcut
    if (event.key === "?") {
      event.preventDefault();
      setShowHelp(prev => !prev);
      return;
    }

    // Handle Escape: so fecha o que estiver aberto (navegar fica no G + B)
    if (event.key === "Escape") {
      if (showHelp) {
        event.preventDefault();
        setShowHelp(false);
      }
      setGPressed(false);
      return;
    }

    // Handle G press for navigation mode
    if (key === "g" && !gPressed) {
      setGPressed(true);
      // Clear previous timeout if exists
      if (gPressedTimeout) {
        clearTimeout(gPressedTimeout);
      }
      // Janela maior: 1,5 s e curto para quem tem limitacao motora
      const timeout = setTimeout(() => {
        setGPressed(false);
      }, JANELA_DO_G_MS);
      setGPressedTimeout(timeout);
      return;
    }

    // Handle navigation shortcuts (G + key)
    if (gPressed) {
      const shortcut = navigationShortcuts.find(s => s.key === key);
      if (shortcut) {
        event.preventDefault();
        shortcut.action();
        // O anuncio da rota fica com o #route-announcer do PageTransition.
        setGPressed(false);
        if (gPressedTimeout) {
          clearTimeout(gPressedTimeout);
        }
      }
    }
  }, [gPressed, gPressedTimeout, isEnabled, navigate, navigationShortcuts, showHelp]);

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      if (gPressedTimeout) {
        clearTimeout(gPressedTimeout);
      }
    };
  }, [handleKeyDown, gPressedTimeout]);

  return {
    isEnabled,
    setIsEnabled,
    showHelp,
    setShowHelp,
    shortcutGroups,
    gPressed,
  };
}
