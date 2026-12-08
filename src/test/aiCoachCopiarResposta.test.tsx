import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const enviarSpy = vi.hoisted(() => vi.fn(() => Promise.resolve(true)));

vi.mock("@/hooks/useAICoach", () => ({
  useAICoach: () => ({
    messages: [
      { role: "user", content: "Como delego melhor?" },
      { role: "assistant", content: "Comece pela matriz de Eisenhower." },
    ],
    suggestions: [],
    isLoading: false,
    error: null,
    sendMessage: enviarSpy,
    clearMessages: vi.fn(),
  }),
}));
vi.mock("@/hooks/useTrails", () => ({ usePublishedTrails: () => ({ data: [] }) }));
vi.mock("@/hooks/useProfiles", () => ({ useCurrentProfile: () => ({ data: null }) }));
vi.mock("@/hooks/useHaptics", () => ({ useHaptics: () => ({ vibrate: vi.fn() }), triggerHaptic: vi.fn() }));
vi.mock("@/hooks/useFeedback", () => ({ useSoundFeedback: () => ({ playSound: vi.fn() }) }));
vi.mock("@/hooks/useSoundEffects", () => ({ useSoundEffects: () => ({ playClickSound: vi.fn(), playXPSound: vi.fn() }) }));
vi.mock("@/hooks/useFormTelemetry", () => ({
  useFormTelemetry: () => ({ iniciar: vi.fn(), enviado: vi.fn(), falhou: vi.fn() }),
}));

import { AICoachDialog } from "@/components/AICoachDialog";

beforeEach(() => vi.clearAllMocks());

describe("resposta do AI coach", () => {
  it("oferece copiar a resposta e tentar de novo", () => {
    render(<AICoachDialog trigger={<button>Abrir coach</button>} />, { wrapper: MemoryRouter });

    fireEvent.click(screen.getByRole("button", { name: "Abrir coach" }));

    expect(screen.getByRole("button", { name: /Copiar resposta/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Tentar novamente/i })).toBeInTheDocument();
  });

  it("tentar de novo reenvia a ultima pergunta", () => {
    render(<AICoachDialog trigger={<button>Abrir coach</button>} />, { wrapper: MemoryRouter });

    fireEvent.click(screen.getByRole("button", { name: "Abrir coach" }));
    fireEvent.click(screen.getByRole("button", { name: /Tentar novamente/i }));

    return vi.waitFor(() => expect(enviarSpy).toHaveBeenCalledWith("Como delego melhor?"));
  });
});
