import { describe, expect, it, vi } from "vitest";

vi.mock("react-dom/client", () => ({ createRoot: () => ({ render: () => {} }) }));
vi.mock("@/App.tsx", () => ({ default: () => null }));

/**
 * Etapas 60/186: o main.tsx tinha um segundo ouvinte de `vite:preloadError`
 * com `preventDefault`, que fazia o `import()` quebrado resolver `undefined`.
 */
describe("boot não engole o erro de chunk (etapa 186)", () => {
  it("importar o main não cancela o vite:preloadError", async () => {
    await import("@/main");
    const evento = new Event("vite:preloadError", { cancelable: true });
    window.dispatchEvent(evento);
    expect(evento.defaultPrevented).toBe(false);
  });
});
