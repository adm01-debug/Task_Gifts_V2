import { motion } from "framer-motion";
 import { Flame, Zap, Gift, Settings, Medal, Bot, Search, LogOut, Accessibility } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import { toast } from "sonner";
import { useLocation, useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";
import { levelProgress } from "@/lib/levels";
import { nivelInfo } from "@/lib/niveis";
import { useNivelCatalogo } from "@/hooks/useNivelCatalogo";
import { prefetchRoute } from "@/lib/routeChunks";
import { LinkDeMenu } from "@/components/sidebar/LinkDeMenu";
import { cliqueDeNovaAba } from "@/components/sidebar/sidebarNavigation";
import { prepararCliqueEmItemDeMenu } from "@/components/sidebar/sidebarNavigation";
import { ThemeToggle } from "@/components/ThemeToggle";
import { AICoachDialog } from "@/components/AICoachDialog";
import { GlobalSearch } from "@/components/GlobalSearch";
import { useHistoryModal } from "@/hooks/useHistoryModal";
import { formatNumber } from "@/lib/format";
import { rotuloDoMenu } from "@/lib/routes";
import { useRBAC } from "@/hooks/useRBAC";
import { useTraducaoSegura } from "@/hooks/useI18n";
import { categoriasDoMenu } from "@/components/sidebar/menus";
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
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { useNavigationGuardContext } from "@/contexts/NavigationGuardContext";
import { TERMS } from "@/lib/copy";

interface MobileDrawerProps {
  open: boolean;
  onClose: () => void;
}

export const MobileDrawer = ({ open, onClose }: MobileDrawerProps) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { isAdmin, isManager } = useRBAC();
  const { t, locale } = useTraducaoSegura();
  // Etapa 180: Voltar do celular fecha a gaveta em vez de sair da pagina.
  const historicoDaGaveta = useHistoryModal(open, onClose, { id: "gaveta-mobile" });
  // Uma lista so para gaveta, menu lateral e barra "Mais": o papel de cada item
  // vem do manifesto de rotas (minRole), entao ninguem ve link que vai barrar.
  const categorias = useMemo(
    () => categoriasDoMenu({ isAdmin, isManager }, { t, locale }),
    [isAdmin, isManager, t, locale],
  );
   const { data: profile } = useCurrentProfile();
   const { signOut } = useAuth();

  const displayName = profile?.display_name || "Usuário";
  const initials = displayName.substring(0, 2).toUpperCase();
  const level = profile?.level || 1;
  const catalogoNiveis = useNivelCatalogo();
  const rotuloNivel = nivelInfo(level, catalogoNiveis);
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
  const aoEscolherItem = useCallback((path: string) => (evento: React.MouseEvent<HTMLAnchorElement>) => {
    if (cliqueDeNovaAba(evento)) return;
    prepararCliqueEmItemDeMenu(path, location.pathname, navigate);
    historicoDaGaveta.descartarEntrada();
    onClose();
  }, [navigate, onClose, location.pathname, historicoDaGaveta]);

   // Destino fora do menu (perfil, ancora da acessibilidade): push normal e
   // fecha a gaveta; gesto de nova aba segue com o navegador.
   const aoFecharEContinuar = useCallback((destino: string) => (evento: React.MouseEvent<HTMLAnchorElement>) => {
     if (cliqueDeNovaAba(evento)) return;
     navigate(destino);
     historicoDaGaveta.descartarEntrada();
     onClose();
   }, [navigate, onClose, historicoDaGaveta]);
 
   // Anexo A8: sair da conta com formulario pela metade perdia o texto digitado
   // sem aviso. A guarda de navegacao (NavigationGuardProvider) ja sabe se a
   // tela tem trabalho pendente; so nesse caso pedimos confirmacao.
   const [confirmandoSaida, setConfirmandoSaida] = useState(false);
   const guarda = useNavigationGuardContext();

   const sairAgora = useCallback(async () => {
     try {
       await signOut();
       onClose();
       toast.success("Até logo! 👋");
     } catch {
       toast.error("Não foi possível sair agora. Tente de novo.");
     }
   }, [signOut, onClose]);

   const handleSignOut = useCallback(() => {
     if (guarda.temSaidaBloqueada()) {
       setConfirmandoSaida(true);
       return;
     }
     void sairAgora();
   }, [guarda, sairAgora]);

  return (
    <>
    <Drawer open={open} onOpenChange={(isOpen) => !isOpen && historicoDaGaveta.fechar()}>
      <DrawerContent aria-describedby={undefined} className="max-h-[85vh]">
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
                <p className="text-xs text-muted-foreground">{TERMS.tagline}</p>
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
              <p className="text-xs font-medium" style={{ color: rotuloNivel.color }}>
                {rotuloNivel.name}
              </p>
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
        <nav className="p-4 space-y-4" aria-label="Navegação mobile">
          {categorias.map((categoria) => (
            <div key={categoria.title} className="space-y-1">
              <h3 className="px-4 text-caption font-semibold uppercase tracking-wide text-muted-foreground">
                {categoria.title}
              </h3>
              {categoria.items.map((item, index) => {
                const ativo = location.pathname === item.path;
                return (
                  <LinkDeMenu
                    key={item.path}
                    to={item.path}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.05 }}
                    onClick={aoEscolherItem(item.path)}
                    onPointerEnter={() => prefetchRoute(item.path)}
                    onFocus={() => prefetchRoute(item.path)}
                    onTouchStart={() => prefetchRoute(item.path)}
                    aria-current={ativo ? "page" : undefined}
                    className={cn(
                      "w-full flex items-center gap-4 px-4 py-3 rounded-xl transition-all",
                      "active:scale-[0.98]",
                      ativo
                        ? "bg-primary/10 text-primary border border-primary/20"
                        : "hover:bg-muted"
                    )}
                  >
                    <item.icon className={cn("w-6 h-6 shrink-0", ativo && "text-primary")} />
                    <span className="font-medium text-base">{item.label}</span>
                    {ativo && (
                      <motion.div
                        layoutId="mobileActiveIndicator"
                        className="ml-auto w-2 h-2 rounded-full bg-primary"
                      />
                    )}
                  </LinkDeMenu>
                );
              })}
            </div>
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
                  <p className="text-xs text-muted-foreground">Trilhas, missões, usuários</p>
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
    <ConfirmDialog
      open={confirmandoSaida}
      onOpenChange={(aberto) => {
        setConfirmandoSaida(aberto);
        if (!aberto) guarda.registrarSaidaPendente(false);
      }}
      variant="warning"
      title="Sair da conta agora?"
      description="Há alterações que ainda não foram salvas. Se você sair, o que estava editando será perdido."
      confirmText="Sair mesmo assim"
      cancelText="Continuar aqui"
      onConfirm={() => {
        setConfirmandoSaida(false);
        // Sair da conta desmonta a tela e redireciona: libera a guarda antes,
        // senao o redirect para /auth seria barrado pela tela que esta saindo.
        guarda.registrarSaidaPendente(true);
        void sairAgora();
      }}
      onCancel={() => guarda.registrarSaidaPendente(false)}
    />
    </>
  );
};
