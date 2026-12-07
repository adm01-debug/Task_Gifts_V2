import { motion } from "framer-motion";

import { memo } from "react";
import {
  SidebarNavGroup,
  SidebarUserStats,
  SidebarLogo,
  SidebarFooter,
  categoriasDoMenu,
} from "@/components/sidebar";
import { useRBAC } from "@/hooks/useRBAC";
import { useTraducaoSegura } from "@/hooks/useI18n";

interface AppSidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

export const AppSidebar = memo(function AppSidebar({
  collapsed,
}: AppSidebarProps) {
  const { isAdmin, isManager } = useRBAC();
  const { t, locale } = useTraducaoSegura();
  // Papel de cada item vem do manifesto de rotas (minRole): nada de lista
  // paralela de permissoes no menu.
  const categorias = categoriasDoMenu({ isAdmin, isManager }, { t, locale });

  return (
    <motion.aside
      data-tour="sidebar"
      id="main-nav"
      initial={false}
      animate={{ width: collapsed ? 80 : 280 }}
      transition={{ duration: 0.5, ease: [0.34, 1.56, 0.64, 1] }}
      className="h-screen bg-sidebar/70 backdrop-blur-2xl border-r border-sidebar-border/30 flex flex-col overflow-hidden shadow-[10px_0_50px_rgba(0,0,0,0.1)] relative z-50"
      /* Sem role="navigation": ja ha um <nav> aqui dentro, e dois landmarks
         de navegacao encadeados sao anunciados duas vezes pelo leitor. */
      aria-label="Menu lateral"
    >
      {/* Logo */}
      <SidebarLogo collapsed={collapsed} />

      {/* User Stats */}
      <SidebarUserStats collapsed={collapsed} />

      {/* Navigation with Categories */}
      <nav
        className="flex-1 p-2 space-y-2 overflow-y-auto scrollbar-thin"
        aria-label="Menu lateral principal"
      >
        {categorias.map((category) => (
          <SidebarNavGroup
            key={category.title}
            title={category.title}
            icon={category.icon}
            items={category.items}
            collapsed={collapsed}
            defaultOpen={category.defaultOpen}
          />
        ))}
      </nav>

      {/* Footer */}
      <SidebarFooter collapsed={collapsed} />
    </motion.aside>
  );
});
