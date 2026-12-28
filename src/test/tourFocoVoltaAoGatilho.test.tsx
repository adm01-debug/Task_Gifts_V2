import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { OnboardingTourProvider, useTour, type Tour } from "@/contexts/OnboardingTourContext";
import { TourLauncher } from "@/components/onboarding/TourLauncher";
import { TourSpotlight } from "@/components/onboarding/TourSpotlight";

/**
 * Plano 190 n.109: o launcher real some enquanto o tour roda, entao o foco tem de
 * voltar para o botao novo, e nao ficar no body.
 */

// Estaveis: identidade nova a cada render vira laco nos useEffect do contexto.
const tourNoServidor = { concluidoNoServidor: false, carregado: true, marcarNoServidor: vi.fn() };
vi.mock("@/hooks/useTourNoServidor", () => ({
  useTourConcluidoNoServidor: () => tourNoServidor,
}));
const semUsuario = { user: null };
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => semUsuario }));
const haptics = { triggerHaptic: vi.fn() };
const sounds = { playSound: vi.fn() };
vi.mock("@/hooks/useHaptics", () => ({ useHaptics: () => haptics, triggerHaptic: vi.fn() }));
vi.mock("@/hooks/useFeedback", () => ({ useSoundFeedback: () => sounds }));

const tour: Tour = {
  id: "dashboard",
  name: "Tour do dashboard",
  triggerOnFirstVisit: false,
  steps: [{ id: "p1", target: "#nao-existe", title: "Bem-vindo", content: "Primeiro passo" }],
};

function Cena({ variant }: { variant: "floating" | "inline" | "minimal" }) {
  useTour(tour);
  return (
    <>
      <TourSpotlight />
      <TourLauncher variant={variant} />
    </>
  );
}

const montar = (variant: "floating" | "inline" | "minimal") =>
  render(
    <MemoryRouter>
      <OnboardingTourProvider>
        <Cena variant={variant} />
      </OnboardingTourProvider>
    </MemoryRouter>,
  );

describe("foco volta ao botao que abriu o tour", () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
  });

  it.each([
    ["minimal", /iniciar tour/i],
    ["floating", /ajuda e tours/i],
    ["inline", /tours disponíveis/i],
  ] as const)("variante %s: Esc fecha e o foco volta ao gatilho", async (variant, nome) => {
    const usuario = userEvent.setup();
    montar(variant);

    (await screen.findByRole("button", { name: nome })).focus();
    await usuario.keyboard("{Enter}");
    if (variant !== "minimal") {
      await usuario.click(await screen.findByRole("menuitem", { name: /tour do dashboard/i }));
    }

    const concluir = await screen.findByRole("button", { name: /concluir/i });
    await waitFor(() => expect(concluir).toHaveFocus());
    await usuario.keyboard("{Escape}");

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() => expect(screen.getByRole("button", { name: nome })).toHaveFocus());
  });
});
