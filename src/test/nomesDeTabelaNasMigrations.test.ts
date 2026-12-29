// Migrations antigas escreveram nomes de tabela que nao existem neste banco
// (public.attendances no lugar de public.attendance_records). O erro so
// aparecia em execucao, dentro do cron, e o aviso nunca saia.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const PASTA = join(process.cwd(), "supabase/migrations");

// Migration que ja foi corrigida por outra (CREATE OR REPLACE). O arquivo
// antigo fica como esta: reescrever migration publicada reescreve historia.
const CORRIGIDAS_DEPOIS = ["20261229150000_modelos_de_notificacao_ligados_ao_evento.sql"];

// Nome citado -> nome real. So entra aqui o que foi conferido no banco.
const NOMES_ERRADOS: Record<string, string> = {
  attendances: "attendance_records",
  attendance: "attendance_records",
};

describe("migrations citam tabelas que existem", () => {
  it("nenhuma migration usa um nome de tabela sabidamente errado", () => {
    const achados: string[] = [];
    for (const arquivo of readdirSync(PASTA).filter((n) => n.endsWith(".sql"))) {
      if (CORRIGIDAS_DEPOIS.includes(arquivo)) continue;
      // Comentario cita o nome errado para explicar o conserto: nao conta.
      const texto = readFileSync(join(PASTA, arquivo), "utf8")
        .split("\n")
        .filter((linha) => !linha.trimStart().startsWith("--"))
        .join("\n");
      for (const [errado, certo] of Object.entries(NOMES_ERRADOS)) {
        const padrao = new RegExp(`public\\.${errado}\\b`, "g");
        const ocorrencias = texto.match(padrao);
        if (ocorrencias) achados.push(`${arquivo}: public.${errado} (${ocorrencias.length}x) — use public.${certo}`);
      }
    }
    expect(achados).toEqual([]);
  });

  it("a funcao do lembrete de ponto usa a tabela real", () => {
    const fonte = readdirSync(PASTA)
      .filter((n) => n.endsWith(".sql"))
      .map((n) => readFileSync(join(PASTA, n), "utf8"))
      .filter((t) => t.includes("send_checkin_reminders"))
      .join("\n");
    expect(fonte).toContain("public.attendance_records");
  });
});
