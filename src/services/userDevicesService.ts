import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type UserDevice = Database["public"]["Tables"]["user_devices"]["Row"];
export type NewDeviceAlert = Database["public"]["Tables"]["new_device_alerts"]["Row"];

/** Dispositivos conhecidos e alertas de novo dispositivo do usuario logado. */
export const userDevicesService = {
  async listByUser(userId: string): Promise<UserDevice[]> {
    const { data, error } = await supabase
      .from("user_devices")
      .select("*")
      .eq("user_id", userId)
      .order("last_seen_at", { ascending: false });
    if (error) throw error;
    return data ?? [];
  },

  async recentAlerts(userId: string, limite = 5): Promise<NewDeviceAlert[]> {
    const { data, error } = await supabase
      .from("new_device_alerts")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(limite);
    if (error) throw error;
    return data ?? [];
  },
};
