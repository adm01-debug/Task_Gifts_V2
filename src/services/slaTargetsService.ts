import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type SlaTarget = Database["public"]["Tables"]["sla_targets"]["Row"];
export type SlaTargetInsert = Database["public"]["Tables"]["sla_targets"]["Insert"];

/** Metas de MTTA/MTTR por tipo de alerta (pagina IncidentMetrics). */
export const slaTargetsService = {
  async create(target: Omit<SlaTargetInsert, "id">) {
    const { error } = await supabase.from("sla_targets").insert(target);
    if (error) throw error;
  },

  async remove(id: string) {
    const { error } = await supabase.from("sla_targets").delete().eq("id", id);
    if (error) throw error;
  },
};
