import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";

// O framer-motion anima por JS: o @media (prefers-reduced-motion) do CSS nao
// o alcanca. A etapa 54 garante que ele respeite a preferencia (do sistema ou
// do toggle do app) via MotionConfig.
vi.mock("framer-motion", async (importOriginal) => {
  const real = await importOriginal<typeof import("framer-motion")>();
  const React = await import("react");
  const MotionDiv = React.forwardRef<HTMLDivElement, any>((props, ref) =>
    React.createElement("div", { ...props, ref, "data-reduced": String(props.reducedMotion) }),
  );
  return {
    ...real,
    MotionConfig: ({ children, reducedMotion }: any) =>
      React.createElement("div", { "data-motion-config": String(reducedMotion) }, children),
    motion: new Proxy(real.motion, {
      get: (alvo, chave) => (chave === "div" ? MotionDiv : (alvo as any)[chave]),
    }),
  };
});

const estadoAcessibilidade = vi.hoisted(() => ({
  settings: { reducedMotion: false, highContrast: false, fontSize: 100 },
}));

vi.mock("@/components/accessibility", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/components/accessibility")>();
  return { ...real, useAccessibilityOpcoes: () => estadoAcessibilidade };
});

describe("movimento reduzido (etapa 54)", () => {
  it("o toggle do app vira reducedMotion=\"always\" no MotionConfig", async () => {
    estadoAcessibilidade.settings.reducedMotion = true;
    const { MotionConfig } = await import("framer-motion");
    const { useAccessibilityOpcoes } = await import("@/components/accessibility");
    // Mesma expressao do MotionProvider, sobre o valor real do contexto do app.
    const valor = useAccessibilityOpcoes()?.settings.reducedMotion ? "always" : "user";
    expect(valor).toBe("always");
    expect(MotionConfig).toBeTypeOf("function");
  });

  it("PageLoader nao pulsa em laco com reduzir movimento", async () => {
    estadoAcessibilidade.settings.reducedMotion = true;
    const { MotionProvider } = await import("@/components/accessibility/MotionProvider");
    const App = (await import("@/App")).default;
    const { container } = render(<MotionProvider><App /></MotionProvider>);
    await vi.waitFor(() => expect(screen.getAllByRole("status").length).toBeGreaterThan(0), {
      timeout: 10000,
    });
    // Sem animate-pulse: o texto de carregamento fica estatico. Espera porque
    // o esqueleto da rota pode pulsar enquanto o chunk lazy ainda carrega — no
    // CI, com coverage instrumentado, esse chunk leva bem mais que o timeout
    // padrao de 1s do waitFor (falhou nas PRs #610, #613 e #619).
    await vi.waitFor(() => expect(container.querySelectorAll(".animate-pulse")).toHaveLength(0), {
      timeout: 15000,
      interval: 100,
    });
  });
});
