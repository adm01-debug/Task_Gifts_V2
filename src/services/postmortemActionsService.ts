import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type PostmortemAction = Database["public"]["Tables"]["postmortem_actions"]["Row"];
export type PostmortemActionInsert = Database["public"]["Tables"]["postmortem_actions"]["Insert"];
export type PostmortemActionUpdate = Database["public"]["Tables"]["postmortem_actions"]["Update"];

/**
 * Acoes de acompanhamento de postmortem.
 *
 * Fica em service (e nao na pagina) para que a tabela tenha um unico ponto de
 * escrita: qualquer mudanca de coluna ou de RLS passa pelo compilador.
 */
export const postmortemActionsService = {
  async create(
    postmortemId: string,
    campos: Partial<Omit<PostmortemActionInsert, "postmortem_id">> = {},
  ) {
    const { error } = await supabase.from("postmortem_actions").insert({
      postmortem_id: postmortemId,
      title: "Nova ação",
      priority: "medium",
      ...campos,
    });
    if (error) throw error;
  },

  async update(id: string, campos: PostmortemActionUpdate) {
    const { error } = await supabase.from("postmortem_actions").update(campos).eq("id", id);
    if (error) throw error;
  },

  async remove(id: string) {
    const { error } = await supabase.from("postmortem_actions").delete().eq("id", id);
    if (error) throw error;
  },
};
