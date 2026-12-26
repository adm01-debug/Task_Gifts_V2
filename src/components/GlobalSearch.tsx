import { useState, useEffect, useCallback, useMemo, cloneElement, isValidElement, type MouseEvent as ReactMouseEvent } from "react";
import { rotuloDoMenu } from "@/lib/routes";
import { useViewTransition } from "@/hooks/useViewTransition";
import { motion } from "framer-motion";
import { Search, Filter, Command } from "lucide-react";
import {
  CommandDialog,
  CommandInput,
} from "@/components/ui/command";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { usePublishedTrails } from "@/hooks/useTrails";
import { useQuests } from "@/hooks/useQuests";
import { useProfiles } from "@/hooks/useProfiles";
import { useDepartments } from "@/hooks/useDepartments";
import { useDebounce } from "@/hooks/useDebounce";
import { useFuseSearch, SEARCH_PRESETS } from "@/hooks/useFuseSearch";
import { cn } from "@/lib/utils";
import { SearchFilters, type CategoryFilter, type DifficultyFilter } from "@/components/search/SearchFilters";
import { SearchResultsList } from "@/components/search/SearchResultsList";
import {
  getRecentSearches, saveRecentSearch, getSearchScope, saveSearchScope, departamentoParaUrl, removeRecentSearch, clearRecentSearches, saveSearchTerm,
  type RecentSearch,
} from "@/components/search/searchUtils";
import { useAuth } from "@/hooks/useAuth";
import { useRBAC } from "@/hooks/useRBAC";
import { useHistoryModal } from "@/hooks/useHistoryModal";
import { useShopRewards } from "@/hooks/useShop";
import { lerEscopo, destinosVisiveis, acoesVisiveis } from "@/components/search/destinosDaBusca";

interface GlobalSearchProps {
  trigger?: React.ReactNode;
}

// Rotas que o historico de busca gravou antes da etapa 57 (rotas em ingles).
const ROTAS_LEGADAS: Record<string, string> = { "/shop": "/loja", "/achievements": "/conquistas" };

export function GlobalSearch({ trigger }: GlobalSearchProps) {
  const [open, setOpen] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const { user } = useAuth();
  const userId = user?.id;
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("all");
  // Anexo A20: o escopo escolhido antes continua valendo quando a busca reabre.
  const [difficultyFilter, setDifficultyFilter] = useState<DifficultyFilter>(
    () => getSearchScope(userId).difficultyFilter as DifficultyFilter,
  );
  const [selectedDepartments, setSelectedDepartments] = useState<string[]>(
    () => getSearchScope(userId).selectedDepartments,
  );
  const [recentSearches, setRecentSearches] = useState<RecentSearch[]>([]);

  const debouncedSearchQuery = useDebounce(searchQuery, 300);
  // Troca de tela pela busca usa a View Transitions API (fallback: navegacao normal).
  const navigate = useViewTransition();
  // Etapa 180: o Voltar do celular fecha a busca em vez de sair da pagina.
  const historicoDaBusca = useHistoryModal(open, () => setOpen(false), { id: "busca-global" });
  /** Fecha a busca sem empilhar: clicar num resultado navega, nao "volta". */
  const fecharBusca = useCallback(() => {
    historicoDaBusca.descartarEntrada();
    setOpen(false);
  }, [historicoDaBusca]);
  // Etapa 172: nada de 4 consultas ao montar. A busca so' carrega ao abrir.
  const { data: trails, isLoading: carregandoTrilhas, isError: erroTrilhas, refetch: refazerTrilhas } =
    usePublishedTrails({ enabled: open });
  const { data: quests } = useQuests(undefined, { enabled: open });
  const { data: profiles, isLoading: carregandoPerfis, isError: erroPerfis, refetch: refazerPerfis } =
    useProfiles({ enabled: open });
  const { data: departments } = useDepartments({ enabled: open });
  // Etapa 173: telas e acoes respeitam o mesmo papel do menu lateral.
  const { isAdmin, isManager, hasAnyRole } = useRBAC();
  // Etapa 179: /manager exige papel manager; sem ele o grupo "Quests" nao pode
  // aparecer, senao o clique termina na tela de Acesso Negado.
  const podeGerirQuests = hasAnyRole(["manager", "admin"]);
  const papeis = useMemo(() => ({ isAdmin, isManager }), [isAdmin, isManager]);
  const destinos = useMemo(() => destinosVisiveis(papeis), [papeis]);
  const acoes = useMemo(() => acoesVisiveis(papeis), [papeis]);
  const { data: rewards } = useShopRewards({ enabled: open });

  const hasActiveFilters = categoryFilter !== "all" || difficultyFilter !== "all" || selectedDepartments.length > 0;

  const clearFilters = useCallback(() => {
    setCategoryFilter("all");
    setDifficultyFilter("all");
    setSelectedDepartments([]);
  }, []);

  useEffect(() => { if (open) setRecentSearches(getRecentSearches(userId)); }, [open, userId]);
  useEffect(() => {
    saveSearchScope({ selectedDepartments, difficultyFilter }, userId);
  }, [selectedDepartments, difficultyFilter, userId]);
  useEffect(() => { if (!open) { setShowFilters(false); setSearchQuery(""); } }, [open]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      // Ctrl/Cmd+K tem um unico dono (CommandPalette, global). Antes os dois
      // dialogs abriam juntos na Home.
      if (!open) return;
      if (e.key === "f" && !e.metaKey && !e.ctrlKey && !e.altKey && document.activeElement?.tagName !== "INPUT") { e.preventDefault(); setShowFilters(prev => !prev); }
      if (e.key === "Escape" && hasActiveFilters) { e.preventDefault(); e.stopPropagation(); clearFilters(); }
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, [open, showFilters, hasActiveFilters, clearFilters]);

  const handleSelect = useCallback((type: string, id: string, label: string, icon: string) => {
    saveSearchTerm(debouncedSearchQuery, userId);
    setRecentSearches(saveRecentSearch({ id, type: type as RecentSearch["type"], label, icon }, userId));
    fecharBusca();
    switch (type) {
      case "trail": navigate(`/trails/${id}`); break;
      // O painel de gestao so' filtra por ?quest= se o filtro ler a URL; a
      // quest escolhida abre destacada na lista de quests criadas. Colaborador
      // nao tem o que ver em /manager (ProtectedRoute requiredRole=manager).
      case "quest":
        if (podeGerirQuests) navigate(`/manager?quest=${encodeURIComponent(id)}`);
        break;
      // Antes ia sempre para o PROPRIO perfil, ignorando quem foi escolhido.
      case "user": navigate(`/profile?user=${encodeURIComponent(id)}`); break;
    }
  }, [navigate, debouncedSearchQuery, userId, podeGerirQuests, fecharBusca]);

  // Anexo A20: ao abrir a lista de trilhas pela busca, o filtro de departamento
  // escolhido vai junto (?dep=), que e' o que a lista ja le da URL.
  const rotaDasTrilhas = useMemo(() => {
    const dep = departamentoParaUrl(selectedDepartments);
    return dep ? `/trails?dep=${encodeURIComponent(dep)}` : "/trails";
  }, [selectedDepartments]);

  const quickActions = useMemo(() => [
    { id: "dashboard", label: rotuloDoMenu("/"), icon: "ðŸ ", route: "/" },
    { id: "trails", label: rotuloDoMenu("/trails"), icon: "ðŸ“š", route: rotaDasTrilhas },
    { id: "quiz", label: rotuloDoMenu("/quiz"), icon: "ðŸŽ¯", route: "/quiz" },
    { id: "shop", label: rotuloDoMenu("/loja"), icon: "ðŸ›ï¸", route: "/loja" },
    { id: "achievements", label: rotuloDoMenu("/conquistas"), icon: "ðŸ†", route: "/conquistas" },
    { id: "profile", label: rotuloDoMenu("/profile"), icon: "ðŸ‘¤", route: "/profile" },
  ], [rotaDasTrilhas]);

  const handleRecentSelect = useCallback((recent: RecentSearch) => {
    setRecentSearches(saveRecentSearch({ id: recent.id, type: recent.type, label: recent.label, icon: recent.icon }, userId));
    fecharBusca();
    const actionRoutes = Object.fromEntries(quickActions.map((a) => [a.id, a.route]));
    switch (recent.type) {
      case "trail": navigate(`/trails/${recent.id}`); break;
      case "quest":
        if (podeGerirQuests) navigate(`/manager?quest=${encodeURIComponent(recent.id)}`);
        break;
      case "user": navigate(`/profile?user=${encodeURIComponent(recent.id)}`); break;
      // Etapa 57: atalhos antigos usavam /shop e /achievements, e handleTela
      // grava a propria rota como id ("/loja"), que nunca esta em actionRoutes.
      case "action": {
        const destino =
          actionRoutes[recent.id] ?? ROTAS_LEGADAS[recent.id] ?? (recent.id.startsWith("/") ? recent.id : "");
        if (destino) navigate(destino);
        break;
      }
    }
  }, [navigate, quickActions, userId, podeGerirQuests, fecharBusca]);

  const handleRemoveRecent = useCallback((e: React.MouseEvent, id: string, type: string) => {
    e.stopPropagation();
    setRecentSearches(removeRecentSearch(id, type, userId));
  }, [userId]);

  const handleClearAllRecent = useCallback(() => { setRecentSearches(clearRecentSearches(userId)); }, [userId]);

  const toggleDepartment = (deptId: string) => {
    setSelectedDepartments(prev => prev.includes(deptId) ? prev.filter(id => id !== deptId) : [...prev, deptId]);
  };

  const preFilteredTrails = useMemo(() => {
    if (!trails) return [];
    let result = trails;
    if (selectedDepartments.length > 0) result = result.filter(t => t.department_id && selectedDepartments.includes(t.department_id));
    return result;
  }, [trails, selectedDepartments]);

  const preFilteredQuests = useMemo(() => {
    if (!quests) return [];
    let result = quests;
    if (difficultyFilter !== "all") result = result.filter(q => q.difficulty === difficultyFilter);
    if (selectedDepartments.length > 0) result = result.filter(q => q.department_id && selectedDepartments.includes(q.department_id));
    return result;
  }, [quests, difficultyFilter, selectedDepartments]);

  // Etapa 173: prefixes escopam a busca (">" acoes, "@" pessoas, "#" trilhas, "$" loja).
  const { escopo, termo: termoDaBusca } = useMemo(() => lerEscopo(debouncedSearchQuery), [debouncedSearchQuery]);
  const busca_tudo = escopo === "tudo";
  const buscaAcoes = escopo === "acoes";
  const desejandoTrilhas = busca_tudo || escopo === "trilhas";
  const desejandoPessoas = busca_tudo || escopo === "pessoas";
  const desejandoLoja = busca_tudo || escopo === "loja";

  const telaSearchResults = useFuseSearch(
    escopo === "tudo" || escopo === "acoes" ? destinos : [],
    ['label', 'keywords', 'route'],
    termoDaBusca,
    { ...SEARCH_PRESETS.loose, limit: 4 },
  );
  const acaoSearchResults = useFuseSearch(
    busca_tudo || buscaAcoes ? acoes : [],
    ['label', 'keywords'],
    termoDaBusca,
    { ...SEARCH_PRESETS.loose, limit: 4 },
  );
  const recompensaSearchResults = useFuseSearch(
    desejandoLoja ? (rewards ?? []) : [],
    ['name', 'description'],
    termoDaBusca,
    { ...SEARCH_PRESETS.content, limit: 5 },
  );
  const trailSearchResults = useFuseSearch(desejandoTrilhas ? preFilteredTrails : [], ['title', 'description'], termoDaBusca, { ...SEARCH_PRESETS.content, limit: 8 });
  const questSearchResults = useFuseSearch(busca_tudo && podeGerirQuests ? preFilteredQuests : [], ['title', 'description'], termoDaBusca, { ...SEARCH_PRESETS.content, limit: 8 });
  const userSearchResults = useFuseSearch(desejandoPessoas ? profiles || [] : [], ['display_name', 'email'], termoDaBusca, { ...SEARCH_PRESETS.loose, limit: 8 });

  // Etapa 172: lista vazia por falha de rede nao pode parecer "nao encontrei".
  const estadoDaBusca = useMemo(() => {
    const termo = debouncedSearchQuery.trim();
    if (termo.length > 0 && (erroTrilhas || erroPerfis)) {
      return {
        tipo: "erro" as const,
        refazer: () => {
          if (erroTrilhas) refazerTrilhas();
          if (erroPerfis) refazerPerfis();
        },
      };
    }
    if (termo.length > 0 && (carregandoTrilhas || carregandoPerfis)) {
      return { tipo: "carregando" as const, refazer: undefined };
    }
    if (
      termo.length > 0 &&
      telaSearchResults.length === 0 &&
      acaoSearchResults.length === 0 &&
      recompensaSearchResults.length === 0 &&
      trailSearchResults.length === 0 &&
      questSearchResults.length === 0 &&
      userSearchResults.length === 0
    ) {
      return { tipo: "vazio" as const, refazer: undefined };
    }
    return { tipo: "resultados" as const, refazer: undefined };
  }, [
    debouncedSearchQuery,
    erroTrilhas,
    erroPerfis,
    carregandoTrilhas,
    carregandoPerfis,
    telaSearchResults.length,
    acaoSearchResults.length,
    recompensaSearchResults.length,
    trailSearchResults.length,
    questSearchResults.length,
    userSearchResults.length,
    refazerTrilhas,
    refazerPerfis,
  ]);


  const handleTela = useCallback((rota: string, label: string) => {
    saveSearchTerm(debouncedSearchQuery, userId);
    setRecentSearches(saveRecentSearch({ id: rota, type: "action", label, icon: "🧭" }, userId));
    fecharBusca();
    navigate(rota);
  }, [debouncedSearchQuery, userId, navigate, fecharBusca]);

  const handleAcao = useCallback((acao: { id: string; label: string; icon: string; route: string }) => {
    saveSearchTerm(debouncedSearchQuery, userId);
    setRecentSearches(saveRecentSearch({ id: acao.id, type: "action", label: acao.label, icon: acao.icon }, userId));
    fecharBusca();
    navigate(acao.route);
  }, [debouncedSearchQuery, userId, navigate, fecharBusca]);

  const handleRecompensa = useCallback((recompensa: { id: string; name: string; price_coins: number }) => {
    saveSearchTerm(debouncedSearchQuery, userId);
    fecharBusca();
    // Abre a recompensa na loja (etapa 176 trata o param ?reward=<id>).
    navigate(`/loja?reward=${encodeURIComponent(recompensa.id)}`);
  }, [debouncedSearchQuery, userId, navigate, fecharBusca]);

  const handleQuickAction = (action: typeof quickActions[0]) => {
    setRecentSearches(saveRecentSearch({ id: action.id, type: "action", label: action.label, icon: action.icon }, userId));
    fecharBusca();
    navigate(action.route);
  };

  return (
    <>
      {trigger ? (
        // O gatilho recebido ja e' um <button>. O wrapper <div onClick> antigo
        // nao era focavel e o leitor de tela nao anunciava acao nele. Agora o
        // proprio gatilho abre a busca; um onClick pre-existente e' preservado.
        <div className="contents">
          {isValidElement<{ onClick?: (evento: ReactMouseEvent) => void; "data-search-trigger"?: string }>(trigger)
            ? cloneElement(trigger, {
                // O CommandPalette abre a busca clicando neste seletor.
                "data-search-trigger": "",
                onClick: (evento: ReactMouseEvent) => {
                  trigger.props.onClick?.(evento);
                  setOpen(true);
                },
              })
            : trigger}
        </div>
      ) : (
        <motion.button
          data-search-trigger=""
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => setOpen(true)}
          aria-label="Abrir busca"
          className="flex items-center justify-center sm:justify-start gap-2 px-3 py-2 rounded-xl bg-muted/50 border border-border hover:bg-muted transition-colors size-11 sm:size-auto sm:min-w-[200px]"
        >
          <Search className="w-4 h-4 text-muted-foreground shrink-0" />
          {/* Etapa 172: no celular e' so' a lupa (44px, WCAG 2.5.8) na barra de cima. */}
          <span className="hidden sm:inline text-sm text-muted-foreground flex-1 text-left">Buscar...</span>
          <kbd className="pointer-events-none hidden sm:inline-flex h-5 select-none items-center gap-1 rounded border bg-muted px-1.5 font-mono text-caption font-medium text-muted-foreground">
            <Command className="w-3 h-3" />K
          </kbd>
        </motion.button>
      )}

      <CommandDialog
        label="Buscar no Task Gifts"
        description="Busque trilhas, missoes e pessoas. Use as setas para escolher e Enter para abrir."
        open={open}
        onOpenChange={(aberto) => (aberto ? setOpen(true) : fecharBusca())}
      >
        <div className="flex items-center border-b border-border">
          <CommandInput id="search-input" placeholder="Buscar trilhas, quests, usuários..." className="flex-1" value={searchQuery} onValueChange={setSearchQuery} />
          <Button
            variant="ghost" size="sm"
            onClick={() => setShowFilters(!showFilters)}
            className={cn("mr-2 gap-1.5 h-8", hasActiveFilters && "text-primary")}
            aria-label="Filtros"
            aria-expanded={showFilters}
            aria-controls={showFilters ? "busca-filtros" : undefined}
          >
            <Filter className="w-4 h-4" aria-hidden="true" />
            <span className="hidden sm:inline text-xs" aria-hidden="true">Filtros</span>
            {hasActiveFilters && (
              <Badge variant="secondary" className="h-4 w-4 p-0 flex items-center justify-center text-caption">
                {(categoryFilter !== "all" ? 1 : 0) + (difficultyFilter !== "all" ? 1 : 0) + (selectedDepartments.length > 0 ? 1 : 0)}
              </Badge>
            )}
          </Button>
        </div>

        <SearchFilters
          podeVerQuests={podeGerirQuests}
          showFilters={showFilters}
          categoryFilter={categoryFilter}
          setCategoryFilter={setCategoryFilter}
          difficultyFilter={difficultyFilter}
          setDifficultyFilter={setDifficultyFilter}
          selectedDepartments={selectedDepartments}
          toggleDepartment={toggleDepartment}
          departments={departments}
          hasActiveFilters={hasActiveFilters}
          clearFilters={clearFilters}
        />

        <SearchResultsList
          categoryFilter={categoryFilter}
          hasActiveFilters={hasActiveFilters}
          clearFilters={clearFilters}
          recentSearches={recentSearches}
          handleRecentSelect={handleRecentSelect}
          handleRemoveRecent={handleRemoveRecent}
          handleClearAllRecent={handleClearAllRecent}
          quickActions={quickActions}
          handleQuickAction={handleQuickAction}
          trailSearchResults={trailSearchResults}
          questSearchResults={questSearchResults}
          userSearchResults={userSearchResults}
          handleSelect={handleSelect}
          estadoDaBusca={estadoDaBusca}
          termoBuscado={termoDaBusca}
          telaSearchResults={telaSearchResults}
          acaoSearchResults={acaoSearchResults}
          recompensaSearchResults={recompensaSearchResults}
          onTelaSelect={handleTela}
          onAcaoSelect={handleAcao}
          onRecompensaSelect={handleRecompensa}
        />
      </CommandDialog>
    </>
  );
}
