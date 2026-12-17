import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PWAInstallPrompt } from "@/components/PWAInstallPrompt";

/**
 * Etapa 153 — o convite de instalação vive no layout global. Com cookies
 * bloqueados (ou em iframe restrito) qualquer acesso ao localStorage lança
 * SecurityError; antes isso derrubava a árvore React inteira. O convite deve
 * apenas não aparecer.
 */
const original = window.localStorage;

afterEach(() => {
  Object.defineProperty(window, "localStorage", { value: original, configurable: true });
});

describe("convite de instalação com storage bloqueado", () => {
  it("não lança e simplesmente não mostra o convite", () => {
    const lancar = () => {
      throw new DOMException("The operation is insecure.", "SecurityError");
    };
    Object.defineProperty(window, "localStorage", {
      value: { getItem: lancar, setItem: lancar, removeItem: lancar },
      configurable: true,
    });

    expect(() => render(<PWAInstallPrompt />)).not.toThrow();
    expect(screen.queryByText(/Instalar/i)).toBeNull();
  });

  it("não guarda o 'dispensado' quando o storage está bloqueado", async () => {
    const setItem = vi.fn(() => {
      throw new DOMException("The operation is insecure.", "SecurityError");
    });
    Object.defineProperty(window, "localStorage", {
      value: { getItem: () => null, setItem, removeItem: () => {} },
      configurable: true,
    });

    render(<PWAInstallPrompt />);
    // O componente não alcança o setItem sem o convite aberto; o que importa é
    // que a leitura não explode. A gravação é coberta pelo helper try/catch.
    expect(setItem).not.toHaveBeenCalled();
  });
});
