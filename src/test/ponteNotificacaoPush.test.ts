import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

/**
 * Sete modelos de notificacao estavam ativos no banco, mas so dois chegavam ao
 * aparelho: nenhum gatilho ligava `public.notifications` a fila de push. O aviso
 * de pedido de feedback, de PDI vencendo e de pesquisa ficava parado no app.
 *
 * Esta guarda impede que a ponte seja removida ou que volte a duplicar o push
 * das rotinas que ja enfileiram por conta propria.
 */

const MIGRACOES = join(process.cwd(), "supabase/migrations");

function lerTodasAsMigracoes(): string {
  return readdirSync(MIGRACOES)
    .filter((n) => n.endsWith(".sql"))
    .sort()
    .map((n) => readFileSync(join(MIGRACOES, n), "utf8"))
    .join("\n");
}

// A definicao viva e a da ultima migration que a toca.
function ultimaDefinicao(nomeFuncao: string): string {
  let corpo = "";
  for (const arquivo of readdirSync(MIGRACOES).filter((n) => n.endsWith(".sql")).sort()) {
    const texto = readFileSync(join(MIGRACOES, arquivo), "utf8");
    if (texto.includes(`FUNCTION public.${nomeFuncao}(`)) corpo = texto;
  }
  return corpo;
}

describe("ponte de notificacao para push", () => {
  const tudo = lerTodasAsMigracoes();

  it("existe gatilho ligando notifications a fila de push", () => {
    expect(tudo).toMatch(/CREATE TRIGGER trg_notifications_enfileira_push/);
    expect(tudo).toMatch(/AFTER INSERT ON public\.notifications/);
  });

  it("o gatilho chama enqueue_push, e nao escreve na fila por conta propria", () => {
    const fn = ultimaDefinicao("notifications_enfileira_push");
    expect(fn).toContain("PERFORM public.enqueue_push(");
    // Escrever direto em push_outbox pularia a preferencia do usuario.
    expect(fn).not.toMatch(/INSERT INTO public\.push_outbox/);
  });

  it("nao duplica o push das rotinas que ja enfileiram", () => {
    const fn = ultimaDefinicao("tipo_ja_enfileira_push");
    // Cada uma dessas rotinas chama enqueue_push no proprio codigo.
    for (const tipo of [
      "auction",
      "engagement_survey_reminder",
      "climate_survey_reminder",
      "achievement",
      "level_up",
    ]) {
      expect(fn).toContain(`'${tipo}'`);
    }
  });

  it("respeita a marca explicita de push ja enfileirado", () => {
    const fn = ultimaDefinicao("notifications_enfileira_push");
    expect(fn).toContain("push_enqueued");
  });
});
