import { supabase } from "@/integrations/supabase/client";

export interface Organization {
  id: string;
  name: string;
  slug: string;
  logo_url: string | null;
  favicon_url: string | null;
  primary_color: string | null;
  secondary_color: string | null;
  accent_color: string | null;
  custom_domain: string | null;
  tagline: string | null;
  created_at: string;
  updated_at: string;
}

export type OrganizationUpdate = Partial<
  Pick<
    Organization,
    | "name"
    | "logo_url"
    | "favicon_url"
    | "primary_color"
    | "secondary_color"
    | "accent_color"
    | "custom_domain"
    | "tagline"
  >
>;

/** Validade da URL assinada usada para exibir o arquivo de uma organizacao. */
const DURACAO_DA_ASSINATURA = 60 * 60 * 24 * 365;

/**
 * O banco guarda o **caminho** do arquivo em `org-assets`, nao uma URL.
 * A URL assinada antiga expirava em 1 ano e ficava gravada em
 * `organizations.logo_url`: no aniversario o logo sumia do menu e a identidade
 * ficava sem imagem. Caminho estavel + assinatura renovada a cada leitura
 * (`useArquivoDaOrganizacao`).
 */
async function assinarLogo(caminho: string): Promise<string | null> {
  const { data } = await supabase.storage
    .from("org-assets")
    .createSignedUrl(caminho, DURACAO_DA_ASSINATURA);
  return data?.signedUrl ?? null;
}

export const organizationService = {
  assinarLogo,
  async getOrganizationByHostname(hostname: string): Promise<Organization | null> {
    const normalized = hostname.toLowerCase().replace(/^www\./, "");
    const { data, error } = await supabase
      .from("organizations")
      .select("*")
      .eq("custom_domain", normalized)
      .maybeSingle();
    if (error || !data) return null;
    return data as Organization;
  },

  async getMyOrganization(userId: string): Promise<Organization | null> {
    const { data: membership, error: memErr } = await supabase
      .from("org_members")
      .select("org_id")
      .eq("user_id", userId)
      .maybeSingle();
    if (memErr || !membership) return null;

    const { data, error } = await supabase
      .from("organizations")
      .select("*")
      .eq("id", membership.org_id)
      .maybeSingle();
    if (error || !data) return null;
    return data as Organization;
  },

  async updateOrganization(id: string, patch: OrganizationUpdate, userId: string) {
    // Snapshot for rollback
    const { data: current } = await supabase
      .from("organizations")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (current) {
      await supabase.from("org_theme_history").insert({
        org_id: id,
        snapshot: current,
        changed_by: userId,
      });
    }
    const { data, error } = await supabase
      .from("organizations")
      .update(patch)
      .eq("id", id)
      .select()
      .maybeSingle();
    if (error) throw error;
    // Só depois de salvar: apaga o logo/favicon que acabou de ser substituído,
    // senão cada troca deixa um arquivo órfão no bucket (etapa 34).
    if (data && current) {
      const substituidos = (["logo_url", "favicon_url"] as const)
        .filter((campo) => patch[campo] !== undefined && patch[campo] !== current[campo])
        .map((campo) => current[campo])
        .filter((caminho): caminho is string => !!caminho && caminho.startsWith(`${id}/`));
      // `remove` devolve o erro no retorno em vez de lançar: falha na limpeza não desfaz o salvamento.
      if (substituidos.length) await supabase.storage.from("org-assets").remove(substituidos);
    }
    return data as Organization;
  },

  /**
   * Sobe o arquivo e devolve o **caminho** no bucket — e isso que vai para
   * `logo_url`/`favicon_url`. A URL para exibir sai de `assinarLogo`.
   */
  async uploadAsset(orgId: string, file: File, kind: "logo" | "favicon"): Promise<string> {
    const ext = file.name.split(".").pop() ?? "png";
    const path = `${orgId}/${kind}-${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from("org-assets").upload(path, file, {
      upsert: true,
      contentType: file.type,
    });
    if (error) throw error;
    return path;
  },
};