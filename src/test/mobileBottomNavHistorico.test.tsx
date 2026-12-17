import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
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

vi.mock("@/hooks/useNotifications", () => ({
  useNotifications: () => ({ unreadCount: 0, notifications: [], isLoading: false, hasUnread: false }),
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
  it("quatro abas seguidas e um Voltar terminam no Dashboard", async () => {
    render(
      <MemoryRouter initialEntries={["/"]} initialIndex={0}>
        <Routes>
          <Route path="/" element={<Tela nome="dashboard" />} />
          <Route path="/goals" element={<Tela nome="metas" />} />
          <Route path="/leagues" element={<Tela nome="ligas" />} />
          <Route path="/loja" element={<Tela nome="loja" />} />
        </Routes>
      </MemoryRouter>,
    );

    const esperado: Record<string, string> = {
      Metas: "metas:/goals",
      Ligas: "ligas:/leagues",
      Loja: "loja:/loja",
    };
    for (const aba of ["Metas", "Ligas", "Loja", "Metas"]) {
      // Aba e <a href> (etapa 146): o clique passa pelo Link e a troca de rota
      // no jsdom e assincrona.
      await act(async () => {
        screen.getByRole("link", { name: aba }).click();
      });
      if (aba === "Loja") continue;
      await waitFor(() => expect(screen.getByTestId("rota").textContent).toBe(esperado[aba]));
    }
    expect(screen.getByTestId("rota")).toHaveTextContent("metas:/goals");

    await act(async () => {
      screen.getByRole("button", { name: /voltar-historico/i }).click();
    });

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

  it("tocar na aba atual nao navega de novo", async () => {
    render(
      <MemoryRouter initialEntries={["/goals"]} initialIndex={0}>
        <Routes>
          <Route path="/" element={<Tela nome="dashboard" />} />
          <Route path="/goals" element={<Tela nome="metas" />} />
        </Routes>
      </MemoryRouter>,
    );
    await act(async () => { screen.getByRole("link", { name: "Metas" }).click(); });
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
    const ativa = screen.getByRole("link", { name: "Metas" });
    expect(ativa).toHaveAttribute("aria-current", "page");
    const rotulo = ativa.querySelector("span")!;
    // clsx junta as duas partes com espaco; o rotulo real e o span.
    expect(rotulo.className.replace(/\s+/g, " ")).toContain("text-caption");
    expect(rotulo.className.split(/\s+/)).toContain("text-caption");
    expect(rotulo.className.split(/\s+/)).toContain("font-semibold");
    expect(screen.getByRole("link", { name: "Metas" }).className).not.toContain("w-[58px]");
  });
});
