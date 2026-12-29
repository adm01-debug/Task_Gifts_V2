import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

import { CHAVES_EMITIDAS } from "@/services/notificationTemplatesService";

/**
 * `notification_templates` tinha 7 modelos ativos e só 2 eram emitidos.
 * Modelo sem emissor é texto que o admin edita e nada acontece: o usuário
 * nunca recebe. Este teste impede que isso volte a acontecer em silêncio.
 */

const RAIZ = join(__dirname, "..", "..");

/** Modelos ativos no banco em 2026-12-29 (query: select key from notification_templates where is_active). */
const MODELOS_ATIVOS_NO_BANCO = [
  "achievement_unlocked",
  "checkin_reminder",
  "feedback_request",
  "level_up",
  "pdi_action_due",
  "survey_reminder",
  "welcome",
];

function arquivos(dir: string, ext: string, saida: string[] = []): string[] {
  for (const nome of readdirSync(dir)) {
    if (nome === "node_modules" || nome === "dist") continue;
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) arquivos(caminho, ext, saida);
    else if (nome.endsWith(ext)) saida.push(caminho);
  }
  return saida;
}

const MIGRATIONS = arquivos(join(RAIZ, "supabase", "migrations"), ".sql");
const FONTES = arquivos(join(RAIZ, "src"), ".ts", []).filter(
  (f) => !f.includes(`${join("src", "test")}`),
);

function emitidoEmAlgumLugar(tipo: string): boolean {
  // no front: type: "<tipo>" ou type: '<tipo>'
  const noFront = FONTES.some((f) =>
    new RegExp(`type:\\s*["']${tipo}["']`).test(readFileSync(f, "utf8")),
  );
  if (noFront) return true;
  // no banco: 'tipo' dentro de INSERT em notifications
  return MIGRATIONS.some((f) => {
    const txt = readFileSync(f, "utf8");
    return new RegExp(`INSERT INTO public\\.notifications[\\s\\S]{0,600}?['"]${tipo}['"]`).test(txt);
  });
}

describe("modelos de notificação", () => {
  it("todo modelo ativo no banco tem um emissor real no código ou na migration", () => {
    const semEmissor = MODELOS_ATIVOS_NO_BANCO.filter((t) => !emitidoEmAlgumLugar(t));
    expect(semEmissor).toEqual([]);
  });

  it("CHAVES_EMITIDAS cobre todos os modelos ativos", () => {
    for (const tipo of MODELOS_ATIVOS_NO_BANCO) {
      expect(CHAVES_EMITIDAS).toHaveProperty(tipo);
    }
  });

  it("a migration liga o tipo emitido ao nome do modelo da pesquisa", () => {
    const mig = readFileSync(
      join(RAIZ, "supabase", "migrations", "20261229150000_modelos_de_notificacao_ligados_ao_evento.sql"),
      "utf8",
    );
    // o job já gravava 'climate_survey_reminder', que não tem modelo
    expect(mig).toContain("'survey_reminder'");
    expect(mig).toContain("public.send_climate_survey_reminders");
    expect(mig).toContain("public.handle_new_user");
  });
});
