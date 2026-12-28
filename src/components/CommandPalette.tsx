import { useState, useEffect, useCallback, useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { rotuloDoMenu } from "@/lib/routes";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import {
  Gavel,
  Home, Target, Trophy, TrendingUp, Clock, BookOpen,
  Gamepad2, ShoppingBag, Swords, Heart, Award,
  ClipboardCheck, BarChart3, Megaphone, MessageSquare,
  User, Settings, Shield, LogOut, Search, Bell,
  Moon, Sun, Activity, Dices, Gift, Grid3X3, Flag, Gauge
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useTheme } from "@/hooks/useTheme";
import { useFuseSearch, getHighlightSegments, SEARCH_PRESETS } from "@/hooks/useFuseSearch";
import { toast } from "sonner";
import { EmptyState } from "@/components/ui/empty-state";
import { haModalAberto } from "@/lib/modalAberto";

interface CommandItemData {
  id: string;
  label: string;
  icon: React.ElementType;
  action: () => void;
  keywords?: string[];
  category: "navigation" | "actions" | "settings";
}

// Highlight component for fuzzy search results
function HighlightLabel({ 
  text, 
  indices 
}: { 
  text: string; 
  indices?: [number, number][];
}) {
  const segments = getHighlightSegments(text, indices);
  
  return (
    <>
      {segments.map((segment, i) => 
        segment.isMatch ? (
          <mark key={i} className="bg-primary/30 text-foreground rounded px-0.5">
            {segment.text}
          </mark>
        ) : (
          <span key={i}>{segment.text}</span>
        )
      )}
    </>
  );
}

export function CommandPalette() {
  // ?busca=<termo> abre o painel de comandos ja preenchido (o 404 usa para
  // transformar o link quebrado em busca).
  const [searchParams, setSearchParams] = useSearchParams();
  const termoDaUrl = searchParams.get("busca");
  const [open, setOpen] = useState(termoDaUrl !== null);
  const [searchQuery, setSearchQuery] = useState(termoDaUrl ?? "");
  const [termoDaUrlAnterior, setTermoDaUrlAnterior] = useState(termoDaUrl);
  if (termoDaUrl !== termoDaUrlAnterior) {
    setTermoDaUrlAnterior(termoDaUrl);
    if (termoDaUrl) {
      setOpen(true);
      setSearchQuery(termoDaUrl);
    }
  }
  const navigate = useNavigate();
  const { signOut } = useAuth();
  const { theme, setTheme } = useTheme();

  const handleOpenChange = useCallback((novo: boolean) => {
    setOpen(novo);
    // Fecha limpando o termo da URL: senao o Voltar reabriria o painel.
    if (!novo && termoDaUrl !== null) {
      setSearchParams((atuais) => {
        const proximos = new URLSearchParams(atuais);
        proximos.delete("busca");
        return proximos;
      }, { replace: true });
    }
  }, [termoDaUrl, setSearchParams]);

  // Toggle with keyboard shortcut
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        // Anexo A17: com um dialogo ja aberto, o atalho nao entra por cima —
        // o foco e o Esc daquele dialogo precisam continuar sendo dele.
        if (!open && haModalAberto()) return;
        e.preventDefault();
        handleOpenChange(!open);
      }
    };

    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, [handleOpenChange, open]);

  // Reset search when dialog closes (na propria renderizacao, sem efeito)
  const [estavaAberto, setEstavaAberto] = useState(open);
  if (estavaAberto !== open) {
    setEstavaAberto(open);
    if (!open && searchQuery) setSearchQuery("");
  }

  const handleNavigate = useCallback((path: string) => {
    navigate(path);
    handleOpenChange(false);
  }, [navigate, handleOpenChange]);

  const handleSignOut = useCallback(async () => {
    await signOut();
    toast.success("Até logo! 👋");
    navigate("/auth");
    handleOpenChange(false);
  }, [signOut, navigate, handleOpenChange]);

  const handleToggleTheme = useCallback(() => {
    setTheme(theme === "dark" ? "light" : "dark");
    toast.success(`Tema ${theme === "dark" ? "claro" : "escuro"} ativado`);
    handleOpenChange(false);
  }, [theme, setTheme, handleOpenChange]);

  const commands: CommandItemData[] = useMemo(() => [
    // Navigation
    { id: "home", label: rotuloDoMenu("/"), icon: Home, action: () => handleNavigate("/"), keywords: ["início", "home"], category: "navigation" },
    { id: "stats", label: rotuloDoMenu("/estatisticas"), icon: TrendingUp, action: () => handleNavigate("/estatisticas"), keywords: ["stats", "números"], category: "navigation" },
    { id: "achievements", label: rotuloDoMenu("/conquistas"), icon: Trophy, action: () => handleNavigate("/conquistas"), keywords: ["badges", "troféus"], category: "navigation" },
    { id: "goals", label: rotuloDoMenu("/goals"), icon: Target, action: () => handleNavigate("/goals"), keywords: ["objetivos", "okr"], category: "navigation" },
    { id: "engagement", label: rotuloDoMenu("/engajamento"), icon: Activity, action: () => handleNavigate("/engajamento"), keywords: ["pesquisa", "clima", "continua"], category: "navigation" },
    { id: "climate-diagnostics", label: rotuloDoMenu("/engajamento/diagnostico"), icon: Activity, action: () => handleNavigate("/engajamento/diagnostico"), keywords: ["clima", "enps", "favorabilidade", "pilares", "fatores"], category: "navigation" },
    { id: "opinion-channel", label: rotuloDoMenu("/engajamento/opinioes"), icon: Activity, action: () => handleNavigate("/engajamento/opinioes"), keywords: ["opiniao", "opinioes", "anonimo", "sugestao", "reclamacao", "elogio", "voz"], category: "navigation" },
    { id: "action-plans", label: rotuloDoMenu("/planos-acao"), icon: ClipboardCheck, action: () => handleNavigate("/planos-acao"), keywords: ["5w2h", "plano", "acao", "clima", "melhoria"], category: "navigation" },
    { id: "nr1-risks", label: rotuloDoMenu("/engajamento/nr1"), icon: Activity, action: () => handleNavigate("/engajamento/nr1"), keywords: ["nr1", "nr-1", "psicossocial", "iso 45003", "saude mental", "risco"], category: "navigation" },
    { id: "checkins", label: rotuloDoMenu("/checkins"), icon: ClipboardCheck, action: () => handleNavigate("/checkins"), keywords: ["reunião", "one on one"], category: "navigation" },
    { id: "attendance", label: rotuloDoMenu("/ponto"), icon: Clock, action: () => handleNavigate("/ponto"), keywords: ["registro", "hora"], category: "navigation" },
    { id: "trails", label: rotuloDoMenu("/trails"), icon: BookOpen, action: () => handleNavigate("/trails"), keywords: ["cursos", "learning"], category: "navigation" },
    { id: "quiz", label: rotuloDoMenu("/quiz"), icon: Gamepad2, action: () => handleNavigate("/quiz"), keywords: ["perguntas", "game"], category: "navigation" },
    { id: "mentorship", label: rotuloDoMenu("/mentoria"), icon: Heart, action: () => handleNavigate("/mentoria"), keywords: ["mentor", "coach"], category: "navigation" },
    { id: "pdi", label: rotuloDoMenu("/pdi"), icon: Target, action: () => handleNavigate("/pdi"), keywords: ["desenvolvimento", "plano individual", "template", "mentor", "check-in", "carreira"], category: "navigation" },
    { id: "leagues", label: rotuloDoMenu("/leagues"), icon: Award, action: () => handleNavigate("/leagues"), keywords: ["competição", "ranking"], category: "navigation" },
    { id: "duels", label: rotuloDoMenu("/duelos"), icon: Swords, action: () => handleNavigate("/duelos"), keywords: ["batalha", "1v1"], category: "navigation" },
    { id: "lucky-wheel", label: rotuloDoMenu("/roleta"), icon: Dices, action: () => handleNavigate("/roleta"), keywords: ["roleta", "sorte", "giro", "premio"], category: "navigation" },
    { id: "card-album", label: rotuloDoMenu("/album"), icon: Gift, action: () => handleNavigate("/album"), keywords: ["album", "cartas", "colecao", "troca", "pacote"], category: "navigation" },
    { id: "scratch-card", label: rotuloDoMenu("/raspadinha"), icon: Gift, action: () => handleNavigate("/raspadinha"), keywords: ["raspadinha", "sorte", "premio", "surpresa"], category: "navigation" },
    { id: "lightning-quiz", label: rotuloDoMenu("/relampago"), icon: Gamepad2, action: () => handleNavigate("/relampago"), keywords: ["relampago", "verdadeiro", "falso", "quiz", "rapido"], category: "navigation" },
    { id: "bingo", label: rotuloDoMenu("/bingo"), icon: Grid3X3, action: () => handleNavigate("/bingo"), keywords: ["bingo", "cartela", "missoes", "linhas"], category: "navigation" },
    { id: "tabuleiro", label: rotuloDoMenu("/tabuleiro"), icon: Dices, action: () => handleNavigate("/tabuleiro"), keywords: ["tabuleiro", "trilha", "casas", "dado", "board", "desafio"], category: "navigation" },
    { id: "torneios", label: rotuloDoMenu("/torneios"), icon: Swords, action: () => handleNavigate("/torneios"), keywords: ["torneio", "mata-mata", "chave", "bracket", "final"], category: "navigation" },
    { id: "leilao", label: rotuloDoMenu("/leilao"), icon: Gavel, action: () => handleNavigate("/leilao"), keywords: ["leilao", "lance", "moedas", "raro", "loja"], category: "navigation" },
    { id: "guerra-departamentos", label: rotuloDoMenu("/guerra-departamentos"), icon: Flag, action: () => handleNavigate("/guerra-departamentos"), keywords: ["guerra", "departamento", "area", "time", "ranking"], category: "navigation" },
    { id: "surveys", label: rotuloDoMenu("/surveys"), icon: BarChart3, action: () => handleNavigate("/surveys"), keywords: ["pesquisa", "opinião"], category: "navigation" },
    { id: "clima", label: rotuloDoMenu("/clima"), icon: Gauge, action: () => handleNavigate("/clima"), keywords: ["clima", "pesquisa", "enps", "engajamento", "rh"], category: "navigation" },
    { id: "feedback", label: rotuloDoMenu("/feedback"), icon: MessageSquare, action: () => handleNavigate("/feedback"), keywords: ["avaliação", "review"], category: "navigation" },
    { id: "announcements", label: rotuloDoMenu("/announcements"), icon: Megaphone, action: () => handleNavigate("/announcements"), keywords: ["comunicados", "news"], category: "navigation" },
    { id: "shop", label: rotuloDoMenu("/loja"), icon: ShoppingBag, action: () => handleNavigate("/loja"), keywords: ["comprar", "rewards", "coins"], category: "navigation" },
    
    // Actions
    { id: "search", label: "Buscar...", icon: Search, action: () => { setOpen(false); document.querySelector<HTMLButtonElement>('[data-search-trigger]')?.click(); }, keywords: ["pesquisar", "find"], category: "actions" },
    { id: "notifications", label: "Notificações", icon: Bell, action: () => { setOpen(false); document.querySelector<HTMLButtonElement>('[data-notifications-trigger]')?.click(); }, keywords: ["alertas", "mensagens"], category: "actions" },
    
    // Settings
    { id: "profile", label: rotuloDoMenu("/profile"), icon: User, action: () => handleNavigate("/profile"), keywords: ["conta", "avatar"], category: "settings" },
    { id: "settings", label: rotuloDoMenu("/profile"), icon: Settings, action: () => handleNavigate("/profile"), keywords: ["preferências", "config"], category: "settings" },
    { id: "security", label: "Segurança", icon: Shield, action: () => handleNavigate("/security"), keywords: ["senha", "2fa"], category: "settings" },
    { id: "theme", label: `Tema ${theme === "dark" ? "Claro" : "Escuro"}`, icon: theme === "dark" ? Sun : Moon, action: handleToggleTheme, keywords: ["dark", "light", "modo"], category: "settings" },
    { id: "logout", label: "Sair", icon: LogOut, action: handleSignOut, keywords: ["logout", "desconectar"], category: "settings" },
  ], [handleNavigate, handleSignOut, handleToggleTheme, theme]);

  // Fuzzy search with Fuse.js
  const searchResults = useFuseSearch(
    commands,
    ['label', 'keywords'],
    searchQuery,
    { ...SEARCH_PRESETS.commands, limit: 20 }
  );

  // Group results by category
  const groupedResults = useMemo(() => {
    const navigation: typeof searchResults = [];
    const actions: typeof searchResults = [];
    const settings: typeof searchResults = [];

    searchResults.forEach(result => {
      switch (result.item.category) {
        case "navigation":
          navigation.push(result);
          break;
        case "actions":
          actions.push(result);
          break;
        case "settings":
          settings.push(result);
          break;
      }
    });

    return { navigation, actions, settings };
  }, [searchResults]);

  return (
    <CommandDialog
      label="Comandos e navegacao"
      description="Digite um comando ou o nome de uma tela. Use as setas para escolher e Enter para abrir."
      open={open}
      onOpenChange={handleOpenChange}
    >
      <CommandInput 
        placeholder="Digite um comando ou busque..." 
        value={searchQuery}
        onValueChange={setSearchQuery}
      />
      <CommandList>
        <CommandEmpty>
          <EmptyState
            compact
            variant="no-results"
            icon={Search}
            title="Nenhum resultado para essa busca"
            description="Tente outra palavra: nome de tela, missão, pessoa ou ação."
          />
        </CommandEmpty>
        
        {groupedResults.navigation.length > 0 && (
          <CommandGroup heading="Navegação">
            {groupedResults.navigation.map((result) => {
              const command = result.item;
              const labelMatch = result.matches?.find(m => m.key === 'label');
              return (
                <CommandItem
                  key={command.id}
                  onSelect={command.action}
                >
                  <command.icon className="mr-2 h-4 w-4" />
                  <HighlightLabel text={command.label} indices={labelMatch?.indices} />
                </CommandItem>
              );
            })}
          </CommandGroup>
        )}
        
        {groupedResults.navigation.length > 0 && groupedResults.actions.length > 0 && (
          <CommandSeparator />
        )}
        
        {groupedResults.actions.length > 0 && (
          <CommandGroup heading="Ações rápidas">
            {groupedResults.actions.map((result) => {
              const command = result.item;
              const labelMatch = result.matches?.find(m => m.key === 'label');
              return (
                <CommandItem
                  key={command.id}
                  onSelect={command.action}
                >
                  <command.icon className="mr-2 h-4 w-4" />
                  <HighlightLabel text={command.label} indices={labelMatch?.indices} />
                </CommandItem>
              );
            })}
          </CommandGroup>
        )}
        
        {(groupedResults.navigation.length > 0 || groupedResults.actions.length > 0) && groupedResults.settings.length > 0 && (
          <CommandSeparator />
        )}
        
        {groupedResults.settings.length > 0 && (
          <CommandGroup heading="Configurações">
            {groupedResults.settings.map((result) => {
              const command = result.item;
              const labelMatch = result.matches?.find(m => m.key === 'label');
              return (
                <CommandItem
                  key={command.id}
                  onSelect={command.action}
                >
                  <command.icon className="mr-2 h-4 w-4" />
                  <HighlightLabel text={command.label} indices={labelMatch?.indices} />
                </CommandItem>
              );
            })}
          </CommandGroup>
        )}
      </CommandList>
      
      <div className="border-t border-border px-3 py-2 text-xs text-muted-foreground flex items-center justify-between">
        <div className="flex items-center gap-2">
          <kbd className="px-1.5 py-0.5 bg-muted rounded text-caption font-mono">↵</kbd>
          <span>selecionar</span>
        </div>
        <div className="flex items-center gap-2">
          <kbd className="px-1.5 py-0.5 bg-muted rounded text-caption font-mono">↑↓</kbd>
          <span>navegar</span>
        </div>
        <div className="flex items-center gap-2">
          <kbd className="px-1.5 py-0.5 bg-muted rounded text-caption font-mono">esc</kbd>
          <span>fechar</span>
        </div>
      </div>
    </CommandDialog>
  );
}
