import { supabase } from "@/integrations/supabase/client";

/**
 * Modelos de notificacao gravados em `notification_templates`.
 *
 * Antes desta camada a tabela tinha 7 modelos ativos e nenhum leitor: o texto de
 * cada notificacao vivia hardcoded em `notificationsService`. Aqui o modelo
 * passa a ser a fonte do texto, com fallback para o texto do codigo quando nao
 * houver modelo ativo para a chave.
 */
export interface NotificationTemplate {
  id: string;
  key: string;
  name: string;
  description: string | null;
  category: string | null;
  subject_template: string | null;
  body_template: string;
  body_template_html: string | null;
  variables: string[] | null;
  is_active: boolean | null;
  updated_at: string | null;
}

export type NotificationTemplateUpdate = Partial<
  Pick<NotificationTemplate, "subject_template" | "body_template" | "body_template_html" | "is_active" | "description">
>;

/** Chaves emitidas pelo codigo hoje. Serve para o admin saber o que casa com o que. */
export const CHAVES_EMITIDAS: Record<string, string> = {
  achievement_unlocked: "achievement",
  level_up: "level_up",
  survey_reminder: "climate_survey_reminder",
  welcome: "welcome",
  checkin_reminder: "checkin_reminder",
  feedback_request: "feedback_request",
  pdi_action_due: "pdi_action_due",
};

const normalizar = (linha: Record<string, unknown>): NotificationTemplate => ({
  ...(linha as unknown as NotificationTemplate),
  variables: Array.isArray(linha.variables) ? (linha.variables as string[]) : null,
});

export const notificationTemplatesService = {
  async list(): Promise<NotificationTemplate[]> {
    const { data, error } = await supabase
      .from("notification_templates")
      .select("*")
      .order("category", { ascending: true })
      .order("key", { ascending: true });

    if (error) throw error;
    return (data ?? []).map(normalizar);
  },

  async update(id: string, patch: NotificationTemplateUpdate): Promise<NotificationTemplate> {
    const { data, error } = await supabase
      .from("notification_templates")
      .update(patch)
      .eq("id", id)
      .select()
      .single();

    if (error) throw error;
    return normalizar(data as Record<string, unknown>);
  },

  async getAtivos(): Promise<NotificationTemplate[]> {
    const { data, error } = await supabase
      .from("notification_templates")
      .select("*")
      .eq("is_active", true);

    if (error) throw error;
    return (data ?? []).map(normalizar);
  },
};

/** Troca `{{variavel}}` pelo valor. Variavel sem valor fica como esta, para o admin ver o que faltou. */
export function aplicarVariaveis(modelo: string, valores: Record<string, string | number>): string {
  return modelo.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (original, chave: string) => {
    const valor = valores[chave];
    return valor === undefined || valor === null ? original : String(valor);
  });
}

export interface TextoDeNotificacao {
  title: string;
  message: string | null;
}

/**
 * Resolve assunto/corpo de uma notificacao a partir do modelo salvo.
 * Retorna `null` quando nao existe modelo ativo para a chave — quem chama usa o
 * texto do codigo, entao ligar o modelo nunca remove a notificacao.
 */
export async function textoDoModelo(
  key: string,
  valores: Record<string, string | number>,
): Promise<TextoDeNotificacao | null> {
  try {
    const modelos = await notificationTemplatesService.getAtivos();
    const modelo = modelos.find((m) => m.key === key);
    if (!modelo || !modelo.body_template) return null;

    const assunto = modelo.subject_template ? aplicarVariaveis(modelo.subject_template, valores) : "";
    return {
      title: assunto || modelo.name,
      message: aplicarVariaveis(modelo.body_template, valores),
    };
  } catch {
    // Banco fora do ar nao pode impedir a notificacao: o chamador usa o texto padrao.
    return null;
  }
}
