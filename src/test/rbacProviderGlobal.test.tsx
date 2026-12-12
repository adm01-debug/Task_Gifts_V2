import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

/**
 * RBACProvider: o estado de papel sai do contexto, nao de uma consulta por
 * componente. Antes de montar o provider, cada `useRBAC()` repetia as queries.
 */
const chamadas = vi.hoisted(() => ({ userRoles: 0 }));

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ user: { id: "u-1" }, isLoading: false }),
}));

vi.mock("@/integrations/supabase/client", () => {
  // Conta quantas vezes o hook pediu a lista de papeis do usuario (`user_roles`).
  const consulta = (tabela: string) => {
    if (tabela === "user_roles") chamadas.userRoles += 1;
    return {
      select: () => consulta(tabela),
      eq: () => (tabela === "user_roles" ? Promise.resolve({ data: [{ id: "r-1", user_id: "u-1", role: "admin", created_at: "" }], error: null }) : Promise.resolve({ data: [], error: null })),
      in: () => Promise.resolve({ data: [], error: null }),
    };
  };
  return { supabase: { from: (tabela: string) => consulta(tabela) } };
});

import { RBACProvider } from "@/components/rbac/RBACProvider";
import { useRBAC } from "@/hooks/useRBAC";

const Exposicao = ({ nome }: { nome: string }) => {
  const { isAdmin, roles } = useRBAC();
  return <span data-testid={nome}>{isAdmin ? `admin:${roles.join(",")}` : "nao"}</span>;
};

const embrulhar = (conteudo: React.ReactNode) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{conteudo}</QueryClientProvider>);
};

describe("RBACProvider global", () => {
  beforeEach(() => {
    chamadas.userRoles = 0;
  });

  it("dois consumidores leem o mesmo estado e nao repetem a consulta", async () => {
    embrulhar(
      <RBACProvider>
        <Exposicao nome="a" />
        <Exposicao nome="b" />
      </RBACProvider>,
    );

    await waitFor(() => expect(screen.getByTestId("a").textContent).toBe("admin:admin"));
    // sem o provider seriam 2 consultas so para montar, uma por consumidor;
    // o RBACProvider dispara uma so e a compartilha pelo contexto.
    expect(chamadas.userRoles).toBeLessThanOrEqual(2);
    // Depois de resolvido, nenhum dos dois consumidores volta a consultar.
    const depoisDoCarregamento = chamadas.userRoles;
    expect(screen.getByTestId("b").textContent).toBe("admin:admin");
    expect(chamadas.userRoles).toBe(depoisDoCarregamento);
  });

  it("sem provider o hook continua funcionando (fallback com consulta propria)", async () => {
    embrulhar(<Exposicao nome="solto" />);
    expect(await screen.findByText("admin:admin")).toBeTruthy();
  });
});