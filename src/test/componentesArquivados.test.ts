import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { basename, join } from "node:path";

/**
 * A auditoria de blindagem achou componentes em `ui/` que ninguem importava.
 * Dois deles eram trabalho real que faltava ligar (metas da semana foram
 * implementadas); os tres abaixo eram prototipo sem fonte de dados:
 *
 *  - `daily-challenges`: so `useState` de filtro, zero consulta ao servidor,
 *    e o `AutoChallengesWidget` ja ocupa o lugar com dados reais.
 *  - `micro-quest-card`: avancava com `setInterval` ("Accelerated for demo")
 *    e disparava confetti sem gravar nada.
 *  - `toast`: primitivo Radix que nenhum arquivo importava; o `sonner` e o
 *    sistema de aviso em uso (29 arquivos).
 *
 * O conteudo esta na tag `arquivo/2026-12-26/widgets-orfaos`. Esta guarda
 * impede que voltem por acidente sem ninguem ligar.
 */

const ARQUIVADA = new Set(["daily-challenges.tsx", "micro-quest-card.tsx", "toast.tsx"]);

function arquivosDe(dir: string, acc: string[] = []): string[] {
  for (const entrada of readdirSync(dir)) {
    const completo = join(dir, entrada);
    if (statSync(completo).isDirectory()) arquivosDe(completo, acc);
    else if (/\.(ts|tsx)$/.test(entrada)) acc.push(completo);
  }
  return acc;
}

/** Etapa 164: indicadores animados sem nenhum importador. */
const EFEITOS_APAGADOS = ["AnimatedCoinsIndicator.tsx", "AnimatedFireIndicator.tsx", "AnimatedLevelIndicator.tsx"];

describe("componentes arquivados nao voltam sem uso", () => {
  it("os indicadores órfãos seguem fora de effects/", () => {
    const presentes = arquivosDe(join(process.cwd(), "src/components/effects")).map((f) => basename(f));
    for (const nome of EFEITOS_APAGADOS) expect(presentes).not.toContain(nome);
  });

  it("nenhum arquivo foi reintroduzido com o mesmo nome", () => {
    const presentes = arquivosDe(join(process.cwd(), "src/components/ui")).map((f) => basename(f));
    for (const nome of ARQUIVADA) {
      expect(presentes, `${nome} voltou: ligue-o numa tela ou reabra a decisao`).not.toContain(nome);
    }
  });

  it("o aviso do sistema segue sendo o sonner", () => {
    const fontes = arquivosDe(join(process.cwd(), "src")).filter((f) => !f.includes("/test/"));
    const usamSonner = fontes.filter((f) =>
      readFileSync(f, "utf8").includes('from "@/components/ui/sonner"'),
    );
    expect(usamSonner.length).toBeGreaterThan(10);
  });
});