import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { OnboardingTourProvider, useTour, type Tour } from "@/contexts/OnboardingTourContext";
import { BotaoDeAjuda } from "@/components/onboarding/BotaoDeAjuda";

/**
 * O botao de ajuda ficou solto no App e criava uma faixa vazia de ~45px no topo
 * de toda tela. Ele mora no cabecalho: o da pagina e o da tela inicial.
 */

const tourNoServidor = { concluidoNoServidor: true, carregado: true, marcarNoServidor: vi.fn() };
vi.mock("@/hooks/useTourNoServidor", () => ({ useTourConcluidoNoServidor: () => tourNoServidor }));
const semUsuario = { user: null };
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => semUsuario }));

const tour: Tour = {
  id: "t",
  name: "Tour",
  triggerOnFirstVisit: false,
  steps: [{ id: "p1", target: "#x", title: "Oi", content: "Passo" }],
};
function Cena() {
  useTour(tour);
  return <BotaoDeAjuda />;
}
const ler = (caminho: string) => readFileSync(resolve(__dirname, "../..", caminho), "utf8");

describe("botao de ajuda", () => {
  it("aparece dentro do provider quando ha tour", async () => {
    render(<MemoryRouter><OnboardingTourProvider><Cena /></OnboardingTourProvider></MemoryRouter>);
    expect(await screen.findByRole("button", { name: /ajuda e tours/i })).toBeInTheDocument();
  });

  it("fora do provider nao aparece nem quebra a tela", () => {
    const { container } = render(<BotaoDeAjuda />);
    expect(container).toBeEmptyDOMElement();
  });

  it("fica nos cabecalhos e nao solto no App", () => {
    expect(ler("src/App.tsx")).not.toContain("<TourLauncher");
    expect(ler("src/components/navigation/PageShell.tsx")).toContain("<BotaoDeAjuda />");
    // Tela inicial: no celular fica no cabecalho; no computador, onde a barra
    // ja e apertada, no rodape do menu lateral.
    expect(ler("src/components/dashboard/DashboardHeader.tsx").match(/<BotaoDeAjuda \/>/g)).toHaveLength(1);
    expect(ler("src/components/sidebar/SidebarFooter.tsx")).toContain("<BotaoDeAjuda variant=");
  });
});
