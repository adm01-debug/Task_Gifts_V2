import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { NIVEIS_PADRAO, type NivelInfo } from "@/lib/niveis";

/**
 * Nomes e cores dos niveis, vindos de `level_configs` (leitura publica).
 * Cai no catalogo embutido enquanto a consulta nao responde ou se ela falhar:
 * o rotulo do nivel nunca depende de rede.
 */
export function useNivelCatalogo(): readonly NivelInfo[] {
  const { data } = useQuery({
    queryKey: ["nivel-catalogo"],
    staleTime: 30 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("level_configs")
        .select("level, name, icon, color")
        .order("level");
      if (error || !data?.length) return NIVEIS_PADRAO as NivelInfo[];
      return data
        .filter((c) => typeof c.level === "number")
        .map((c) => ({
          level: c.level as number,
          name: c.name || `Nível ${c.level}`,
          icon: c.icon || "",
          color: c.color || "#6366f1",
        })) as NivelInfo[];
    },
  });
  return data ?? NIVEIS_PADRAO;
}
