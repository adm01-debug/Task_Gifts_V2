import { describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import { BrowserRouter, Link, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { useHistoryModal } from "@/hooks/useHistoryModal";

/** Etapa 180: Voltar do celular fecha o modal; fechar pelo X nao deixa entrada extra. */

function Tela({ aberto, aoFechar }: { aberto: boolean; aoFechar: () => void }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { fechar } = useHistoryModal(aberto, aoFechar, { id: "teste-modal" });
  return (
    <div>
      <span data-testid="rota">{location.pathname}</span>
      <button onClick={fechar}>Fechar pelo X</button>
      <Link to="/outra">Ir para outra</Link>
      <button onClick={() => navigate("/outra")}>Ir para outra (navigate)</button>
    </div>
  );
}

/**
 * Monta ja' dentro da loja, com a pagina anterior empilhada pelo proprio
 * router (BrowserRouter nao escreve em window.history no jsdom).
 */
async function montar(aberto: boolean) {
  window.history.replaceState(null, "", "/");
  const aoFechar = vi.fn();
  const utilitarios = render(
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Link to="/loja">Entrar na loja</Link>} />
        <Route path="/loja" element={<Tela aberto={aberto} aoFechar={aoFechar} />} />
        <Route path="/outra" element={<span>outra pagina</span>} />
      </Routes>
    </BrowserRouter>,
  );
  await act(async () => {
    screen.getByRole("link", { name: "Entrar na loja" }).click();
    await new Promise((r) => setTimeout(r, 30));
  });
  return { ...utilitarios, aoFechar };
}

/** Espera o jsdom aplicar a volta e o react-router reagir. */
async function voltar() {
  window.history.back();
  await act(async () => {
    await new Promise((r) => setTimeout(r, 50));
  });
}

describe("historico do modal no celular (etapa 180)", () => {
  it("abrir o modal empilha uma entrada no historico", async () => {
    const { aoFechar } = await montar(true);
    // Continua na mesma rota: a entrada e' so' para o Voltar fechar o modal.
    expect(screen.getByTestId("rota")).toHaveTextContent("/loja");
    expect(window.history.state?.usr?.tgModal).toBe("teste-modal");
    expect(aoFechar).not.toHaveBeenCalled();
  });

  it("Voltar com o modal aberto fecha o modal e nao sai da pagina", async () => {
    const { aoFechar } = await montar(true);
    await voltar();
    expect(aoFechar).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("rota")).toHaveTextContent("/loja");
  });

  it("fechar pelo X consome a entrada, sem sobrar Voltar extra", async () => {
    const { aoFechar } = await montar(true);
    await act(async () => {
      screen.getByRole("button", { name: "Fechar pelo X" }).click();
      await new Promise((r) => setTimeout(r, 50));
    });
    // O X consome a entrada pelo historico: nao ha' chamada extra de fechamento.
    expect(aoFechar).not.toHaveBeenCalled();
    // Sem entrada orfa: o primeiro Voltar vai para a pagina anterior, nao some.
    await voltar();
    expect(screen.getByText("Entrar na loja")).toBeInTheDocument();
  });

  it("modal fechado nao empilha entrada", async () => {
    const { aoFechar } = await montar(false);
    expect(window.history.state?.usr?.tgModal).toBeUndefined();
    await voltar();
    expect(screen.getByText("Entrar na loja")).toBeInTheDocument();
    expect(aoFechar).not.toHaveBeenCalled();
  });
});
