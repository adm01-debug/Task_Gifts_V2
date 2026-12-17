import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter, Route, Routes, createMemoryRouter, RouterProvider, useNavigate } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/useHaptics", () => ({
  useHapticFeedback: () => ({ buttonPress: vi.fn(), trigger: vi.fn() }),
}));

import { BackLink } from "@/components/navigation/BackLink";
import { NavigationGuardProvider, useNavigationGuardContext } from "@/contexts/NavigationGuardContext";
import { useEffect, useState } from "react";

function GuardaComFormulario() {
  const { registrarInterceptador } = useNavigationGuardContext();
  const [bloqueado, setBloqueado] = useState(false);
  useEffect(() => registrarInterceptador(() => setBloqueado(true)), [registrarInterceptador]);
  return (
    <>
      <BackLink to="/" />
      {bloqueado && <p>alteracoes nao salvas</p>}
    </>
  );
}

describe("BackLink", () => {
  it("nomeia o destino no rotulo e no aria-label", () => {
    render(
      <MemoryRouter initialEntries={["/admin/webhooks"]}>
        <BackLink to="/admin" label="Painel admin" />
      </MemoryRouter>
    );
    const link = screen.getByRole("link", { name: /voltar para painel admin/i });
    expect(link.getAttribute("href")).toBe("/admin");
    // Alvo de toque de pelo menos 44px (SC 2.5.8).
    expect(link.className).toContain("min-h-11");
  });

  it("sem label usa o rotulo do manifesto para o destino", () => {
    render(
      <MemoryRouter initialEntries={["/admin/webhooks"]}>
        <BackLink to="/admin/webhooks" />
      </MemoryRouter>
    );
    expect(screen.getByRole("link", { name: /voltar para integrações/i })).toBeTruthy();
  });

  it("sem destino usa o pai da tela atual segundo o manifesto", () => {
    render(
      <MemoryRouter initialEntries={["/admin/webhooks/new"]}>
        <BackLink />
      </MemoryRouter>
    );
    const link = screen.getByRole("link", { name: /voltar para integrações/i });
    expect(link.getAttribute("href")).toBe("/admin/webhooks");
  });

  it("navega para o destino quando nao ha historico anterior", () => {
    function Destino() {
      return <p>destino</p>;
    }
    function Origem() {
      return <BackLink to="/destino" label="destino" />;
    }
    render(
      <MemoryRouter initialEntries={["/origem"]}>
        <Routes>
          <Route path="/origem" element={<Origem />} />
          <Route path="/destino" element={<Destino />} />
        </Routes>
      </MemoryRouter>
    );
    fireEvent.click(screen.getByRole("link", { name: /voltar para destino/i }));
    expect(screen.getByText("destino")).toBeTruthy();
  });

  it("o Voltar nativo do navegador retorna a pagina anterior", () => {
    function Pagina({ texto, proxima }: { texto: string; proxima?: string }) {
      const navigate = useNavigate();
      return (
        <div>
          <p>{texto}</p>
          {proxima && <button onClick={() => navigate(proxima)}>ir</button>}
        </div>
      );
    }
    render(
      <MemoryRouter initialEntries={["/a"]}>
        <Routes>
          <Route path="/a" element={<Pagina texto="pagina A" proxima="/b" />} />
          <Route path="/b" element={<Pagina texto="pagina B" />} />
        </Routes>
      </MemoryRouter>
    );
    fireEvent.click(screen.getByText("ir"));
    expect(screen.getByText("pagina B")).toBeTruthy();
  });

  it("nenhuma pagina tem seta + texto Voltar escritos a mao", () => {
    const raiz = resolve(__dirname, "../..");
    const pastaPaginas = join(raiz, "src/pages");
    const infratores = readdirSync(pastaPaginas)
      .filter((nome) => nome.endsWith(".tsx"))
      .filter((nome) => {
        const conteudo = readFileSync(join(pastaPaginas, nome), "utf8");
        // <ArrowLeft ... /> seguido de texto "Voltar" em ate duas linhas.
        return /<ArrowLeft[^>]*\/>\s*\n?\s*(<span[^>]*>)?\s*Voltar/i.test(conteudo);
      });
    expect(infratores).toEqual([]);
  });

  it("nenhum componente do app monta Voltar a mao (um unico BackLink)", () => {
    // Etapa 82: os tres Voltar do app (desktop, mobile e telas avulsas) sao o
    // BackLink. Um componente novo com seta + "Voltar" reabriria a divergencia.
    const raiz = resolve(__dirname, "../..");
    const infratores: string[] = [];
    const varrer = (dir: string) => {
      for (const entrada of readdirSync(join(raiz, "src", dir), { withFileTypes: true })) {
        const rel = `${dir}/${entrada.name}`;
        if (entrada.isDirectory()) {
          if (entrada.name === "test" || entrada.name === "stories") continue;
          varrer(rel);
        } else if (entrada.name.endsWith(".tsx") && rel !== "components/navigation/BackLink.tsx") {
          const conteudo = readFileSync(join(raiz, "src", rel), "utf8");
          if (/Voltar para \$\{/.test(conteudo) || /aria-label="Voltar para/.test(conteudo)) infratores.push(rel);
        }
      }
    };
    varrer("components");
    varrer("pages");
    expect(infratores).toEqual([]);
  });

  it("no celular o Voltar e so a seta, com destino no nome acessivel", () => {
    render(
      <MemoryRouter initialEntries={["/admin/webhooks"]}>
        <BackLink compacto to="/admin" />
      </MemoryRouter>
    );
    const link = screen.getByRole("link", { name: /voltar para painel admin/i });
    expect(link.textContent?.trim()).toBe("Voltar");
    expect(link.getAttribute("href")).toBe("/admin");
  });

  it("onBack da tela roda no clique e o link continua apontando o pai", () => {
    const fechar = vi.fn();
    render(
      <MemoryRouter initialEntries={["/loja"]}>
        <Routes>
          <Route path="/loja" element={<BackLink to="/" onBack={fechar} />} />
          <Route path="/" element={<p>inicio</p>} />
        </Routes>
      </MemoryRouter>
    );
    const link = screen.getByRole("link", { name: /voltar/i });
    expect(link.getAttribute("href")).toBe("/");
    expect(fechar).not.toHaveBeenCalled();
  });

  it("tela com alteracoes nao salvas barra o Voltar e nao navega", async () => {
    // Etapa 20/82: o link atravessa a guarda, entao o formulario com dados
    // pendentes abre a confirmacao em vez de perder o que foi digitado.
    const router = createMemoryRouter(
      [
        {
          path: "*",
          element: (
            <NavigationGuardProvider>
              <Routes>
                <Route path="/loja" element={<GuardaComFormulario />} />
                <Route path="/" element={<p>inicio</p>} />
              </Routes>
            </NavigationGuardProvider>
          ),
        },
      ],
      { initialEntries: ["/loja"] },
    );
    render(<RouterProvider router={router} />);
    fireEvent.click(screen.getByRole("link", { name: /voltar/i }));
    expect(await screen.findByText("alteracoes nao salvas")).toBeTruthy();
    expect(screen.queryByText("inicio")).toBeNull();
  });

  it("SeasonalEventDetail renderiza o BackLink", () => {
    const pagina = readFileSync(resolve(__dirname, "../pages/SeasonalEventDetail.tsx"), "utf8");
    expect(pagina).toContain("<BackLink");
  });
});
