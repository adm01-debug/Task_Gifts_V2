import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter, Routes, Route, useLocation } from "react-router-dom";
import { useUrlState } from "@/hooks/useUrlState";

const ABAS = ["overview", "users", "seguranca"] as const;

function Painel() {
  const [aba, setAba] = useUrlState("tab", "overview", ABAS);
  const { search } = useLocation();
  return (
    <div>
      <span data-testid="aba">{aba}</span>
      <span data-testid="busca">{search}</span>
      {ABAS.map((a) => (
        <button key={a} onClick={() => setAba(a)}>{a}</button>
      ))}
    </div>
  );
}

function montar(url: string) {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/admin" element={<Painel />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("useUrlState", () => {
  it("abre na aba da URL (deep link)", () => {
    montar("/admin?tab=seguranca");
    expect(screen.getByTestId("aba")).toHaveTextContent("seguranca");
  });

  it("valor invalido na URL cai no padrao", () => {
    montar("/admin?tab=nao-existe");
    expect(screen.getByTestId("aba")).toHaveTextContent("overview");
  });

  it("trocar de aba atualiza a query", () => {
    montar("/admin");
    fireEvent.click(screen.getByRole("button", { name: "users" }));
    expect(screen.getByTestId("busca")).toHaveTextContent("?tab=users");
  });

  it("voltar ao padrao limpa a query", () => {
    montar("/admin?tab=users");
    fireEvent.click(screen.getByRole("button", { name: "overview" }));
    expect(screen.getByTestId("busca")).toHaveTextContent("");
  });
});
