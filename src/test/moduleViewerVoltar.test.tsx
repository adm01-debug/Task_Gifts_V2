import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import ModuleViewer from "@/components/lms/ModuleViewer";
import type { TrailModule } from "@/services/trailsService";

vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u1" } }) }));
// framer-motion nao interfere: renderiza os elementos normalmente.
vi.mock("framer-motion", async () => {
  const React = await import("react");
  return {
    motion: new Proxy(
      {},
      {
        get: () => (props: Record<string, unknown>) => {
          const { initial, animate, exit: _exit, layout, ...rest } = props as Record<string, unknown>;
          void initial; void animate; void layout;
          return React.createElement("div", rest);
        },
      },
    ),
    AnimatePresence: ({ children }: { children?: React.ReactNode }) => React.createElement(React.Fragment, null, children),
  };
});

const modulo = (extra: Partial<TrailModule> = {}): TrailModule =>
  ({
    id: "m1",
    trail_id: "t1",
    title: "Modulo 3",
    description: "Descricao",
    content_type: "quiz",
    content: {
      questions: [
        { question: "Q1?", options: ["a", "b"], correct: 0 },
        { question: "Q2?", options: ["a", "b"], correct: 1 },
      ],
    },
    video_url: null,
    xp_reward: 50,
    duration_minutes: 5,
    order_index: 2,
    ...extra,
  }) as unknown as TrailModule;

beforeEach(() => {
  window.localStorage.clear();
});

describe("ModuleViewer - Voltar a trilha", () => {
  it("o botao de fechar tem nome acessivel e atalho Esc declarado", () => {
    render(
      <ModuleViewer module={modulo({ content_type: "text", content: { text: "oi" } })} onComplete={vi.fn()} onClose={vi.fn()} />,
    );
    const botao = screen.getByRole("button", { name: /voltar a trilha/i });
    expect(botao).toHaveAttribute("aria-keyshortcuts", "Escape");
  });

  it("concluir mostra a tela final com Proximo e nao fecha sozinho", async () => {
    const onClose = vi.fn();
    const onComplete = vi.fn();
    const onNext = vi.fn();
    render(
      <ModuleViewer
        module={modulo({ content_type: "text", content: { text: "conteudo" } })}
        onComplete={onComplete}
        onClose={onClose}
        nextModuleTitle="Modulo 4"
        onNext={onNext}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /confirmar leitura/i }));

    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
    const proximo = await screen.findByRole("button", { name: (n: string) => /ximo/i.test(n) && /Modulo 4/i.test(n) });
    fireEvent.click(proximo);
    expect(onNext).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
  });

  it("sem proximo modulo a tela final so oferece voltar a trilha", async () => {
    const onClose = vi.fn();
    render(
      <ModuleViewer
        module={modulo({ content_type: "text", content: { text: "conteudo" } })}
        onComplete={vi.fn()}
        onClose={onClose}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /confirmar leitura/i }));
    await screen.findByText((_, el) => el?.tagName === "H3" && /conclu/i.test(el.textContent ?? ""));
    expect(screen.queryByRole("button", { name: (n: string) => /ximo/i.test(n) })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /^voltar a trilha$/i }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("sair de quiz com resposta marcada pede confirmacao antes de fechar", async () => {
    const onClose = vi.fn();
    render(<ModuleViewer module={modulo()} onComplete={vi.fn()} onClose={onClose} />);

    fireEvent.click(await screen.findByRole("radio", { name: "a" }));
    fireEvent.click(screen.getByRole("button", { name: /voltar a trilha/i }));

    await screen.findByRole("alertdialog");
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: /sair e retomar depois/i }));
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it("quiz sem resposta marcada fecha direto, sem perguntar", async () => {
    const onClose = vi.fn();
    render(<ModuleViewer module={modulo()} onComplete={vi.fn()} onClose={onClose} />);
    await screen.findByText("Q1?");
    fireEvent.click(screen.getByRole("button", { name: /voltar a trilha/i }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("ESC tambem passa pela confirmacao", async () => {
    const onClose = vi.fn();
    render(<ModuleViewer module={modulo()} onComplete={vi.fn()} onClose={onClose} />);
    fireEvent.click(await screen.findByRole("radio", { name: "a" }));
    fireEvent.keyDown(document, { key: "Escape" });
    await screen.findByRole("alertdialog");
    expect(onClose).not.toHaveBeenCalled();
  });
});
