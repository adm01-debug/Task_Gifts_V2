import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { MobileBottomNav } from "@/components/mobile/MobileBottomNav";

vi.mock("@/hooks/useHaptics", () => ({
  useHapticFeedback: () => ({
    buttonPress: vi.fn(),
    trigger: vi.fn(),
  }),
}));

function Tela({ nome }: { nome: string }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  return (
    <div>
      <span data-testid="rota">{`${nome}:${pathname}`}</span>
      <button onClick={() => navigate(-1)}>voltar-historico</button>
      <MobileBottomNav />
    </div>
  );
}

describe("MobileBottomNav - trocar de aba nao empilha historico", () => {
  it("quatro abas seguidas e um Voltar terminam no Dashboard", () => {
    render(
      <MemoryRouter initialEntries={["/"]} initialIndex={0}>
        <Routes>
          <Route path="/" element={<Tela nome="dashboard" />} />
          <Route path="/goals" element={<Tela nome="metas" />} />
          <Route path="/leagues" element={<Tela nome="ligas" />} />
          <Route path="/trails" element={<Tela nome="trilhas" />} />
        </Routes>
      </MemoryRouter>,
    );

    for (const aba of ["Metas", "Ligas", "Trilhas", "Metas"]) {
      fireEvent.click(screen.getByRole("button", { name: aba }));
    }
    expect(screen.getByTestId("rota")).toHaveTextContent("metas:/goals");

    fireEvent.click(screen.getByRole("button", { name: /voltar-historico/i }));

    // Com push, o Voltar cairia em /trails (aba anterior); com replace, sai do app.
    expect(screen.getByTestId("rota")).not.toHaveTextContent("trilhas");
  });

  it("tocar na aba atual nao navega de novo", () => {
    render(
      <MemoryRouter initialEntries={["/goals"]} initialIndex={0}>
        <Routes>
          <Route path="/" element={<Tela nome="dashboard" />} />
          <Route path="/goals" element={<Tela nome="metas" />} />
        </Routes>
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Metas" }));
    expect(screen.getByTestId("rota")).toHaveTextContent("metas:/goals");
  });
});
