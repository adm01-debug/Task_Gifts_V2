import { useEffect, useCallback, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSmartBack } from "@/hooks/useNavigationHelpers";
import { routeManifest } from "@/lib/routes";
import { rotaLiberadaPara, type PapeisDoUsuario } from "@/components/sidebar/menus";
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
  /** Rota do manifesto: define o papel minimo (Anexo A18). */
  rota?: string;
}

/** Sem papeis informados, so' atalhos que qualquer pessoa pode usar. */
const SEM_PAPEIS: PapeisDoUsuario = { isAdmin: false, isManager: false };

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
export function useKeyboardShortcuts(papeis: PapeisDoUsuario = SEM_PAPEIS) {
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
  // Anexo A18: o atalho so' existe para quem pode abrir a rota. Antes o G + Q
  // oferecia "Ir para quests" a quem nao e gestor e o destino era Acesso Negado.
  const navegacaoPermitida = [
    { key: "h", description: "Ir para home", action: () => navigate("/"), rota: "/" },
    { key: "q", description: "Ir para missões", action: () => navigate("/quest-builder"), rota: "/quest-builder" },
    { key: "t", description: "Ir para trilhas", action: () => navigate("/trails"), rota: "/trails" },
    { key: "p", description: "Ir para perfil", action: () => navigate("/profile"), rota: "/profile" },
    { key: "l", description: "Ir para loja", action: () => navigate("/loja"), rota: "/loja" },
    { key: "d", description: "Ir para duelos", action: () => navigate("/duelos"), rota: "/duelos" },
    { key: "f", description: "Ir para feed", action: () => navigate("/feed"), rota: "/feed" },
    { key: "c", description: "Ir para conquistas", action: () => navigate("/conquistas"), rota: "/conquistas" },
    { key: "m", description: "Ir para mentoria", action: () => navigate("/mentoria"), rota: "/mentoria" },
    { key: "z", description: "Ir para quiz", action: () => navigate("/quiz"), rota: "/quiz" },
    { key: "e", description: "Ir para estatísticas", action: () => navigate("/estatisticas"), rota: "/estatisticas" },
    { key: "a", description: "Ir para ponto", action: () => navigate("/ponto"), rota: "/ponto" },
    { key: "b", description: "Voltar", action: goBack },
  ].filter((atalho) => !atalho.rota || rotaLiberadaPara(routeManifest[atalho.rota]?.minRole, papeis));

  const navigationShortcuts: KeyboardShortcut[] = navegacaoPermitida;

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

    // Anexo A18: Esc cancela o modo "G" antes de qualquer guarda de campo ou
    // overlay. Esc nunca digita texto; com a guarda na frente, o modo ficava
    // armado 4 s e a proxima letra digitada pulava de tela sem querer.
    if (event.key === "Escape") {
      if (gPressed) {
        setGPressed(false);
        if (gPressedTimeout) {
          clearTimeout(gPressedTimeout);
          setGPressedTimeout(null);
        }
      }
      if (showHelp) {
        event.preventDefault();
        setShowHelp(false);
      }
      return;
    }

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
