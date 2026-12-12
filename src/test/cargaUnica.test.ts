import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const raiz = resolve(__dirname, "../..");
const ler = (caminho: string) => readFileSync(resolve(raiz, caminho), "utf8");

/**
 * Etapa 59: do splash ao conteudo passavam 4 loaders diferentes. Agora auth,
 * RBAC, chunk da rota e as paginas usam o mesmo esqueleto neutro.
 */
describe("carga unica do primeiro acesso (etapa 59)", () => {
  it("auth e RBAC usam o mesmo esqueleto, sem Loader2 proprio", () => {
    const rota = ler("src/components/rbac/ProtectedRoute.tsx");
    // Um quadro so: auth e RBAC entram na mesma condicao (`segurando`, etapa 70).
    expect(rota.match(/<AppShellSkeleton \/>/g)?.length).toBe(1);
    expect(rota).toMatch(/const carregando = authLoading \|\| \(precisaDeRBAC && rbacLoading\);/);
    expect(rota).not.toMatch(/Loader2/);
    expect(rota).not.toMatch(/min-h-(?:screen|dvh) flex items-center justify-center bg-background/);
  });

  it("o Suspense de rota cai no esqueleto, nao no splash de tela cheia", () => {
    const app = ler("src/App.tsx");
    expect(app).toMatch(/<Suspense\s+fallback=\{\s*<IndicadorAtrasado>\s*<AppShellSkeleton \/>/);
    expect(app).not.toMatch(/function PageLoader/);
    expect(app).not.toMatch(/Preparando sua experiência/);
  });

  it("as paginas com spinner proprio passam pelo esqueleto", () => {
    // Etapa 63: o esqueleto saiu do AppShell inteiro para dentro do PageShell
    // (o titulo aparece no primeiro quadro); o que vale e nao ter spinner solto.
    for (const pagina of ["src/pages/Profile.tsx", "src/pages/Duels.tsx"]) {
      const fonte = ler(pagina);
      expect(fonte, pagina).toMatch(/Skeleton/);
      expect(fonte, pagina).not.toMatch(/rounded-full border-4 border-primary border-t-transparent/);
    }
  });

  it("o esqueleto nao desenha sidebar (so / e /perfil tem) e se anuncia ao leitor de tela", () => {
    const esqueleto = ler("src/components/navigation/AppShellSkeleton.tsx");
    expect(esqueleto).not.toMatch(/className="[^"]*\bw-64\b/);
    expect(esqueleto).toMatch(/aria-hidden="true"/);
    expect(esqueleto).toMatch(/role="status"/);
    expect(esqueleto).toMatch(/sr-only/);
  });
});
