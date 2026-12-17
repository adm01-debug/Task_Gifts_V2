import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";

/**
 * `level_configs` tem os 20 nomes/cores de nivel e nenhuma tela lia a tabela.
 * O catalogo embutido cobre a consulta falhando; quando a tabela responde, ela manda.
 */
const catalogo = vi.hoisted(() => ({ atual: [] as { level: number; name: string; icon: string; color: string }[] }));

vi.mock("@/hooks/useNivelCatalogo", () => ({
  useNivelCatalogo: () => catalogo.atual,
}));

import { LevelUpCelebration } from "@/components/ui/level-up-celebration";
import { NIVEIS_PADRAO, nivelInfo } from "@/lib/niveis";

function montar(ui: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

describe("catalogo de niveis", () => {
  it("cobre os 20 niveis de level_configs", () => {
    expect(NIVEIS_PADRAO).toHaveLength(20);
    expect(nivelInfo(1).name).toBe("Iniciante");
    expect(nivelInfo(6).name).toBe("S\u00eanior");
    expect(nivelInfo(10).name).toBe("Campe\u00e3o");
    expect(nivelInfo(20).name).toBe("Lend\u00e1rio");
  });

  it("nao repete Lendario acima do ultimo nivel configurado", () => {
    expect(nivelInfo(21).name).toBe("N\u00edvel 21");
    expect(nivelInfo(0).name).toBe("Iniciante");
    expect(nivelInfo(6, []).name).toBe("N\u00edvel 6");
  });

  it("mostra o nome do nivel no modal de level up", () => {
    catalogo.atual = [...NIVEIS_PADRAO];
    montar(<LevelUpCelebration isOpen onClose={() => {}} previousLevel={5} newLevel={6} />);
    expect(screen.getByText("Especialista")).toBeInTheDocument();
    expect(screen.getByText("S\u00eanior")).toBeInTheDocument();
  });

  it("o catalogo do banco substitui o embutido", () => {
    catalogo.atual = [
      { level: 5, name: "Especialista Plus", icon: "", color: "#111111" },
      { level: 6, name: "Senior Plus", icon: "", color: "#222222" },
    ];
    montar(<LevelUpCelebration isOpen onClose={() => {}} previousLevel={5} newLevel={6} />);
    expect(screen.getByText("Especialista Plus")).toBeInTheDocument();
    expect(screen.getByText("Senior Plus")).toBeInTheDocument();
    expect(screen.queryByText("S\u00eanior")).not.toBeInTheDocument();
  });
});
