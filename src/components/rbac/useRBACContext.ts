import { useContext } from "react";
import { RBACStateContext, type RBACStateValue } from "@/hooks/useRBAC";

/**
 * useRBACContext - le o estado RBAC do provider.
 * Exige o `RBACProvider`; quem aceita rodar fora dele usa `useRBAC()`.
 */
export function useRBACContext(): RBACStateValue {
  const context = useContext(RBACStateContext);

  if (!context) {
    throw new Error("useRBACContext must be used within a RBACProvider");
  }

  return context;
}
