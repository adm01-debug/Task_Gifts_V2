import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Etapa 78 do plano de UX: a pagina aparecia com dois titulos (o h1 do
 * PageShell e outro h1 escrito pela propria tela). O PageShell passa a ser
 * o dono unico do h1; titulos internos viram h2.
 */
const raiz = process.cwd();

function arquivos(pasta: string, acc: string[] = []): string[] {
  for (const nome of readdirSync(pasta)) {
    const caminho = join(pasta, nome);
    if (statSync(caminho).isDirectory()) arquivos(caminho, acc);
    else if (/\.tsx$/.test(nome) && !nome.includes(".test.")) acc.push(caminho);
  }
  return acc;
}

function tags(conteudo: string, tag: string) {
  return (conteudo.match(new RegExp(`<${tag}\\b`, "g")) ?? []).length;
}

const paginas = () => arquivos(join(raiz, "src", "pages"));

describe("titulo unico por pagina", () => {
  it("paginas dentro do PageShell nao renderizam h1 proprio", () => {
    const comDoisH1 = paginas().filter((arquivo) => {
      const conteudo = readFileSync(arquivo, "utf8");
      return conteudo.includes("<PageShell") && tags(conteudo, "h1") > 1;
    });
    expect(comDoisH1.map((p) => p.replace(raiz, ""))).toEqual([]);
  });

  it("o PageShell e o dono do h1 e aceita subtitle e icon", () => {
    const shell = readFileSync(join(raiz, "src/components/navigation/PageShell.tsx"), "utf8");
    expect(tags(shell, "h1")).toBe(1);
    expect(shell).toMatch(/subtitle\?:/);
    expect(shell).toMatch(/icon\?:/);
  });

  it("as telas do aceite nao repetem o titulo no corpo", () => {
    const ler = (p: string) => readFileSync(join(raiz, "src", "pages", p), "utf8");
    expect(ler("AdminPanel.tsx")).not.toContain("Painel administrativo</h1>");
    expect(ler("ManagerDashboard.tsx")).not.toContain("Dashboard do gestor</h1>");
    expect(ler("Attendance.tsx")).not.toContain("Controle de ponto</h1>");
  });

  it("paginas com MobilePageLayout nao empilham o header do shell", () => {
    // E112: hideHeader={isMobile} tambem esconde o header onde o MobilePageLayout
    // ja mostra o titulo, sem perder o titulo no computador.
    const semFlag = paginas().filter((arquivo) => {
      const conteudo = readFileSync(arquivo, "utf8");
      return conteudo.includes("<MobilePageLayout") && conteudo.includes("<PageShell") && !conteudo.includes("hideHeader");
    });
    expect(semFlag.map((p) => p.replace(raiz, ""))).toEqual([]);
  });
});
