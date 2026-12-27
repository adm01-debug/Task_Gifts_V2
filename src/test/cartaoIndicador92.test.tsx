import { describe, expect, it, vi } from "vitest";
import { render } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { TrendingUp } from "lucide-react";
import fs from "node:fs";
import path from "node:path";
import { StatCard } from "@/components/ui/stat-card";
import CampaignHistory from "@/pages/CampaignHistory";

vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: null }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/hooks/useHaptics", () => ({ useHapticFeedback: () => ({ buttonPress: vi.fn() }) }));

/**
 * E092 do PLANO-150: havia 16 copias de "numero com rotulo" desenhadas cada
 * uma do seu jeito. O desenho passou a ser um so (`ui/stat-card`) e as telas
 * continuam chamando pelo nome antigo. Aqui se garante o minimo do contrato e
 * que a consolidacao nao regrediu.
 */

const RAIZ = path.resolve(__dirname, "..", "..");

describe("E092 cartao de indicador", () => {
  it("mostra rotulo, valor e dica no mesmo bloco", () => {
    const { getByText } = render(
      <StatCard label="Chamados abertos" value="12" hint="ontem eram 9" />,
    );
    const rotulo = getByText("Chamados abertos");
    const valor = getByText("12");
    expect(getByText("ontem eram 9")).toBeTruthy();
    expect(rotulo.closest("[data-indicador]")).toBe(valor.closest("[data-indicador]"));
  });

  it("pinta a variacao pelo tom pedido", () => {
    const { getByText, rerender } = render(
      <StatCard label="Vendas" value="40" trend={{ value: "+8%", tone: "positive" }} />,
    );
    expect(getByText("+8%").className).toContain("success");
    rerender(<StatCard label="Vendas" value="40" trend={{ value: "-3%", tone: "negative" }} />);
    expect(getByText("-3%").className).toContain("destructive");
  });

  it("nao deixa a barra de meta passar de 0 a 100", () => {
    const { getByRole, rerender } = render(
      <StatCard label="Meta" value="9" progress={{ value: 180, label: "Meta: 5" }} />,
    );
    expect(getByRole("progressbar").getAttribute("aria-valuenow")).toBe("100");
    rerender(<StatCard label="Meta" value="9" progress={{ value: -4, label: "Meta: 5" }} />);
    expect(getByRole("progressbar").getAttribute("aria-valuenow")).toBe("0");
  });

  it("troca o numero por bloco vazio enquanto carrega", () => {
    const { queryByText } = render(<StatCard label="Alunos" value="87" loading />);
    expect(queryByText("87")).toBeNull();
  });

  it("variante plano continua sendo o mesmo indicador, so sem destaque", () => {
    const { container } = render(
      <StatCard label="Acertos" value="6" variant="plano" icon={<TrendingUp />} />,
    );
    const cartao = container.querySelector("[data-indicador]");
    expect(cartao).not.toBeNull();
    expect(cartao!.className).toContain("p-3");
  });

  it("o resumo do historico de campanhas usa o cartao unico", () => {
    const { getByText } = render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <CampaignHistory />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    for (const rotulo of ["Metas batidas", "XP conquistado", "Moedas", "Pódios (Top 3)"]) {
      expect(getByText(rotulo).closest("[data-indicador]"), rotulo).not.toBeNull();
    }
  });

  it("nenhuma tela volta a desenhar o proprio cartao de numero", () => {
    const copias = /^\s*(export\s+)?(const|function)\s+(KPICard|StatCard|MetricCard|Metric|Stat|Kpi|MiniStat|StatBox)\b/;
    const ofensores: string[] = [];
    const varrer = (dir: string) => {
      for (const entrada of fs.readdirSync(dir, { withFileTypes: true })) {
        const completo = path.join(dir, entrada.name);
        if (entrada.isDirectory()) {
          if (entrada.name === "ui") continue;
          if (path.join(dir, entrada.name) === path.join(RAIZ, "src", "stories")) continue;
          varrer(completo);
          continue;
        }
        if (!/\.tsx?$/.test(entrada.name) || /\.test\./.test(entrada.name)) continue;
        /* O StatsGrid da Home ficou fora da E092, por decisao do plano. */
        if (entrada.name === "StatsGrid.tsx") continue;
        const rel = path.relative(RAIZ, completo).split(path.sep).join("/");
        const texto = fs.readFileSync(completo, "utf8");
        for (const [indice, linha] of texto.split("\n").entries()) {
          if (copias.test(linha) && !texto.includes('from "@/components/ui/stat-card"')) {
            ofensores.push(`${rel}:${indice + 1}`);
          }
        }
      }
    };
    varrer(path.join(RAIZ, "src"));
    expect(ofensores).toEqual([]);
  });
});