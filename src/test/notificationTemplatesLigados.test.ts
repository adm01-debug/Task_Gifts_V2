import { describe, it, expect, beforeEach, vi } from "vitest";

type LinhaModelo = Record<string, unknown>;
type Resposta = { data: LinhaModelo | LinhaModelo[]; error: Error | null };
type Builder = {
  select(): Builder;
  order(): Builder;
  eq(): Builder;
  insert(linha: LinhaModelo): Builder;
  single(): Promise<{ data: LinhaModelo; error: null }>;
  then(aoResolver: (v: Resposta) => unknown): Promise<unknown>;
};

const h = vi.hoisted(() => {
  const state: { modelos: LinhaModelo[]; erro: Error | null; inseridos: LinhaModelo[] } = {
    modelos: [],
    erro: null,
    inseridos: [],
  };
  const builder = (): Builder => {
    const b: Builder = {
      select() { return b; },
      order() { return b; },
      eq() { return b; },
      insert(linha) { state.inseridos.push(linha); return b; },
      single() {
        const ultima = state.inseridos[state.inseridos.length - 1] ?? {};
        return Promise.resolve({ data: { id: "n1", ...ultima }, error: null });
      },
      then(aoResolver) {
        return Promise.resolve({ data: state.modelos, error: state.erro }).then(aoResolver);
      },
    };
    return b;
  };
  return { state, builder };
});

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: () => h.builder() },
}));

import { aplicarVariaveis, textoDoModelo } from "@/services/notificationTemplatesService";
import { notificationsService } from "@/services/notificationsService";

const modelo = (patch: Record<string, unknown> = {}) => ({
  id: "t1",
  key: "achievement_unlocked",
  name: "Nova conquista!",
  description: null,
  category: "gamification",
  subject_template: "Nova conquista!",
  body_template: "Você desbloqueou: {{achievement_name}} (+{{xp_reward}} XP)",
  body_template_html: null,
  variables: ["achievement_name", "xp_reward"],
  is_active: true,
  updated_at: null,
  ...patch,
});

beforeEach(() => {
  h.state.modelos = [];
  h.state.erro = null;
  h.state.inseridos = [];
});

describe("aplicarVariaveis", () => {
  it("troca as variaveis e mantem a desconhecida para o admin ver o que faltou", () => {
    expect(aplicarVariaveis("Oi {{nome}}, faltam {{dias}} dias", { nome: "Ana" }))
      .toBe("Oi Ana, faltam {{dias}} dias");
  });

  it("aceita numero e tolera espacos dentro das chaves", () => {
    expect(aplicarVariaveis("Nivel {{ new_level }}", { new_level: 7 })).toBe("Nivel 7");
  });
});

describe("textoDoModelo", () => {
  it("usa o modelo ativo da chave", async () => {
    h.state.modelos = [modelo()];
    const texto = await textoDoModelo("achievement_unlocked", { achievement_name: "Quiz Master", xp_reward: 50 });
    expect(texto).toEqual({
      title: "Nova conquista!",
      message: "Você desbloqueou: Quiz Master (+50 XP)",
    });
  });

  it("retorna null quando a chave nao tem modelo (quem chama usa o texto padrao)", async () => {
    h.state.modelos = [modelo({ key: "level_up" })];
    expect(await textoDoModelo("achievement_unlocked", { achievement_name: "X", xp_reward: 1 })).toBeNull();
  });

  it("falha do banco nao impede a notificacao", async () => {
    h.state.erro = new Error("sem rede");
    expect(await textoDoModelo("level_up", { new_level: 2 })).toBeNull();
  });
});

describe("notificationsService usando o modelo", () => {
  it("notifica conquista com o texto do modelo", async () => {
    h.state.modelos = [modelo()];
    await notificationsService.notifyAchievement("u1", "Quiz Master", 50);
    expect(h.state.inseridos[0].message).toBe("Você desbloqueou: Quiz Master (+50 XP)");
    expect(h.state.inseridos[0].type).toBe("achievement");
  });

  it("cai no texto do codigo quando o modelo esta desativado", async () => {
    h.state.modelos = [];
    await notificationsService.notifyAchievement("u1", "Quiz Master", 50);
    expect(h.state.inseridos[0].message).toBe("Você desbloqueou: Quiz Master");
    expect(h.state.inseridos[0].title).toContain("Nova Conquista");
  });
});
