import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { MobileBottomNav } from "@/components/mobile/MobileBottomNav";

vi.mock("@/hooks/useRBAC", () => ({
  useRBAC: () => ({ isAdmin: false, isManager: false, isLoading: false }),
}));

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

  it("a gaveta Mais e anunciada como dialogo modal e o Esc fecha", async () => {
    render(
      <MemoryRouter initialEntries={["/goals"]} initialIndex={0}>
        <Routes>
          <Route path="/" element={<Tela nome="dashboard" />} />
          <Route path="/goals" element={<Tela nome="metas" />} />
        </Routes>
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole("button", { name: /Mais/i }));

    // O gesto de voltar pela borda ignora overlay so com role=dialog + aria-modal;
    // o Esc fecha a gaveta por teclado.
    const gaveta = screen.getByRole("dialog");
    expect(gaveta).toHaveAttribute("aria-modal", "true");
    expect(gaveta).toHaveTextContent("Menu rápido");
    fireEvent.keyDown(gaveta, { key: "Escape" });
    // AnimatePresence mantem o painel montado durante a animacao de saida.
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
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

describe("MobileBottomNav - rotulos legiveis (etapa 95)", () => {
  it("rotulo da aba tem 12px (text-caption) e a aba ativa e anunciada", () => {
    render(
      <MemoryRouter initialEntries={["/goals"]} initialIndex={0}>
        <Routes>
          <Route path="/goals" element={<Tela nome="metas" />} />
        </Routes>
      </MemoryRouter>,
    );
    const ativa = screen.getByRole("button", { name: "Metas" });
    expect(ativa).toHaveAttribute("aria-current", "page");
    const rotulo = ativa.querySelector("span")!;
    // clsx junta as duas partes com espaco; o rotulo real e o span.
    expect(rotulo.className.replace(/\s+/g, " ")).toContain("text-caption");
    expect(rotulo.className.split(/\s+/)).toContain("text-caption");
    expect(rotulo.className.split(/\s+/)).toContain("font-semibold");
    expect(screen.getByRole("button", { name: "Metas" }).className).not.toContain("w-[58px]");
  });
});
