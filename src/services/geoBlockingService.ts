import { supabase } from "@/integrations/supabase/client";
import { usuarioDaSessao } from "@/lib/authSessao";

export interface GeoSettings {
  id: string;
  is_enabled: boolean;
  block_unknown_countries: boolean;
  log_all_access: boolean;
  updated_by: string | null;
  updated_at: string;
}

export interface GeoAllowedCountry {
  id: string;
  country_code: string;
  country_name: string;
  is_active: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface GeoAccessLog {
  id: string;
  ip_address: string;
  country_code: string | null;
  country_name: string | null;
  was_allowed: boolean;
  reason: string | null;
  endpoint: string | null;
  created_at: string;
}

export interface UpdateGeoSettingsInput {
  is_enabled?: boolean;
  block_unknown_countries?: boolean;
  log_all_access?: boolean;
}

/**
 * Configuração do geobloqueio aplicado pela edge `verify-ip`
 * (`supabase/functions/_shared/geoBlock.ts`). As policies de `geo_settings` e
 * `geo_allowed_countries` já restringem escrita a admin — o serviço não repete
 * a checagem no cliente.
 */
class GeoBlockingService {
  async getSettings(): Promise<GeoSettings | null> {
    const { data, error } = await supabase
      .from('geo_settings')
      .select('*')
      .limit(1)
      .maybeSingle();

    if (error) throw error;
    return (data as GeoSettings | null) ?? null;
  }

  /** Cria a linha única de configuração quando o banco ainda não a tem. */
  async ensureSettings(): Promise<GeoSettings> {
    const existente = await this.getSettings();
    if (existente) return existente;

    const user = await usuarioDaSessao();
    const { data, error } = await supabase
      .from('geo_settings')
      .insert({ updated_by: user?.id })
      .select()
      .maybeSingle();

    if (error) throw error;
    if (!data) throw new Error('Não foi possível criar a configuração de geobloqueio.');
    return data as GeoSettings;
  }

  async updateSettings(input: UpdateGeoSettingsInput): Promise<GeoSettings> {
    const atual = await this.ensureSettings();
    const user = await usuarioDaSessao();

    const { data, error } = await supabase
      .from('geo_settings')
      .update({ ...input, updated_by: user?.id, updated_at: new Date().toISOString() })
      .eq('id', atual.id)
      .select()
      .maybeSingle();

    if (error) throw error;
    if (!data) throw new Error('Configuração de geobloqueio não encontrada.');
    return data as GeoSettings;
  }

  async listCountries(): Promise<GeoAllowedCountry[]> {
    const { data, error } = await supabase
      .from('geo_allowed_countries')
      .select('*')
      .order('country_code', { ascending: true });

    if (error) throw error;
    return (data || []) as GeoAllowedCountry[];
  }

  async addCountry(countryCode: string, countryName: string): Promise<GeoAllowedCountry> {
    const user = await usuarioDaSessao();
    const codigo = countryCode.trim().toUpperCase();

    const { data, error } = await supabase
      .from('geo_allowed_countries')
      .insert({ country_code: codigo, country_name: countryName.trim(), created_by: user?.id })
      .select()
      .maybeSingle();

    if (error) throw error;
    if (!data) throw new Error('Não foi possível liberar o país.');
    return data as GeoAllowedCountry;
  }

  async toggleCountry(id: string, isActive: boolean): Promise<GeoAllowedCountry> {
    const { data, error } = await supabase
      .from('geo_allowed_countries')
      .update({ is_active: isActive, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select()
      .maybeSingle();

    if (error) throw error;
    if (!data) throw new Error('País não encontrado.');
    return data as GeoAllowedCountry;
  }

  async deleteCountry(id: string): Promise<void> {
    const { error } = await supabase
      .from('geo_allowed_countries')
      .delete()
      .eq('id', id);

    if (error) throw error;
  }

  async getAccessLogs(limit = 50): Promise<GeoAccessLog[]> {
    const { data, error } = await supabase
      .from('geo_access_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) throw error;
    return (data || []) as GeoAccessLog[];
  }

  /** ISO 3166-1 alfa-2 — o mesmo formato que `compare` a RPC `is_country_allowed`. */
  validateCountryCode(code: string): boolean {
    return /^[A-Za-z]{2}$/.test(code.trim());
  }
}

export const geoBlockingService = new GeoBlockingService();
