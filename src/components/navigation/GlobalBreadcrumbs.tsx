import { Fragment, useMemo } from "react";
import { useLocation, Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { useBreadcrumbLabels, type TitulosRegistrados } from "@/contexts/BreadcrumbLabelContext";
import {
  caminhoDoPai,
  encontrarRota,
  groupLabels,
  routeManifest,
  type RotaManifesto,
} from "@/lib/routes";

/**
 * Compatibilidade: telas antigas importavam `routeConfig` daqui.
 * A fonte agora e src/lib/routes.ts.
 */
export const routeConfig: Record<string, Omit<RotaManifesto, "parent" | "nivel"> & { parent?: string; label: string }> =
  Object.fromEntries(
    Object.entries(routeManifest).map(([path, rota]) => [
      path,
      {
        label: rota.label,
        icon: rota.icon,
        parent: rota.parent ?? undefined,
        group: rota.group,
      },
    ])
  );

export { groupLabels };

const registrosVazios: TitulosRegistrados = {};

interface ItemTrilha {
  path: string;
  label: string;
  icon?: LucideIcon;
  isLast: boolean;
}

/**
 * Cadeia de pais da rota: ["/", "/admin", "/admin/webhooks", "/admin/webhooks/:id"].
 * Rotas dinamicas usam o caminho real (substituindo :id pelo valor da URL).
 */
export function useRouteChain(pathname: string): { path: string; label: string; icon?: LucideIcon }[] {
  const registrados = useBreadcrumbLabels()?.registrados ?? registrosVazios;

  return useMemo(() => {
    const atual = encontrarRota(pathname);
    if (!atual) return [];
    const chain: { padrao: string; real: string }[] = [];
    let padrao: string | null = atual.padrao;
    const vistos = new Set<string>();
    while (padrao && routeManifest[padrao] && !vistos.has(padrao)) {
      vistos.add(padrao);
      chain.unshift({
        padrao,
        real: caminhoDoPai(padrao, padrao, pathname) ?? (padrao.includes(":") ? pathname : padrao),
      });
      padrao = routeManifest[padrao].parent;
    }
    return chain.map(({ padrao, real }) => {
      const rota = routeManifest[padrao];
      const registrado = registrados[real];
      return {
        path: real,
        label: registrado ?? (padrao.includes(":") ? rota.placeholder ?? rota.label : rota.label),
        icon: registrado ? undefined : rota.icon,
      };
    });
  }, [pathname, registrados]);
}

interface GlobalBreadcrumbsProps {
  className?: string;
  showHome?: boolean;
  showGroup?: boolean;
}

/** Caminho da tela atual com todos os pais, mais o rotulo do grupo (opcional). */
export function GlobalBreadcrumbs({ className, showHome = true, showGroup = false }: GlobalBreadcrumbsProps) {
  const location = useLocation();
  const chain = useRouteChain(location.pathname);

  const breadcrumbs = useMemo<ItemTrilha[]>(
    () =>
      chain.map((item, index) => ({
        ...item,
        isLast: index === chain.length - 1,
      })),
    [chain]
  );

  // Nada a orientar quando so existe o Dashboard.
  if (breadcrumbs.length <= 1) {
    return null;
  }

  const atual = encontrarRota(location.pathname);
  const groupLabel = atual?.rota.group ? groupLabels[atual.rota.group] : null;
  const exibidas = showHome ? breadcrumbs : breadcrumbs.filter((item) => item.path !== "/");

  if (exibidas.length === 0) return null;

  return (
    <motion.nav
      aria-label="Trilha de navegacao"
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className={cn("mb-4", className)}
    >
      <Breadcrumb>
        <BreadcrumbList>
          {showGroup && groupLabel && (
            <>
              <BreadcrumbItem>
                <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  {groupLabel}
                </span>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
            </>
          )}

          {exibidas.map((item, index) => (
            <Fragment key={item.path}>
              <BreadcrumbItem>
                {item.isLast ? (
                  <BreadcrumbPage className="flex items-center gap-1.5">
                    {item.icon && <item.icon className="h-3.5 w-3.5" aria-hidden="true" />}
                    <span>{item.label}</span>
                  </BreadcrumbPage>
                ) : (
                  <BreadcrumbLink asChild>
                    <Link
                      to={item.path}
                      className="flex min-h-6 items-center gap-1.5 hover:text-foreground transition-colors"
                    >
                      {item.icon && <item.icon className="h-3.5 w-3.5" aria-hidden="true" />}
                      <span>{item.label}</span>
                    </Link>
                  </BreadcrumbLink>
                )}
              </BreadcrumbItem>
              {index < exibidas.length - 1 && <BreadcrumbSeparator />}
            </Fragment>
          ))}
        </BreadcrumbList>
      </Breadcrumb>
    </motion.nav>
  );
}

/**
 * Pai hierarquico de uma rota (unica fonte, usada pelo botao Voltar).
 * Devolve o caminho real do pai (parametros preenchidos) e como o botao deve nomea-lo.
 */
export function useParentRoute(path: string): { parent: string; label: string } | null {
  const registrados = useBreadcrumbLabels()?.registrados ?? registrosVazios;
  const atual = encontrarRota(path);
  if (!atual || !atual.rota.parent) return null;
  const parent = caminhoDoPai(atual.padrao, atual.rota.parent, path);
  if (!parent) return null;
  const parentRota = encontrarRota(parent);
  const rotulo = registrados[parent] ?? (parentRota ? parentRota.rota.label : "Inicio");
  return { parent, label: rotulo };
}

// Hook to get current route info
export function useCurrentRoute() {
  const location = useLocation();
  const registrados = useBreadcrumbLabels()?.registrados ?? registrosVazios;

  return useMemo(() => {
    const rota = encontrarRota(location.pathname)?.rota;
    return {
      path: location.pathname,
      label: registrados[location.pathname] ?? rota?.label ?? "Pagina",
      icon: rota?.icon,
      group: rota?.group,
      groupLabel: rota?.group ? groupLabels[rota.group] : undefined,
    };
  }, [location.pathname, registrados]);
}
