import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";

/**
 * Etapa 177: o tour de onboarding nao interrompe (atraso de 800ms, deep link
 * de push, dialog aberto, /auth), nao repete em outro aparelho (flag no
 * perfil) e tem "Agora nao" que adia por 7 dias.
 */

let rota = "/";
let busca = "";
let servidorConcluido = false;
let servidorCarregado = true;
const marcarNoServidor = vi.fn();

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ user: { id: "u1" }, loading: false }),
}));
vi.mock("@/hooks/useTourNoServidor", () => ({
  useTourConcluidoNoServidor: () => ({
    concluidoNoServidor: servidorConcluido,
    carregado: servidorCarregado,
    marcarNoServidor,
  }),
}));
vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react-router-dom")>()),
  useLocation: () => ({ pathname: rota, search: busca, state: null, hash: "", key: "k" }),
}));

const tour = {
  id: "dashboardTour",
  name: "Tour do painel",
  route: "/",
  triggerOnFirstVisit: true,
  steps: [{ id: "s1", target: "#x", title: "Passo 1", content: "Conteudo" }],
};

function Sonda() {
  return (
    <button
      type="button"
      onClick={() => {
        // Registra o tour no primeiro clique de um componente filho.
      }}
    >
      nada
    </button>
  );
}

import { OnboardingTourProvider, useOnboardingTour } from "@/contexts/OnboardingTourContext";

function Registrador() {
  const { registerTour, activeTour, adiarTour } = useOnboardingTour();
  return (
    <div>
      <button type="button" onClick={() => registerTour(tour)}>
        registrar
      </button>
      <button type="button" onClick={adiarTour}>
        adiar-real
      </button>
      <output data-testid="ativo">{activeTour ? activeTour.id : "nenhum"}</output>
    </div>
  );
}

function montar() {
  return render(
    <MemoryRouter initialEntries={["/"]}>
      <OnboardingTourProvider>
        <Routes>
          <Route path="*" element={<><Sonda /><Registrador /></>} />
        </Routes>
      </OnboardingTourProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  rota = "/";
  busca = "";
  servidorConcluido = false;
  servidorCarregado = true;
  marcarNoServidor.mockClear();
  window.localStorage.clear();
});

describe("tour de onboarding (etapa 177)", () => {
  it("começa só depois do atraso e quando o perfil não diz concluído", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    montar();
    await user.click(screen.getByRole("button", { name: "registrar" }));
    expect(screen.getByTestId("ativo")).toHaveTextContent("nenhum");
    act(() => {
      vi.advanceTimersByTime(900);
    });
    expect(screen.getByTestId("ativo")).toHaveTextContent("dashboardTour");
  });

  it("não inicia se o perfil já tem o tour concluído (outro aparelho)", async () => {
    servidorConcluido = true;
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    montar();
    await user.click(screen.getByRole("button", { name: "registrar" }));
    act(() => {
      vi.advanceTimersByTime(900);
    });
    expect(screen.getByTestId("ativo")).toHaveTextContent("nenhum");
  });

  it("não inicia quando a chegada veio de push/deep link", async () => {
    busca = "?from=push";
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    montar();
    await user.click(screen.getByRole("button", { name: "registrar" }));
    act(() => {
      vi.advanceTimersByTime(900);
    });
    expect(screen.getByTestId("ativo")).toHaveTextContent("nenhum");
  });

  it("não inicia em /auth", async () => {
    rota = "/auth";
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    montar();
    await user.click(screen.getByRole("button", { name: "registrar" }));
    act(() => {
      vi.advanceTimersByTime(900);
    });
    expect(screen.getByTestId("ativo")).toHaveTextContent("nenhum");
  });

  it("não inicia com dialog aberto na tela", async () => {
    const dialog = document.createElement("div");
    dialog.setAttribute("role", "dialog");
    document.body.appendChild(dialog);
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    montar();
    await user.click(screen.getByRole("button", { name: "registrar" }));
    act(() => {
      vi.advanceTimersByTime(900);
    });
    expect(screen.getByTestId("ativo")).toHaveTextContent("nenhum");
    dialog.remove();
  });

  it("Agora não adia por 7 dias e não marca como concluído no servidor", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { unmount } = montar();
    await user.click(screen.getByRole("button", { name: "registrar" }));
    act(() => {
      vi.advanceTimersByTime(900);
    });
    expect(screen.getByTestId("ativo")).toHaveTextContent("dashboardTour");
    await user.click(screen.getByRole("button", { name: "adiar-real" }));
    await waitFor(() => expect(screen.getByTestId("ativo")).toHaveTextContent("nenhum"));
    expect(marcarNoServidor).not.toHaveBeenCalled();
    unmount();

    // Recarregar o app: continua adiado.
    rota = "/";
    busca = "";
    const segunda = montar();
    await user.click(segunda.getByRole("button", { name: "registrar" }));
    act(() => {
      vi.advanceTimersByTime(900);
    });
    expect(segunda.getByTestId("ativo")).toHaveTextContent("nenhum");
  });

  it("a conclusão local fica por usuário no localStorage", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    montar();
    await user.click(screen.getByRole("button", { name: "registrar" }));
    act(() => {
      vi.advanceTimersByTime(900);
    });
    expect(window.localStorage.getItem("onboarding-tours-completed:u1")).toContain("[]");
  });
});
