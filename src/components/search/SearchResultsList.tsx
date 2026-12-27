import { Search, BookOpen, Target, User, Zap, Clock, Award, History, LayoutGrid, Gift, CornerDownLeft } from "lucide-react";
import {
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { getHighlightSegments } from "@/hooks/useFuseSearch";
import { getDifficultyColor, type CategoryFilter } from "./SearchFilters";
import { CloseButton } from "@/components/ui/close-button";
import { EmptyState } from "@/components/ui/empty-state";
import { SUGESTOES_DO_VAZIO } from "./destinosDaBusca";
import { formatNumber } from "@/lib/format";

interface RecentSearch {
  id: string;
  type: "trail" | "quest" | "user" | "action";
  label: string;
  icon: string;
  timestamp: number;
}

function HighlightText({ text, indices }: { text: string; indices?: [number, number][] }) {
  const segments = getHighlightSegments(text, indices);
  return (
    <>
      {segments.map((segment, i) =>
        segment.isMatch ? (
          <mark key={i} className="bg-primary/30 text-foreground rounded px-0.5">{segment.text}</mark>
        ) : (
          <span key={i}>{segment.text}</span>
        )
      )}
    </>
  );
}

function getTypeIcon(type: RecentSearch["type"]) {
  switch (type) {
    case "trail": return <BookOpen className="w-3 h-3" />;
    case "quest": return <Target className="w-3 h-3" />;
    case "user": return <User className="w-3 h-3" />;
    case "action": return <Zap className="w-3 h-3" />;
  }
}

interface SearchResultsListProps {
  categoryFilter: CategoryFilter;
  hasActiveFilters: boolean;
  clearFilters: () => void;
  recentSearches: RecentSearch[];
  handleRecentSelect: (recent: RecentSearch) => void;
  handleRemoveRecent: (e: React.MouseEvent, id: string, type: string) => void;
  handleClearAllRecent: () => void;
  quickActions: Array<{ id: string; label: string; icon: string; route: string }>;
  handleQuickAction: (action: { id: string; label: string; icon: string; route: string }) => void;
  trailSearchResults: Array<{ item: { id: string; title: string; icon?: string | null; estimated_hours?: number | null; xp_reward?: number | null }; matches?: Array<{ key?: string; indices?: readonly [number, number][] }> }>;
  questSearchResults: Array<{ item: { id: string; title: string; icon?: string; difficulty: string; xp_reward: number }; matches?: Array<{ key?: string; indices?: readonly [number, number][] }> }>;
  userSearchResults: Array<{ item: { id: string; display_name: string | null; email: string | null; avatar_url: string | null; level: number; xp: number }; matches?: Array<{ key?: string; indices?: readonly [number, number][] }> }>;
  handleSelect: (type: string, id: string, label: string, icon: string) => void;
  /** Etapa 173: telas e acoes filtradas pelo papel, recompensas e trilhas por prefixo. */
  telaSearchResults?: Array<{ item: { id: string; label: string; route: string }; matches?: Array<{ key?: string; indices?: readonly [number, number][] }> }>;
  acaoSearchResults?: Array<{ item: { id: string; label: string; icon: string; route: string }; matches?: Array<{ key?: string; indices?: readonly [number, number][] }> }>;
  recompensaSearchResults?: Array<{ item: { id: string; name: string; price_coins: number }; matches?: Array<{ key?: string; indices?: readonly [number, number][] }> }>;
  onTelaSelect?: (rota: string, label: string) => void;
  onAcaoSelect?: (acao: { id: string; label: string; icon: string; route: string }) => void;
  onRecompensaSelect?: (recompensa: { id: string; name: string; price_coins: number }) => void;
  /** Etapa 172: carregando / falha de rede / nenhum resultado para o termo. */
  estadoDaBusca?: { tipo: "carregando" | "erro" | "vazio" | "resultados"; refazer?: () => void };
  termoBuscado?: string;
}

export function SearchResultsList({
  categoryFilter,
  hasActiveFilters,
  clearFilters,
  recentSearches,
  handleRecentSelect,
  handleRemoveRecent,
  handleClearAllRecent,
  quickActions,
  handleQuickAction,
  trailSearchResults,
  questSearchResults,
  userSearchResults,
  handleSelect,
  estadoDaBusca,
  termoBuscado,
  telaSearchResults = [],
  acaoSearchResults = [],
  recompensaSearchResults = [],
  onTelaSelect,
  onAcaoSelect,
  onRecompensaSelect,
}: SearchResultsListProps) {
  return (
    <CommandList>
      <CommandEmpty>
        {estadoDaBusca?.tipo === "carregando" ? (
          <EmptyState
            compact
            variant="no-data"
            icon={Search}
            title="Carregandoâ€¦"
            description="Buscando trilhas, quests e pessoas."
          />
        ) : estadoDaBusca?.tipo === "erro" ? (
          <EmptyState
            compact
            variant="error"
            icon={Search}
            title="Não foi possível buscar"
            description="Verifique sua conexão e tente de novo."
            action={{ label: "Tentar de novo", onClick: () => estadoDaBusca.refazer?.() }}
          />
        ) : estadoDaBusca?.tipo === "vazio" && termoBuscado ? (
          <EmptyState
            compact
            variant="no-results"
            icon={Search}
            title={`Nenhum resultado para "${termoBuscado}"`}
            description="Tente outro termo ou veja as ações rápidas abaixo."
            action={hasActiveFilters ? { label: "Limpar filtros", onClick: clearFilters } : undefined}
          />
        ) : (
          <div className="py-6 px-4 text-center">
            <Search className="w-6 h-6 mx-auto text-muted-foreground" aria-hidden="true" />
            <p className="mt-2 text-sm font-medium">Nenhum resultado nesta busca</p>
            <p className="mt-1 text-xs text-muted-foreground">Tente outra palavra ou comece pelo escopo:</p>
            <div className="mt-3 flex flex-wrap justify-center gap-1.5">
              {SUGESTOES_DO_VAZIO.map((sugestao) => (
                <Badge key={sugestao.exemplo} variant="secondary" className="font-mono text-caption">
                  {sugestao.exemplo}
                  <span className="ml-1 font-sans text-muted-foreground">{sugestao.rotulo}</span>
                </Badge>
              ))}
            </div>
            {hasActiveFilters && (
              <Button variant="ghost" size="sm" onClick={clearFilters} className="mt-3">Limpar filtros</Button>
            )}
          </div>
        )}
      </CommandEmpty>

      {recentSearches.length > 0 && categoryFilter === "all" && (
        <>
          <CommandGroup heading={
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5"><History className="w-3 h-3" />Buscas recentes</span>
              <Button variant="ghost" size="sm" onClick={handleClearAllRecent} className="h-5 px-1.5 text-caption text-muted-foreground hover:text-foreground">Limpar tudo</Button>
            </div>
          }>
            {recentSearches.map((recent) => (
              <CommandItem key={`${recent.type}-${recent.id}`} onSelect={() => handleRecentSelect(recent)} className="flex items-center gap-3 cursor-pointer group">
                <div className="w-8 h-8 rounded-lg bg-muted/50 flex items-center justify-center"><span className="text-sm">{recent.icon}</span></div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium truncate">{recent.label}</p>
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground">{getTypeIcon(recent.type)}<span className="capitalize">{recent.type === "action" ? "Ação rápida" : recent.type}</span></div>
                </div>
                <CloseButton label="Remover dos recentes" iconClassName="size-3.5" onClick={(e) => handleRemoveRecent(e, recent.id, recent.type)} className="size-7 opacity-60 group-hover:opacity-100" />
              </CommandItem>
            ))}
          </CommandGroup>
          <CommandSeparator />
        </>
      )}

      {categoryFilter === "all" && (
        <>
          <CommandGroup heading="Ações rápidas">
            {quickActions.map((action) => (
              <CommandItem key={action.label} onSelect={() => handleQuickAction(action)} className="flex items-center gap-3 cursor-pointer">
                <span className="text-lg">{action.icon}</span>
                <span>{action.label}</span>
              </CommandItem>
            ))}
          </CommandGroup>
          <CommandSeparator />
        </>
      )}

      {/* Etapa 173: telas do manifesto, ja' filtradas pelo papel de quem busca. */}
      {telaSearchResults.length > 0 && (
        <>
          <CommandGroup heading={<span className="flex items-center gap-1.5"><LayoutGrid className="w-3 h-3" />Telas</span>}>
            {telaSearchResults.map((result) => {
              const tela = result.item;
              const match = result.matches?.find(m => m.key === "label");
              return (
                <CommandItem key={tela.id} onSelect={() => onTelaSelect?.(tela.route, tela.label)} className="flex items-center gap-3 cursor-pointer">
                  <div className="w-8 h-8 rounded-lg bg-muted/60 flex items-center justify-center"><LayoutGrid className="w-4 h-4 text-muted-foreground" /></div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate"><HighlightText text={tela.label} indices={match?.indices as [number, number][] | undefined} /></p>
                    <p className="text-xs text-muted-foreground truncate">{tela.route}</p>
                  </div>
                  <CornerDownLeft className="w-3.5 h-3.5 text-muted-foreground" />
                </CommandItem>
              );
            })}
          </CommandGroup>
          <CommandSeparator />
        </>
      )}

      {acaoSearchResults.length > 0 && (
        <>
          <CommandGroup heading={<span className="flex items-center gap-1.5"><Zap className="w-3 h-3" />Ações</span>}>
            {acaoSearchResults.map((result) => {
              const acao = result.item;
              const match = result.matches?.find(m => m.key === "label");
              return (
                <CommandItem key={acao.id} onSelect={() => onAcaoSelect?.(acao)} className="flex items-center gap-3 cursor-pointer">
                  <span className="text-lg">{acao.icon}</span>
                  <span className="flex-1"><HighlightText text={acao.label} indices={match?.indices as [number, number][] | undefined} /></span>
                  <CornerDownLeft className="w-3.5 h-3.5 text-muted-foreground" />
                </CommandItem>
              );
            })}
          </CommandGroup>
          <CommandSeparator />
        </>
      )}

      {recompensaSearchResults.length > 0 && (
        <>
          <CommandGroup heading={<span className="flex items-center gap-1.5"><Gift className="w-3 h-3" />Loja</span>}>
            {recompensaSearchResults.map((result) => {
              const recompensa = result.item;
              const match = result.matches?.find(m => m.key === "name");
              return (
                <CommandItem key={recompensa.id} onSelect={() => onRecompensaSelect?.(recompensa)} className="flex items-center gap-3 cursor-pointer">
                  <div className="w-8 h-8 rounded-lg bg-warning/10 flex items-center justify-center"><Gift className="w-4 h-4 text-warning-strong" /></div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate"><HighlightText text={recompensa.name} indices={match?.indices as [number, number][] | undefined} /></p>
                    <p className="text-xs text-muted-foreground">{formatNumber(recompensa.price_coins)} moedas</p>
                  </div>
                  <CornerDownLeft className="w-3.5 h-3.5 text-muted-foreground" />
                </CommandItem>
              );
            })}
          </CommandGroup>
          <CommandSeparator />
        </>
      )}

      {(categoryFilter === "all" || categoryFilter === "trails") && trailSearchResults.length > 0 && (
        <>
          <CommandGroup heading="Trilhas de aprendizado">
            {trailSearchResults.map((result) => {
              const trail = result.item;
              const titleMatch = result.matches?.find(m => m.key === 'title');
              return (
                <CommandItem key={trail.id} onSelect={() => handleSelect("trail", trail.id, trail.title, trail.icon || "ðŸ“š")} className="flex items-center gap-3 cursor-pointer">
                  <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center"><span className="text-sm">{trail.icon || "ðŸ“š"}</span></div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate"><HighlightText text={trail.title} indices={titleMatch?.indices as [number, number][] | undefined} /></p>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      {trail.estimated_hours && <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{trail.estimated_hours}h</span>}
                      {trail.xp_reward && <span className="flex items-center gap-1 text-primary"><Zap className="w-3 h-3" />{formatNumber(trail.xp_reward)} XP</span>}
                    </div>
                  </div>
                  <BookOpen className="w-4 h-4 text-muted-foreground" />
                </CommandItem>
              );
            })}
          </CommandGroup>
          <CommandSeparator />
        </>
      )}

      {(categoryFilter === "all" || categoryFilter === "quests") && questSearchResults.length > 0 && (
        <>
          <CommandGroup heading="Quests">
            {questSearchResults.map((result) => {
              const quest = result.item;
              const titleMatch = result.matches?.find(m => m.key === 'title');
              return (
                <CommandItem key={quest.id} onSelect={() => handleSelect("quest", quest.id, quest.title, quest.icon || "ðŸŽ¯")} className="flex items-center gap-3 cursor-pointer">
                  <div className="w-8 h-8 rounded-lg bg-accent/10 flex items-center justify-center"><span className="text-sm">{quest.icon || "ðŸŽ¯"}</span></div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate"><HighlightText text={quest.title} indices={titleMatch?.indices as [number, number][] | undefined} /></p>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Badge variant="secondary" className={cn("text-caption px-1.5 py-0", getDifficultyColor(quest.difficulty))}>{quest.difficulty}</Badge>
                      <span className="flex items-center gap-1 text-primary"><Zap className="w-3 h-3" />{formatNumber(quest.xp_reward)} XP</span>
                    </div>
                  </div>
                  <Target className="w-4 h-4 text-muted-foreground" />
                </CommandItem>
              );
            })}
          </CommandGroup>
          <CommandSeparator />
        </>
      )}

      {(categoryFilter === "all" || categoryFilter === "users") && userSearchResults.length > 0 && (
        <CommandGroup heading="Usuários">
          {userSearchResults.map((result) => {
            const profile = result.item;
            const nameMatch = result.matches?.find(m => m.key === 'display_name' || m.key === 'email');
            return (
              <CommandItem key={profile.id} onSelect={() => handleSelect("user", profile.id, profile.display_name || profile.email || "Usuário", "👤")} className="flex items-center gap-3 cursor-pointer">
                <Avatar className="w-8 h-8">
                  <AvatarImage src={profile.avatar_url || undefined} />
                  <AvatarFallback className="bg-primary/10 text-primary text-xs">{(profile.display_name || profile.email || "U")[0].toUpperCase()}</AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <p className="font-medium truncate"><HighlightText text={profile.display_name || profile.email || "Usuário"} indices={nameMatch?.indices as [number, number][] | undefined} /></p>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1"><Award className="w-3 h-3" />Nível {profile.level}</span>
                    <span className="flex items-center gap-1 text-primary"><Zap className="w-3 h-3" />{formatNumber(profile.xp)} XP</span>
                  </div>
                </div>
                <User className="w-4 h-4 text-muted-foreground" />
              </CommandItem>
            );
          })}
        </CommandGroup>
      )}
    </CommandList>
  );
}
