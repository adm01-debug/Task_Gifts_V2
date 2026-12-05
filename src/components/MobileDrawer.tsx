import { motion } from "framer-motion";
 import { Flame, Zap, Trophy, Target, Users, BarChart3, Gift, Settings, Home, Medal, ClipboardList, PlusCircle, Shield, Activity, BookOpen, Clock, LineChart, ShoppingBag, MessageSquare, TrendingUp, Swords, Heart, Gamepad2, HelpCircle, Bot, Search, LogOut, Gauge, Accessibility } from "lucide-react";
import { useState, useCallback, useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";
import { levelProgress } from "@/lib/levels";
import { prefetchRoute } from "@/lib/routeChunks";
import { LinkDeMenu } from "@/components/sidebar/LinkDeMenu";
import { cliqueDeNovaAba } from "@/components/sidebar/sidebarNavigation";
import { prepararCliqueEmItemDeMenu } from "@/components/sidebar/sidebarNavigation";
import { ThemeToggle } from "@/components/ThemeToggle";
import { AICoachDialog } from "@/components/AICoachDialog";
import { GlobalSearch } from "@/components/GlobalSearch";
import { formatNumber } from "@/lib/format";
import { rotuloDoMenu } from "@/lib/routes";
 import { useCurrentProfile } from "@/hooks/useProfiles";
 import { useAuth } from "@/hooks/useAuth";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { CloseButton } from "@/components/ui/close-button";

interface NavItem {
  icon: React.ElementType;
  label: string;
  badge?: number;
  path?: string;
}

const navItems: NavItem[] = [
  { icon: Home, label: "Dashboard", path: "/" },
  { icon: Target, label: rotuloDoMenu("/goals"), path: "/goals" },
  { icon: Activity, label: "Engajamento", path: "/engajamento" },
  { icon: ClipboardList, label: rotuloDoMenu("/checkins"), path: "/checkins" },
  { icon: Trophy, label: "Ligas", path: "/leagues" },
  { icon: BarChart3, label: rotuloDoMenu("/surveys"), path: "/surveys" },
  { icon: Gauge, label: rotuloDoMenu("/clima"), path: "/clima" },
  { icon: MessageSquare, label: rotuloDoMenu("/feedback"), path: "/feedback" },
  { icon: Gift, label: rotuloDoMenu("/announcements"), path: "/announcements" },
  { icon: Trophy, label: "Conquistas", path: "/conquistas" },
  { icon: TrendingUp, label: "Estatísticas", path: "/estatisticas" },
  { icon: Clock, label: "Ponto", path: "/ponto" },
  { icon: Swords, label: "Duelos", path: "/duelos" },
  { icon: Heart, label: "Mentoria", path: "/mentoria" },
  { icon: LineChart, label: rotuloDoMenu("/executivo"), path: "/executivo" },
  { icon: BookOpen, label: "Trilhas", path: "/trails" },
  { icon: Gamepad2, label: "Quiz diário", path: "/quiz" },
  { icon: HelpCircle, label: rotuloDoMenu("/quiz/admin"), path: "/quiz/admin" },
  { icon: Target, label: rotuloDoMenu("/manager") },
  { icon: PlusCircle, label: rotuloDoMenu("/quest-builder"), path: "/quest-builder" },
  { icon: Users, label: rotuloDoMenu("/campanhas/equipes") },
  { icon: ShoppingBag, label: rotuloDoMenu("/loja"), path: "/loja" },
  { icon: ShoppingBag, label: rotuloDoMenu("/loja/admin"), path: "/loja/admin" },
  { icon: Activity, label: "Relatórios", path: "/reports" },
  { icon: Activity, label: "Analytics", path: "/analytics" },
  { icon: Shield, label: rotuloDoMenu("/audit"), path: "/audit" },
  { icon: Settings, label: rotuloDoMenu("/admin"), path: "/admin" },
  { icon: Swords, label: rotuloDoMenu("/chefao"), path: "/chefao" },
  { icon: HelpCircle, label: rotuloDoMenu("/pergunta-do-dia"), path: "/pergunta-do-dia" },
  { icon: TrendingUp, label: rotuloDoMenu("/previsoes"), path: "/previsoes" },
];

interface MobileDrawerProps {
  open: boolean;
  onClose: () => void;
}

export const MobileDrawer = ({ open, onClose }: MobileDrawerProps) => {
  const [activeItem, setActiveItem] = useState("Dashboard");
  const navigate = useNavigate();
  const location = useLocation();
   const { data: profile } = useCurrentProfile();
   const { signOut } = useAuth();

  const displayName = profile?.display_name || "Usuário";
  const initials = displayName.substring(0, 2).toUpperCase();
  const level = profile?.level || 1;
  const xp = profile?.xp || 0;
  const streak = profile?.streak || 0;
  const coins = profile?.coins || 0;

  // Memoize XP calculations
  const { xpInCurrentLevel, xpNeededForNext, xpProgress } = useMemo(() => {
    const inLevel = levelProgress(xp, level);
    return {
      xpInCurrentLevel: inLevel.inLevel,
      xpNeededForNext: inLevel.needed,
      xpProgress: inLevel.percent,
    };
  }, [level, xp]);

  // Item de menu e link (etapa 146): o <a href> abre em nova aba com Ctrl/Cmd
  // sozinho; o clique comum decide o historico e fecha a gaveta.
  const aoEscolherItem = useCallback((item: NavItem) => (evento: React.MouseEvent<HTMLAnchorElement>) => {
    if (cliqueDeNovaAba(evento)) return;
    setActiveItem(item.label);
    if (item.path) prepararCliqueEmItemDeMenu(item.path, location.pathname, navigate);
    onClose();
  }, [navigate, onClose, location.pathname]);

   // Destino fora do menu (perfil, ancora da acessibilidade): push normal e
   // fecha a gaveta; gesto de nova aba segue com o navegador.
   const aoFecharEContinuar = useCallback((destino: string) => (evento: React.MouseEvent<HTMLAnchorElement>) => {
     if (cliqueDeNovaAba(evento)) return;
     navigate(destino);
     onClose();
   }, [navigate, onClose]);
 
   const handleSignOut = useCallback(async () => {
     await signOut();
     onClose();
   }, [signOut, onClose]);

  return (
    <Drawer open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DrawerContent className="max-h-[85vh]">
        <DrawerHeader className="border-b border-border pb-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="relative">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-accent flex items-center justify-center glow-primary">
                  <Gift className="w-5 h-5 text-primary-foreground" />
                </div>
              </div>
              <div>
                <DrawerTitle className="text-left">Task Gifts</DrawerTitle>
                <p className="text-xs text-muted-foreground">Gamifique o seu trabalho</p>
              </div>
            </div>
            <DrawerClose asChild>
              <CloseButton className="rounded-lg hover:bg-muted" />
            </DrawerClose>
          </div>
        </DrawerHeader>

        {/* User Stats */}
        <div className="p-4 border-b border-border">
          <div className="flex items-center gap-3 mb-3">
            <div className="relative">
              <div className="w-12 h-12 rounded-full bg-gradient-to-br from-secondary to-accent flex items-center justify-center text-lg font-bold">
                {initials}
              </div>
              <div className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-card border-2 border-background flex items-center justify-center">
                <span className="text-xs font-bold text-primary">{level}</span>
              </div>
            </div>
            <div className="flex-1">
              <p className="font-semibold">{displayName}</p>
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Flame className="w-4 h-4 text-streak streak-fire" />
                <span>{streak} dias de streak</span>
              </div>
            </div>
          </div>

          {/* XP Bar */}
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">XP até Nível {level + 1}</span>
              <span className="text-success font-semibold">
                {formatNumber(xpInCurrentLevel)} / {formatNumber(xpNeededForNext)}
              </span>
            </div>
            {/* O texto "Nível X" logo acima da barra diz de que progresso se
                trata; role/aria transformam o visual em progressbar real. */}
            <div
              className="h-3 rounded-full bg-muted overflow-hidden"
              role="progressbar"
              aria-label={`XP até o nível ${level + 1}`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(xpProgress)}
              aria-valuetext={`${formatNumber(xpInCurrentLevel)} de ${formatNumber(xpNeededForNext)} XP, ${Math.round(xpProgress)}%`}
            >
              <motion.div
                className="h-full xp-bar rounded-full"
                initial={{ width: 0 }}
                animate={{ width: `${xpProgress}%` }}
                transition={{ duration: 0.8 }}
              />
            </div>
          </div>
        </div>

        {/* Navigation */}
        <nav className="p-4 space-y-2" aria-label="Navegação mobile">
          {navItems.filter((item) => item.path).map((item, index) => (
            <LinkDeMenu
              key={item.label}
              to={item.path!}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.05 }}
              onClick={aoEscolherItem(item)}
              onPointerEnter={() => prefetchRoute(item.path!)}
              onFocus={() => prefetchRoute(item.path!)}
              onTouchStart={() => prefetchRoute(item.path!)}
              aria-label={item.label}
              aria-current={activeItem === item.label ? "page" : undefined}
              className={cn(
                "w-full flex items-center gap-4 px-4 py-3 rounded-xl transition-all",
                "active:scale-[0.98]",
                activeItem === item.label
                  ? "bg-primary/10 text-primary border border-primary/20"
                  : "hover:bg-muted"
              )}
            >
              <div className="relative">
                <item.icon className={cn(
                  "w-6 h-6",
                  activeItem === item.label && "text-primary"
                )} />
                {item.badge && (
                  <span className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-primary text-xs font-bold flex items-center justify-center text-primary-foreground">
                    {item.badge}
                  </span>
                )}
              </div>
              <span className="font-medium text-base">{item.label}</span>
              {activeItem === item.label && (
                <motion.div
                  layoutId="mobileActiveIndicator"
                  className="ml-auto w-2 h-2 rounded-full bg-primary"
                />
              )}
            </LinkDeMenu>
          ))}
        </nav>

        {/* Quick Stats */}
        <div className="p-4 border-t border-border">
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-muted/50 rounded-xl p-3 text-center">
              <div className="flex items-center justify-center gap-2 mb-1">
                <Zap className="w-4 h-4 text-success" />
                <span className="text-sm text-muted-foreground">XP total</span>
              </div>
              <p className="text-xl font-bold text-success">{formatNumber(xp)}</p>
            </div>
            <div className="bg-muted/50 rounded-xl p-3 text-center">
              <div className="flex items-center justify-center gap-2 mb-1">
                <Medal className="w-4 h-4 text-warning-strong coin-shine" />
                <span className="text-sm text-muted-foreground">Coins</span>
              </div>
              <p className="text-xl font-bold text-warning-strong">{formatNumber(coins)}</p>
            </div>
          </div>
        </div>

        {/* Global Search, AI Coach & Theme Toggle & Settings */}
        <div className="p-4 pt-0 space-y-2">
          <GlobalSearch
            trigger={
              <motion.button
                whileTap={{ scale: 0.98 }}
                className="w-full flex items-center gap-4 px-4 py-3 rounded-xl bg-muted/50 border border-border hover:bg-muted transition-all"
              >
                <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center">
                  <Search className="w-5 h-5 text-muted-foreground" />
                </div>
                <div className="text-left flex-1">
                  <span className="font-medium">Buscar</span>
                  <p className="text-xs text-muted-foreground">Trilhas, quests, usuários</p>
                </div>
                <kbd className="hidden sm:inline-flex h-5 items-center gap-1 rounded border bg-muted px-1.5 font-mono text-caption text-muted-foreground">
                  ⌘K
                </kbd>
              </motion.button>
            }
          />

          <AICoachDialog
            trigger={
              <motion.button
                whileTap={{ scale: 0.98 }}
                className="w-full flex items-center gap-4 px-4 py-3 rounded-xl bg-gradient-to-r from-primary/10 to-accent/10 border border-primary/20 hover:from-primary/20 hover:to-accent/20 transition-all"
              >
                <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary to-accent flex items-center justify-center">
                  <Bot className="w-5 h-5 text-primary-foreground" />
                </div>
                <div className="text-left">
                  <span className="font-semibold text-primary">AI coach</span>
                  <p className="text-xs text-muted-foreground">Pergunte qualquer coisa</p>
                </div>
              </motion.button>
            }
          />
          
          <div className="flex items-center justify-between px-4 py-3 rounded-xl bg-muted/50">
            <span className="font-medium">Tema</span>
            <ThemeToggle />
          </div>
           <div className="grid grid-cols-2 gap-2">
             <LinkDeMenu
               to="/profile"
               whileTap={{ scale: 0.98 }}
               onClick={aoFecharEContinuar("/profile")}
               className="flex items-center gap-3 px-4 py-3 rounded-xl hover:bg-muted transition-colors border border-transparent hover:border-border"
             >
               <Settings className="w-5 h-5 text-muted-foreground" />
               <span className="font-medium">Ajustes</span>
             </LinkDeMenu>
             <LinkDeMenu
               to="/profile#acessibilidade"
               whileTap={{ scale: 0.98 }}
               onClick={aoFecharEContinuar("/profile#acessibilidade")}
               className="flex items-center gap-3 px-4 py-3 rounded-xl hover:bg-muted transition-colors border border-transparent hover:border-border"
             >
               <Accessibility className="w-5 h-5 text-muted-foreground" />
               <span className="font-medium">Acessibilidade</span>
             </LinkDeMenu>
             <motion.button
               whileTap={{ scale: 0.98 }}
               onClick={handleSignOut}
               className="flex items-center gap-3 px-4 py-3 rounded-xl hover:bg-destructive/10 hover:text-destructive transition-colors border border-transparent hover:border-destructive/20"
             >
               <LogOut className="w-5 h-5" />
               <span className="font-medium">Sair</span>
             </motion.button>
           </div>
        </div>
      </DrawerContent>
    </Drawer>
  );
};
