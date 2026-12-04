import { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { useRBAC, type AccessCheckOptions } from "@/hooks/useRBAC";
import { ShieldX } from "lucide-react";
import { AppShellSkeleton } from "@/components/navigation/AppShellSkeleton";
import { IndicadorAtrasado } from "@/components/navigation/IndicadorAtrasado";
import { Button } from "@/components/ui/button";
import { BackLink } from "@/components/navigation/BackLink";
import { useParentRoute } from "@/components/navigation/GlobalBreadcrumbs";
import { useSmartBack } from "@/hooks/useNavigationHelpers";
import { useToast } from "@/hooks/use-toast";
import { MARCA_APP } from "@/lib/routes";

const NOME_DO_PAPEL: Record<string, string> = {
  admin: "administrador",
  manager: "gestor",
  employee: "colaborador",
};

/** "Requer gestor ou administrador" a partir do que a rota pediu. */
function papelExigido({ requiredRole, requiredRoles, requiredPermission, requiredPermissions, minLevel }: AccessCheckOptions): string | null {
  const papeis = [requiredRole, ...(requiredRoles ?? [])].filter(Boolean) as string[];
  if (papeis.length) {
    return `Requer ${papeis.map((p) => NOME_DO_PAPEL[p] ?? p).join(" ou ")}.`;
  }
  const permissoes = [requiredPermission, ...(requiredPermissions ?? [])].filter(Boolean) as string[];
  if (permissoes.length) return "Sua conta não tem a permissão necessária para esta área.";
  if (minLevel !== undefined) return `Requer nível ${minLevel} ou superior.`;
  return null;
}

interface ProtectedRouteProps extends Partial<AccessCheckOptions> {
  children: ReactNode;
  redirectTo?: string;
  accessDeniedMessage?: string;
}

/**
 * ProtectedRoute - Protege rotas com verificação de autenticação e RBAC
 * 
 * @example
 * // Apenas autenticado
 * <ProtectedRoute>
 *   <Dashboard />
 * </ProtectedRoute>
 * 
 * @example
 * // Requer role admin
 * <ProtectedRoute requiredRole="admin">
 *   <AdminPanel />
 * </ProtectedRoute>
 * 
 * @example
 * // Requer permissão específica
 * <ProtectedRoute requiredPermission="reports.view">
 *   <ReportsPage />
 * </ProtectedRoute>
 * 
 * @example
 * // Requer nível mínimo 60
 * <ProtectedRoute minLevel={60}>
 *   <HRManagerPage />
 * </ProtectedRoute>
 */
export function ProtectedRoute({
  children,
  requiredRole,
  requiredRoles,
  requiredPermission,
  requiredPermissions,
  minLevel,
  requireAll = false,
  redirectTo = "/auth",
  accessDeniedMessage,
}: ProtectedRouteProps) {
  const { user, loading: authLoading } = useAuth();
  const { canAccess, isLoading: rbacLoading } = useRBAC();

  // Autenticação e RBAC compartilham o mesmo esqueleto (etapa 59): antes eram
  // dois blocos byte a byte iguais e cada um piscava um loader diferente.
  // Sessão guardada responde em <50 ms: nada aparece antes de 150 ms (etapa 70).
  if (authLoading) {
    return (
      <IndicadorAtrasado>
        <AppShellSkeleton />
      </IndicadorAtrasado>
    );
  }

  // Redirect to auth if not logged in
  if (!user) {
    const currentPath = window.location.pathname + window.location.search;
    return <Navigate to={`${redirectTo}?redirect=${encodeURIComponent(currentPath)}`} replace />;
  }

  // Determinar se precisa verificar RBAC
  const needsRBACCheck = !!(
    requiredRole || 
    requiredRoles?.length || 
    requiredPermission || 
    requiredPermissions?.length ||
    minLevel !== undefined
  );

  // Se não precisa de verificação RBAC, apenas autenticação
  if (!needsRBACCheck) {
    return <>{children}</>;
  }

  // Mesmo quadro da checagem de auth: a carga continua sem trocar de visual.
  if (rbacLoading) {
    return (
      <IndicadorAtrasado>
        <AppShellSkeleton />
      </IndicadorAtrasado>
    );
  }

  // Build access check options
  const accessOptions: AccessCheckOptions = {
    requiredRole,
    requiredRoles,
    requiredPermission,
    requiredPermissions,
    minLevel,
    requireAll,
  };

  // Check if user has required access
  const hasAccess = canAccess(accessOptions);

  if (!hasAccess) {
    return <AcessoNegado motivo={accessDeniedMessage} exigencia={papelExigido(accessOptions)} />;
  }

  return <>{children}</>;
}

/**
 * Tela de acesso negado. Mesmo texto padrao para qualquer rota restrita: dizer
 * "esta tela e de administrador" entrega a existencia de areas que a pessoa
 * nao pode ver. Oferece caminho de volta em vez de um beco sem saida.
 */
function AcessoNegado({ motivo, exigencia }: { motivo?: string; exigencia: string | null }) {
  const { goBack, canGoBack } = useSmartBack("/");
  const pai = useParentRoute(window.location.pathname);
  const { toast } = useToast();

  const solicitarAcesso = () => {
    toast({
      title: "Pedido registrado",
      description: "Fale com o administrador do " + MARCA_APP + " para liberar esta area.",
    });
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-background p-4">
      <div className="text-center max-w-md">
        <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-destructive/10 flex items-center justify-center">
          <ShieldX className="w-8 h-8 text-destructive" />
        </div>
        <h1 className="text-2xl font-bold mb-2">Acesso Negado</h1>
        <p className="text-muted-foreground mb-2">
          {motivo || "Você não tem permissão para acessar esta página."}
        </p>
        {exigencia && <p className="text-sm text-muted-foreground/80 mb-4">{exigencia}</p>}
        <div className="flex flex-col sm:flex-row gap-3 justify-center mt-6">
          {canGoBack ? (
            <Button onClick={goBack}>Voltar para onde eu estava</Button>
          ) : (
            <Button asChild>
              <a href="/">Ir para o Dashboard</a>
            </Button>
          )}
          <Button variant="outline" onClick={solicitarAcesso}>
            Solicitar acesso
          </Button>
        </div>
        {pai && canGoBack && (
          <div className="mt-4">
            <BackLink className="mx-auto w-fit" />
          </div>
        )}
      </div>
    </div>
  );
}
