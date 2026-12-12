import { ReactNode } from "react";
import { RBACStateContext, useRBAC } from "@/hooks/useRBAC";

/**
 * RBACProvider - disponibiliza o estado RBAC para a arvore inteira.
 * Montado uma vez em `Providers`, abaixo do AuthProvider: todas as chamadas de
 * `useRBAC()` passam a ler o mesmo estado (uma consulta por sessao) em vez de
 * repetir as queries `rbac-user-roles`/`rbac-role-infos`/`rbac-permissions`.
 * Fora do provider, `useRBAC` continua consultando direto.
 */
export function RBACProvider({ children }: { children: ReactNode }) {
  const rbacState = useRBAC();

  return <RBACStateContext.Provider value={rbacState}>{children}</RBACStateContext.Provider>;
}


