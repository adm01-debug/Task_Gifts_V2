import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/services/loggingService";

/**
 * 2FA com verificação no servidor.
 *
 * O segredo TOTP e os códigos de recuperação **nunca** chegam ao navegador: a
 * leitura de `user_two_factor` foi revogada coluna a coluna e toda validação de
 * código acontece nas RPCs `two_factor_*` (SECURITY DEFINER), que também
 * aplicam bloqueio de 15 minutos após 5 tentativas erradas.
 *
 * Ver `supabase/migrations/20261250000000_two_factor_no_servidor.sql`.
 */

export interface TwoFactorSettings {
  is_enabled: boolean;
  verified_at: string | null;
  recovery_codes_left: number;
  locked_until: string | null;
  /**
   * A sessão de auth atual já apresentou um código? Conta sem fator vem `true`
   * (não há o que liberar). Quem tem fator e entra só com a senha vem `false` —
   * é isso que a guarda de `two_factor_sessions` no servidor verifica.
   */
  session_verified: boolean;
}

export interface TwoFactorSetupData {
  secret: string;
  qrCodeUrl: string;
  backupCodes: string[];
}

/** Motivos devolvidos pelas RPCs quando a operação não conclui. */
export type TwoFactorFailure =
  | "already_enabled"
  | "invalid_code"
  | "locked"
  | "reauth_required"
  | "not_configured"
  | "unknown";

interface StatusPayload {
  ok: boolean;
  is_enabled?: boolean;
  verified_at?: string | null;
  recovery_codes_left?: number;
  locked_until?: string | null;
  session_verified?: boolean;
}

interface SetupPayload {
  ok: boolean;
  error?: string;
  secret?: string;
  otpauth_uri?: string;
  recovery_codes?: string[];
}

interface ConfirmPayload {
  ok: boolean;
  error?: string;
  is_enabled?: boolean;
}

interface VerifyPayload {
  ok: boolean;
  error?: string;
  two_factor_active?: boolean;
  valid?: boolean;
}

interface DisablePayload {
  ok: boolean;
  error?: string;
  was_enabled?: boolean;
}

const MENSAGENS: Record<TwoFactorFailure, string> = {
  already_enabled: "A verificação em duas etapas já está ativa nesta conta.",
  invalid_code: "Código inválido. Confira o aplicativo e tente de novo.",
  locked: "Muitas tentativas erradas. Tente novamente em 15 minutos.",
  reauth_required: "Confirme sua identidade para desativar a verificação em duas etapas.",
  not_configured: "A verificação em duas etapas ainda não foi configurada.",
  unknown: "Não foi possível concluir a operação. Tente novamente.",
};

function falha(error: string | undefined): Error {
  const chave = (error && error in MENSAGENS ? error : "unknown") as TwoFactorFailure;
  const err = new Error(MENSAGENS[chave]);
  err.name = chave;
  return err;
}

class TwoFactorService {
  /**
   * Estado do 2FA do usuário autenticado. O `userId` do parâmetro é ignorado de
   * propósito: o servidor usa `auth.uid()`, então a sessão manda mais que o
   * argumento. Mantido na assinatura para não quebrar os chamadores.
   */
  async getSettings(_userId?: string): Promise<TwoFactorSettings | null> {
    const { data, error } = await supabase.rpc("two_factor_status");

    if (error) {
      logger.apiError("getSettings", error, "twoFactorService");
      throw error;
    }

    const payload = data as StatusPayload | null;
    if (!payload?.ok) return null;

    return {
      is_enabled: payload.is_enabled === true,
      verified_at: payload.verified_at ?? null,
      recovery_codes_left: payload.recovery_codes_left ?? 0,
      locked_until: payload.locked_until ?? null,
      // Payload antigo (migration não aplicada) não tem o campo: sem fator
      // ativo nada é exigido, então `true` evita travar a tela.
      session_verified: payload.session_verified ?? payload.is_enabled !== true,
    };
  }

  /**
   * Inicia a configuração: o servidor gera o segredo e os códigos de
   * recuperação e devolve uma única vez (o texto claro dos códigos não fica
   * gravado, só o SHA-256).
   */
  async setupTwoFactor(_userId?: string, _email?: string): Promise<TwoFactorSetupData> {
    const { data, error } = await supabase.rpc("two_factor_begin_setup");

    if (error) {
      logger.apiError("setupTwoFactor", error, "twoFactorService");
      throw error;
    }

    const payload = data as SetupPayload | null;
    if (!payload?.ok || !payload.secret || !payload.otpauth_uri) {
      throw falha(payload?.error);
    }

    return {
      secret: payload.secret,
      qrCodeUrl: payload.otpauth_uri,
      backupCodes: payload.recovery_codes ?? [],
    };
  }

  /** Ativa o 2FA depois que o usuário digitou o primeiro código válido. */
  async verifyAndEnable(_userId?: string, token?: string): Promise<boolean> {
    const { data, error } = await supabase.rpc("two_factor_confirm_setup", {
      p_code: (token ?? "").trim(),
    });

    if (error) {
      logger.apiError("verifyAndEnable", error, "twoFactorService");
      throw error;
    }

    const payload = data as ConfirmPayload | null;
    if (payload?.ok) return true;
    // Código errado é retorno normal (`false`); bloqueio e configuração ausente
    // viram erro para a tela mostrar o motivo certo em vez de "código inválido".
    if (payload?.error === "invalid_code") return false;
    throw falha(payload?.error);
  }

  /**
   * @param padraoSem2FA resultado quando a conta não tem 2FA ativo.
   *  - "liberar" (login por senha): sem 2FA, a senha já basta;
   *  - "negar" (reautenticação, troca de senha): sem 2FA ativo o código não
   *    existe, então aceitar qualquer coisa abriria a ação sensível.
   */
  async verifyToken(
    _userId: string,
    token: string,
    padraoSem2FA: "liberar" | "negar" = "negar",
  ): Promise<boolean> {
    const { data, error } = await supabase.rpc("two_factor_verify", {
      p_code: (token ?? "").trim(),
    });

    // Erro de rede/RLS nega sempre: liberar por falha é o bug que isto corrigiu.
    if (error) {
      logger.apiError("verifyToken", error, "twoFactorService");
      return false;
    }

    const payload = data as VerifyPayload | null;
    if (!payload?.ok) {
      if (payload?.error === "locked") {
        logger.warn("verifyToken: conta bloqueada por tentativas");
      }
      return false;
    }

    if (payload.two_factor_active !== true) return padraoSem2FA === "liberar";
    return payload.valid === true;
  }

  /**
   * Desativa. Exige código válido — ou um código válido nos últimos 5 minutos,
   * que é o que a tela produz ao passar por `requireReauth` antes de chamar.
   */
  async disable(_userId?: string, token?: string): Promise<void> {
    const params = token ? { p_code: token.trim() } : {};
    const { data, error } = await supabase.rpc("two_factor_disable", params);

    if (error) {
      logger.apiError("disable", error, "twoFactorService");
      throw error;
    }

    const payload = data as DisablePayload | null;
    if (!payload?.ok) throw falha(payload?.error);
  }

  async isTwoFactorEnabled(_userId?: string): Promise<boolean> {
    try {
      const settings = await this.getSettings();
      return settings?.is_enabled ?? false;
    } catch (err: unknown) {
      // Sem estado legível o login segue sem 2FA; a verificação de código
      // (`verifyToken`) é fail-closed e continua sendo o gate real.
      logger.apiError("isEnabled", err, "twoFactorService");
      return false;
    }
  }
}

export const twoFactorService = new TwoFactorService();