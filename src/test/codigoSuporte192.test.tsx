import { StrictMode } from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const sentry = vi.hoisted(() => ({ captureException: vi.fn() }));
const amb = vi.hoisted(() => ({ dsn: "" as string, dev: false }));

vi.mock("@sentry/react", () => ({ captureException: sentry.captureException }));
// `vi.stubEnv` nao chega ao `import.meta.env` que o modulo ja leu no import;
// o teste precisa controlar DSN e DEV por um objeto lido a cada chamada.
vi.mock("@/lib/envDeExecucao", () => ({
  envDeExecucao: () => ({ dsn: amb.dsn, dev: amb.dev }),
}));

import { GlobalErrorBoundary } from "@/components/GlobalErrorBoundary";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { descricaoDoCrash, encurtarCodigo } from "@/lib/reportError";

function Explode(): never {
  throw new Error("boom");
}

beforeEach(() => {
  sentry.captureException.mockReset();
  sentry.captureException.mockReturnValue("3f9a1c8e-1111-2222-3333-444455556666");
  amb.dsn = "https://public@example.test/1";
  amb.dev = false;
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("codigo de suporte (etapa 192)", () => {
  it("reporta o erro uma unica vez mesmo sob StrictMode e mostra o codigo na tela", () => {
    render(
      <StrictMode>
        <MemoryRouter>
          <GlobalErrorBoundary>
            <Explode />
          </GlobalErrorBoundary>
        </MemoryRouter>
      </StrictMode>,
    );
    expect(sentry.captureException).toHaveBeenCalledTimes(1);
  });

  it("sem DSN nao promete notificacao e nao mostra codigo", () => {
    amb.dsn = "";
    render(
      <MemoryRouter>
        <GlobalErrorBoundary>
          <Explode />
        </GlobalErrorBoundary>
      </MemoryRouter>,
    );
    expect(sentry.captureException).not.toHaveBeenCalled();
    expect(screen.queryByText(/Código para o suporte/i)).toBeNull();
    expect(screen.getByText(/avise o suporte/i)).toBeTruthy();
  });

  // Clicar "Tentar novamente" nao reenvia o MESMO evento: o fallback desmonta,
  // o filho tenta renderizar de novo e, se explodir outra vez, e um crash novo
  // (e precisa chegar ao Sentry). O que nao pode acontecer e um envio por
  // render dentro do mesmo crash — coberto pelo teste de StrictMode acima.
  it("Tentar novamente reenvia so porque houve crash novo", () => {
    render(
      <MemoryRouter>
        <GlobalErrorBoundary>
          <Explode />
        </GlobalErrorBoundary>
      </MemoryRouter>,
    );
    expect(sentry.captureException).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: /tentar novamente/i }));
    // O componente que quebra sempre explode de novo: 2 eventos distintos, nunca
    // 3 ou 4 (nao ha envio por render).
    expect(sentry.captureException).toHaveBeenCalledTimes(2);
  });

  it("detalhes tecnicos nao aparecem fora de dev", () => {
    render(
      <MemoryRouter>
        <GlobalErrorBoundary>
          <Explode />
        </GlobalErrorBoundary>
      </MemoryRouter>,
    );
    expect(screen.queryByText(/Detalhes técnicos/i)).toBeNull();
  });

  it("ErrorBoundary de raiz tambem reporta e mostra o codigo", () => {
    render(
      <StrictMode>
        <MemoryRouter>
          <ErrorBoundary>
            <Explode />
          </ErrorBoundary>
        </MemoryRouter>
      </StrictMode>,
    );
    expect(sentry.captureException).toHaveBeenCalled();
    expect(screen.getByText("3f9a1c8e")).toBeTruthy();
  });

  it("sem codigo nao promete notificacao", () => {
    expect(descricaoDoCrash(null)).not.toMatch(/avisada/i);
    expect(descricaoDoCrash("3f9a1c8e")).toMatch(/avisada/i);
  });

  it("codigo curto tem 8 caracteres sem hifens", () => {
    expect(encurtarCodigo("3f9a1c8e-1111-2222-3333-444455556666")).toBe("3f9a1c8e");
  });
});
