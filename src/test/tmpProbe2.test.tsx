import { describe, it, expect, vi } from "vitest";
import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

vi.mock("@/components/navigation", () => ({ PageShell: ({ children }: any) => <div>{children}</div> }));
vi.mock("@/components/SEOHead", () => ({ SEOHead: () => null }));
vi.mock("@/components/SectionErrorBoundary", () => ({ SectionErrorBoundary: ({ children }: any) => <div>{children}</div> }));

function Sonda() {
  const [rows] = (globalThis as any).React.useState([{ term: "", match: "" }]);
  const validation = (globalThis as any).React.useMemo(() => (globalThis as any).VD({ title: "", description: "", departmentId: null, isActive: true }, rows), [rows]);
  return <div>{validation.valid ? "ok" : "invalido"}</div>;
}

describe("probe2", () => {
  it("render", async () => {
    const React = await import("react");
    (globalThis as any).React = React;
    const mod = await import("@/lib/memoryDeckAuthoring");
    (globalThis as any).VD = mod.validateDeckDraft;
    const c = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const r = render(
      <QueryClientProvider client={c}>
        <MemoryRouter>
          <Sonda />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    console.log("PROBE render", r.container.textContent);
    expect(r.container.textContent!.length).toBeGreaterThan(0);
  });
});
