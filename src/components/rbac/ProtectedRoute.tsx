import { ReactNode, useEffect } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { useRBAC, type AccessCheckOptions } from "@/hooks/useRBAC";
import { AppShellSkeleton } from "@/components/navigation/AppShellSkeleton";
import { IndicadorAtrasado } from "@/components/navigation/IndicadorAtrasado";
import { useMinimoVisivel } from "@/hooks/useMinimoVisivel";
import { Button } from "@/components/ui/button";
import { BackLink } from "@/components/navigation/BackLink";
import { ErrorState } from "@/components/ui/error-state";
import { useParentRoute } from "@/components/navigation/GlobalBreadcrumbs";
import { useSmartBack } from "@/hooks/useNavigationHelpers";
import { toast } from "@/components/ui/sonner";
import { MARCA_APP } from "@/lib/routes";
import { SegundoFatorGate } from "@/components/auth/SegundoFatorGate";
import { guardarDestinoOAuth, lerDestinoOAuth } from "@/lib/redirecionamentoSeguro";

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

  // Determinado antes dos retornos: auth e RBAC compartilham o mesmo quadro.
  const precisaDeRBAC = !!(
    requiredRole ||
    requiredRoles?.length ||
    requiredPermission ||
    requiredPermissions?.length ||
    minLevel !== undefined
  );

  // Autenticação e RBAC compartilham o mesmo esqueleto (etapa 59): antes eram
  // dois blocos byte a byte iguais e cada um piscava um loader diferente.
  // Sessão guardada responde em ~80 ms: nada aparece antes de 150 ms e, quando
  // aparece, fica pelo menos 400 ms na tela (etapa 70 — useMinimoVisivel).
  const carregando = authLoading || (precisaDeRBAC && rbacLoading);
  const segurando = useMinimoVisivel(carregando);

  // O login com Google volta sempre em "/": leva ao deep link guardado antes de sair.
  const { pathname } = useLocation();
  const logado = !segurando && !!user;
  const destinoOAuth = logado && pathname === "/" ? lerDestinoOAuth() : null;
  // Qualquer tela protegida aberta com sessão encerra a tentativa: quem voltou do
  // Google sem concluir e entrou com senha não pode ser puxado depois pelo "/".
  useEffect(() => {
    if (logado) guardarDestinoOAuth(null);
  }, [logado, pathname]);

  if (segurando) {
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

  if (destinoOAuth) {
    return <Navigate to={destinoOAuth} replace />;
  }

  // Sem exigência de RBAC a rota só depende da autenticação.
  if (!precisaDeRBAC) {
    return <SegundoFatorGate>{children}</SegundoFatorGate>;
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

  return <SegundoFatorGate>{children}</SegundoFatorGate>;
}

/**
 * Tela de acesso negado. Mesmo texto padrao para qualquer rota restrita: dizer
 * "esta tela e de administrador" entrega a existencia de areas que a pessoa
 * nao pode ver. Oferece caminho de volta em vez de um beco sem saida.
 */
function AcessoNegado({ motivo, exigencia }: { motivo?: string; exigencia: string | null }) {
  const { goBack, canGoBack } = useSmartBack("/");
  const pai = useParentRoute(window.location.pathname);

  const solicitarAcesso = () => {
    toast({
      title: "Pedido registrado",
      description: "Fale com o administrador do " + MARCA_APP + " para liberar esta area.",
    });
  };

  return (
    <div className="min-h-dvh flex flex-col items-center justify-center bg-background p-4">
      <ErrorState
        variant="forbidden"
        title="Acesso negado"
        description={
          <>
            <span className="block">{motivo || "Você não tem permissão para acessar esta página."}</span>
            {exigencia && <span className="mt-1 block text-caption text-muted-foreground">{exigencia}</span>}
          </>
        }
        onRetry={solicitarAcesso}
        retryLabel="Solicitar acesso"
        homeTo={canGoBack ? undefined : "/"}
        homeLabel="Ir para o início"
        className="min-h-0 max-w-md"
      >
        {canGoBack && (
          <div className="mt-4 flex flex-col items-center gap-2">
            <Button onClick={goBack}>Voltar para onde eu estava</Button>
            {pai && <BackLink className="mx-auto w-fit" />}
          </div>
        )}
      </ErrorState>
    </div>
  );
}
