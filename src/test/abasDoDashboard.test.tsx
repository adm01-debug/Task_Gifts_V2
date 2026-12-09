import { beforeEach, describe, expect, it } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useDashboardTabs } from "@/components/dashboard/DashboardTabs";

/**
 * A aba do dashboard é salva em localStorage. Antes o hook lia essa preferência
 * dentro de um `useState(() => …)` usado como efeito, atualizando estado durante
 * a renderização; agora a leitura acontece no inicializador do estado.
 */
describe("useDashboardTabs", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("abre na aba salva quando ela existe", () => {
    localStorage.setItem("dashboard_active_tab", "achievements");
    const { result } = renderHook(() => useDashboardTabs());
    expect(result.current.activeTab).toBe("achievements");
  });

  it("cai em overview quando a aba salva não existe ou está vazia", () => {
    localStorage.setItem("dashboard_active_tab", "aba-que-nao-existe");
    expect(renderHook(() => useDashboardTabs()).result.current.activeTab).toBe("overview");
    localStorage.clear();
    expect(renderHook(() => useDashboardTabs()).result.current.activeTab).toBe("overview");
  });

  it("troca de aba e persiste a escolha", () => {
    const { result } = renderHook(() => useDashboardTabs());
    act(() => result.current.handleTabChange("learning"));
    expect(result.current.activeTab).toBe("learning");
    expect(localStorage.getItem("dashboard_active_tab")).toBe("learning");
  });
});
