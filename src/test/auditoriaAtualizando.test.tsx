import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AuditTable } from "@/components/audit/AuditTable";
import type { AuditLog } from "@/services/auditService";

/**
 * Etapa 66: trocar filtro/pagina nao pode esvaziar a tabela. As linhas
 * anteriores ficam visiveis e esmaecidas enquanto a nova consulta chega,
 * com uma barra fina no topo no lugar do skeleton.
 */
const registro = {
  id: "log-1",
  created_at: new Date(2026, 0, 1, 12, 0, 0).toISOString(),
  user_id: "u1",
  action: "user_login",
  entity_type: "auth",
  entity_id: "e1",
  metadata: {},
} as unknown as AuditLog;

vi.mock("@/hooks/useHaptics", () => ({ triggerHaptic: vi.fn() }));

describe("tabela de auditoria com atualizacao em curso (etapa 66)", () => {
  it("mantem as linhas anteriores e anuncia que esta atualizando", () => {
    render(<AuditTable logs={[registro]} isLoading={false} atualizando getUserName={() => "Ana"} />);

    expect(screen.getByText("Ana")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(/atualizando registros/i);
    expect(screen.getByRole("cell", { name: "Login" })).toBeInTheDocument();
  });

  it("sem atualizacao nao mostra barra nem esmaece", () => {
    const { container } = render(<AuditTable logs={[registro]} isLoading={false} getUserName={() => "Ana"} />);
    expect(screen.queryByRole("status")).toBeNull();
    expect(container.querySelector(".opacity-60")).toBeNull();
  });
});
