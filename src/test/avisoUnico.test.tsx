import { describe, it, expect, vi, beforeEach } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const raiz = process.cwd();
function ler(p: string) {
  return readFileSync(join(raiz, p), "utf8");
}
function todos(pasta: string, acc: string[] = []): string[] {
  for (const nome of readdirSync(pasta)) {
    const p = join(pasta, nome);
    if (statSync(p).isDirectory()) todos(p, acc);
    else if (/\.(ts|tsx)$/.test(nome) && !nome.includes(".test.")) acc.push(p);
  }
  return acc;
}

const sonnerModulo = vi.hoisted(() => {
  const fn = vi.fn(() => "id");
  return {
    fn,
    toast: fn,
    success: vi.fn(() => "id"),
    error: vi.fn(() => "id"),
    warning: vi.fn(() => "id"),
    info: vi.fn(() => "id"),
    loading: vi.fn(() => "id"),
    promise: vi.fn(),
    dismiss: vi.fn(),
    custom: vi.fn(),
  };
});
vi.mock("sonner", () => {
  const toast = Object.assign(sonnerModulo.fn, {
    success: sonnerModulo.success,
    error: sonnerModulo.error,
    warning: sonnerModulo.warning,
    info: sonnerModulo.info,
    loading: sonnerModulo.loading,
    promise: sonnerModulo.promise,
    dismiss: sonnerModulo.dismiss,
    custom: sonnerModulo.custom,
  });
  return { toast };
});

describe("sistema unico de avisos (etapa 67)", () => {
  it("Providers monta um unico Toaster (Sonner)", () => {
    const providers = ler("src/components/Providers.tsx");
    const aberturas = providers.match(/<Sonner\s*\/>/g) ?? [];
    expect(aberturas).toEqual(["<Sonner />"]);
    expect(providers).not.toContain('from "@/components/ui/toaster"');
  });

  it("o Toaster antigo do Radix nao tem mais consumidores", () => {
    const consumidores = todos(join(raiz, "src"))
      .filter((f) => !f.endsWith("ui/toaster.tsx"))
      .filter((f) => /from "@\/components\/ui\/toaster"/.test(readFileSync(f, "utf8")));
    expect(consumidores).toEqual([]);
  });

  it("nenhum arquivo usa o hook useToast do Radix", () => {
    const restantes = todos(join(raiz, "src"))
      .filter((f) => !f.endsWith("hooks/use-toast.ts"))
      .filter((f) => /\buseToast\s*\(/.test(readFileSync(f, "utf8")));
    expect(restantes).toEqual([]);
  });

  it("toast fica acima da barra inferior no mobile e limita o empilhamento", () => {
    const sonner = ler("src/components/ui/sonner.tsx");
    expect(sonner).toContain('position="top-center"');
    expect(sonner).toContain("safe-area-inset-top");
    expect(sonner).toContain("visibleToasts={3}");
    expect(sonner).toContain("duration: 3000");
  });

  describe("fachada use-toast", () => {
    beforeEach(() => {
      vi.resetModules();
      Object.values(sonnerModulo).forEach((f) => f.mockClear?.());
    });

    it("erro fica 6 s e sucesso 3 s", async () => {
      const { toast } = await import("@/hooks/use-toast");
      toast({ title: "Falhou", variant: "destructive" });
      expect(sonnerModulo.error).toHaveBeenCalledWith("Falhou", expect.objectContaining({ duration: 6000 }));
      toast({ title: "Salvo", variant: "default" });
      expect(sonnerModulo.fn).toHaveBeenCalledWith("Salvo", expect.any(Object));
    });

    it("title e description continuam aparecendo", async () => {
      const { toast } = await import("@/hooks/use-toast");
      toast({ title: "Titulo", description: "Detalhe" });
      expect(sonnerModulo.fn).toHaveBeenCalledWith("Titulo", expect.objectContaining({ description: "Detalhe" }));
    });

    it("action (desfazer) e repassada", async () => {
      const { toast } = await import("@/hooks/use-toast");
      const onClick = vi.fn();
      toast({ title: "Removido", action: { label: "Desfazer", onClick } });
      expect(sonnerModulo.fn).toHaveBeenCalledWith("Removido", expect.objectContaining({
        action: { label: "Desfazer", onClick },
      }));
    });
  });
});
