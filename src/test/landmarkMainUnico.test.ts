import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

const RAIZ = process.cwd();

function arquivos(dirRel: string): string[] {
  const dir = path.join(RAIZ, dirRel);
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const rel = path.join(dirRel, e.name);
    if (e.isDirectory()) return arquivos(rel);
    return /\.tsx$/.test(e.name) ? [rel] : [];
  });
}

describe("landmark principal único (etapa 80)", () => {
  it("só o shell, a página pública de verificação e o sidebar declaram <main>", () => {
    const permitidos = new Set([
      path.join("src", "components", "navigation", "PageShell.tsx"),
      // O esqueleto de carga e fallback do Suspense da rota, que engloba o
      // PageShell: enquanto ele aparece, nenhum outro <main> esta montado.
      path.join("src", "components", "navigation", "AppShellSkeleton.tsx"),
      // Telas fora do PageShell (autenticacao, campanhas, observabilidade).
      path.join("src", "components", "navigation", "comRegiaoPrincipal.tsx"),
      path.join("src", "components", "ui", "sidebar.tsx"),
      path.join("src", "pages", "CertificateVerify.tsx"),
      // 404 fica fora do PageShell (roteamento no servidor nao pode depender do shell).
      path.join("src", "pages", "NotFound.tsx"),
    ]);
    const ofensores = [...arquivos("src/pages"), ...arquivos("src/components")]
      .filter((rel) => !permitidos.has(rel))
      // Comentarios citam "<main>" sem declarar a regiao; remove antes de procurar.
      .filter((rel) => /<main[\s>]/.test(fs.readFileSync(path.join(RAIZ, rel), "utf-8").replace(/\/\*[\s\S]*?\*\//g, "")));
    expect(ofensores).toEqual([]);
  });

  it("o shell expõe o alvo do SkipLinks e aceita foco", () => {
    const shell = fs.readFileSync(path.join(RAIZ, "src", "components", "navigation", "PageShell.tsx"), "utf-8");
    expect(shell).toContain('id="main-content"');
    expect(shell).toContain("tabIndex={-1}");
  });

  it("a troca de rota move o foco para o main", () => {
    const transicao = fs.readFileSync(path.join(RAIZ, "src", "components", "navigation", "PageTransition.tsx"), "utf-8");
    expect(transicao).toContain('getElementById("main-content")');
    expect(transicao).toContain("focus({ preventScroll: true })");
  });

  it("páginas dentro do shell não repetem min-h-screen bg-background", () => {
    const ofensores = arquivos("src/pages").filter((rel) => {
      const txt = fs.readFileSync(path.join(RAIZ, rel), "utf-8");
      // Páginas públicas montam o próprio <main id="main-content"> e podem
      // ocupar a viewport; a regra vale para quem renderiza dentro do shell.
      return /"min-h-(?:screen|dvh) bg-background/.test(txt) && !txt.includes('id="main-content"');
    });
    expect(ofensores).toEqual([]);
  });
});
