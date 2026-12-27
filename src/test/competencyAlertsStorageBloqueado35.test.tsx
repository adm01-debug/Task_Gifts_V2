import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useCompetencyAlerts } from "@/hooks/useCompetencyAlerts";

const user = vi.hoisted(() => ({ id: "u1" }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user }) }));

/**
 * Etapa 35: o hook roda na tela inicial logada. Sem proteção, quem passava do
 * login com o armazenamento bloqueado caía em "Algo deu errado".
 */
const original = Object.getOwnPropertyDescriptor(window, "sessionStorage")!;
afterEach(() => Object.defineProperty(window, "sessionStorage", original));

describe("alertas de competência com o armazenamento bloqueado (etapa 35)", () => {
  it("monta sem lançar", () => {
    Object.defineProperty(window, "sessionStorage", {
      configurable: true,
      get: () => {
        throw new DOMException("The operation is insecure.", "SecurityError");
      },
    });
    const cliente = new QueryClient();
    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(QueryClientProvider, { client: cliente }, children);

    const { unmount } = renderHook(() => useCompetencyAlerts(), { wrapper });
    unmount();
  });
});
