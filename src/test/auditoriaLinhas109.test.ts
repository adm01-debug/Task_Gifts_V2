import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const ler = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8");

describe("Tabela de auditoria cabe na primeira tela (E109)", () => {
  const tabela = ler("src/components/audit/AuditTable.tsx");
  const pagina = ler("src/pages/AuditLogs.tsx");
  const filtros = ler("src/components/audit/AuditFilters.tsx");

  it("a data não quebra em duas linhas", () => {
    expect(tabela).not.toContain("font-mono text-sm");
    expect(tabela).toContain('whitespace-nowrap py-2 text-sm tabular-nums');
    expect(tabela).toContain('<TableHead className="w-[190px]">Data/Hora</TableHead>');
  });

  it("nome longo é cortado em 180 px e mantém o nome inteiro no title", () => {
    expect(tabela).toContain('block max-w-[180px] truncate text-sm font-medium');
    expect(tabela).toContain("title={getUserName(log.user_id)}");
  });

  it("as linhas ficam compactas e a área útil cresceu", () => {
    expect(tabela).not.toContain("h-[500px]");
    expect(tabela).toContain('<ScrollArea className="h-[560px]">');
  });

  it("a página abre em densidade compacta e sem o padding triplo", () => {
    expect(pagina).toContain('density="compact"');
    expect(pagina).not.toContain("space-y-6 p-4 md:p-6 lg:p-8");
    expect(pagina).toContain('"max-w-7xl mx-auto space-y-4 p-4 md:px-6 pb-24"');
  });

  it("os cartões de resumo e os filtros perdem altura", () => {
    expect(pagina).toContain('<CardContent className="px-4 py-3">');
    expect(filtros).toContain('<CardContent className="py-3">');
    expect(filtros).toContain("text-bloco");
    expect(filtros).not.toContain("text-lg");
  });
});